import { Floor, FloorDetectionResult, Building } from '../types';
import { BarometerService, BarometerReading } from './BarometerService';
import * as StorageService from './StorageService';
import {
  findMatchingFloor,
  calculatePressureDifferenceFromGround,
  getConfidenceLevel,
} from '../utils/pressureUtils';
import { DETECTION_CONFIG } from '../constants/config';

export type FloorDetectionCallback = (result: FloorDetectionResult) => void;

class FloorDetectorClass {
  private currentBuildingId: string | null = null;
  private floors: Floor[] = [];
  private groundFloor: Floor | null = null;
  private callbacks: Set<FloorDetectionCallback> = new Set();
  private isActive: boolean = false;
  private lastDetectedFloor: Floor | null = null;
  private consecutiveFloorCount: number = 0;
  private barometerUnsubscribe: (() => void) | null = null;
  private detectionInterval: ReturnType<typeof setInterval> | null = null;
  private latestPressure: number = 0;

  /**
   * Initialize the floor detector with a building
   */
  async initialize(buildingId: string): Promise<boolean> {
    try {
      // Load building and floors
      const building = await StorageService.getBuildingById(buildingId);
      if (!building) {
        console.error('Building not found:', buildingId);
        return false;
      }

      this.floors = await StorageService.getFloorsByBuildingId(buildingId);
      this.groundFloor = this.floors.find(
        (f) => f.floorNumber === building.groundFloorNumber && f.isCalibrated
      ) || null;
      
      this.currentBuildingId = buildingId;
      
      console.log(`Floor detector initialized for building: ${building.name}`);
      console.log(`Loaded ${this.floors.length} floors, ground floor calibrated: ${!!this.groundFloor}`);
      
      return true;
    } catch (error) {
      console.error('Error initializing floor detector:', error);
      return false;
    }
  }

  /**
   * Start floor detection
   */
  async start(): Promise<boolean> {
    if (this.isActive) {
      console.log('Floor detector already active');
      return true;
    }

    if (!this.currentBuildingId) {
      console.error('No building selected. Call initialize() first.');
      return false;
    }

    // Start barometer
    const barometerStarted = await BarometerService.startListening();
    if (!barometerStarted) {
      console.error('Failed to start barometer');
      return false;
    }

    // Subscribe to barometer updates
    this.barometerUnsubscribe = BarometerService.subscribe(this.handleBarometerUpdate);

    // Start detection interval
    this.detectionInterval = setInterval(
      this.runDetection,
      DETECTION_CONFIG.DETECTION_INTERVAL
    );

    this.isActive = true;
    console.log('Floor detector started');
    return true;
  }

  /**
   * Stop floor detection
   */
  stop(): void {
    if (this.barometerUnsubscribe) {
      this.barometerUnsubscribe();
      this.barometerUnsubscribe = null;
    }

    if (this.detectionInterval) {
      clearInterval(this.detectionInterval);
      this.detectionInterval = null;
    }

    this.isActive = false;
    this.lastDetectedFloor = null;
    this.consecutiveFloorCount = 0;
    
    console.log('Floor detector stopped');
  }

  /**
   * Handle barometer updates
   */
  private handleBarometerUpdate = (reading: BarometerReading, smoothed: number): void => {
    this.latestPressure = smoothed;
  };

  /**
   * Run floor detection
   */
  private runDetection = (): void => {
    if (!this.isActive || !this.groundFloor) {
      return;
    }

    const currentPressure = this.latestPressure || BarometerService.getCurrentPressure();
    if (currentPressure === 0) {
      return;
    }

    const result = this.detectFloor(currentPressure);
    
    // Apply floor change confirmation logic
    if (result.floor) {
      if (this.lastDetectedFloor?.id === result.floor.id) {
        this.consecutiveFloorCount++;
      } else {
        this.consecutiveFloorCount = 1;
      }
      this.lastDetectedFloor = result.floor;

      // Only notify if we have enough consecutive readings
      if (this.consecutiveFloorCount >= DETECTION_CONFIG.FLOOR_CHANGE_CONFIRMATION) {
        this.notifyCallbacks(result);
      }
    }
  };

  /**
   * Detect current floor based on pressure
   */
  detectFloor(currentPressure: number): FloorDetectionResult {
    const groundFloorPressure = this.groundFloor?.referencePressure || 0;
    
    const pressureDiff = calculatePressureDifferenceFromGround(
      currentPressure,
      groundFloorPressure
    );

    const { floor, confidence, alternatives } = findMatchingFloor(
      currentPressure,
      this.floors.filter((f) => f.isCalibrated),
      groundFloorPressure
    );

    return {
      floor,
      confidence,
      currentPressure,
      pressureDifferenceFromGround: pressureDiff,
      alternativeFloors: alternatives,
      timestamp: new Date(),
    };
  }

  /**
   * Get instant floor detection (without starting continuous detection)
   */
  async detectOnce(): Promise<FloorDetectionResult | null> {
    if (!this.currentBuildingId || !this.groundFloor) {
      console.error('Floor detector not initialized');
      return null;
    }

    const pressure = await BarometerService.takeSingleReading();
    if (pressure === null) {
      return null;
    }

    return this.detectFloor(pressure);
  }

  /**
   * Subscribe to floor detection updates
   */
  subscribe(callback: FloorDetectionCallback): () => void {
    this.callbacks.add(callback);
    
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Notify all callbacks
   */
  private notifyCallbacks(result: FloorDetectionResult): void {
    this.callbacks.forEach((callback) => {
      try {
        callback(result);
      } catch (error) {
        console.error('Error in floor detection callback:', error);
      }
    });
  }

  /**
   * Get current state
   */
  getState(): {
    isActive: boolean;
    buildingId: string | null;
    floorsLoaded: number;
    hasGroundFloor: boolean;
    lastDetectedFloor: Floor | null;
  } {
    return {
      isActive: this.isActive,
      buildingId: this.currentBuildingId,
      floorsLoaded: this.floors.length,
      hasGroundFloor: !!this.groundFloor,
      lastDetectedFloor: this.lastDetectedFloor,
    };
  }

  /**
   * Check if a building has sufficient calibration for detection
   */
  async checkBuildingReadiness(buildingId: string): Promise<{
    isReady: boolean;
    hasGroundFloor: boolean;
    calibratedFloors: number;
    totalFloors: number;
    missingFloors: string[];
  }> {
    const floors = await StorageService.getFloorsByBuildingId(buildingId);
    const building = await StorageService.getBuildingById(buildingId);
    
    if (!building) {
      return {
        isReady: false,
        hasGroundFloor: false,
        calibratedFloors: 0,
        totalFloors: 0,
        missingFloors: [],
      };
    }

    const calibratedFloors = floors.filter((f) => f.isCalibrated);
    const groundFloor = floors.find(
      (f) => f.floorNumber === building.groundFloorNumber && f.isCalibrated
    );
    const missingFloors = floors
      .filter((f) => !f.isCalibrated)
      .map((f) => f.label);

    // A building is ready if it has at least the ground floor calibrated
    // and at least 2 calibrated floors total
    const isReady = !!groundFloor && calibratedFloors.length >= 2;

    return {
      isReady,
      hasGroundFloor: !!groundFloor,
      calibratedFloors: calibratedFloors.length,
      totalFloors: floors.length,
      missingFloors,
    };
  }

  /**
   * Reload floors for current building (call after calibration)
   */
  async reloadFloors(): Promise<void> {
    if (!this.currentBuildingId) return;
    
    const building = await StorageService.getBuildingById(this.currentBuildingId);
    if (!building) return;
    
    this.floors = await StorageService.getFloorsByBuildingId(this.currentBuildingId);
    this.groundFloor = this.floors.find(
      (f) => f.floorNumber === building.groundFloorNumber && f.isCalibrated
    ) || null;
  }

  /**
   * Clear and reset the detector
   */
  reset(): void {
    this.stop();
    this.currentBuildingId = null;
    this.floors = [];
    this.groundFloor = null;
    this.latestPressure = 0;
  }
}

// Export singleton instance
export const FloorDetector = new FloorDetectorClass();

// Also export the class for testing
export { FloorDetectorClass };

