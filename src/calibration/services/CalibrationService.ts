import { v4 as uuidv4 } from 'uuid';
import { Platform } from 'react-native';
import {
  CalibrationSession,
  ActiveCalibration,
  CalibrationProgress,
  Floor,
  Building,
} from '../../shared/types';
import { BarometerService, BarometerReading } from '../../shared/services/BarometerService';
import * as StorageService from '../../shared/services/StorageService';
import {
  calculateAverage,
  calculateStandardDeviation,
  calculateMinMax,
  removeOutliers,
  isPressureStable,
  calculatePressureDifferenceFromGround,
} from '../../shared/utils/pressureUtils';
import { CALIBRATION_CONFIG } from '../../shared/constants/config';

export type CalibrationStatusCallback = (status: {
  isCapturing: boolean;
  progress: number; // 0-100
  samplesCollected: number;
  currentPressure: number;
  isStable: boolean;
}) => void;

class CalibrationServiceClass {
  private activeCalibration: ActiveCalibration | null = null;
  private statusCallbacks: Set<CalibrationStatusCallback> = new Set();
  private barometerUnsubscribe: (() => void) | null = null;
  private captureInterval: ReturnType<typeof setInterval> | null = null;

  /**
   * Start calibration for a specific floor
   */
  async startCalibration(buildingId: string, floorId: string): Promise<boolean> {
    if (this.activeCalibration) {
      console.warn('Calibration already in progress');
      return false;
    }

    // Start barometer
    const started = await BarometerService.startListening();
    if (!started) {
      console.error('Failed to start barometer for calibration');
      return false;
    }

    this.activeCalibration = {
      buildingId,
      floorId,
      startedAt: new Date(),
      readings: [],
      isCapturing: true,
    };

    // Subscribe to barometer updates
    this.barometerUnsubscribe = BarometerService.subscribe(this.handleBarometerUpdate);

    // Start progress updates
    this.captureInterval = setInterval(() => {
      this.notifyStatus();
    }, 500);

    console.log('Calibration started for floor:', floorId);
    return true;
  }

  /**
   * Handle barometer updates during calibration
   */
  private handleBarometerUpdate = (reading: BarometerReading, smoothed: number): void => {
    if (!this.activeCalibration || !this.activeCalibration.isCapturing) {
      return;
    }

    // Use raw readings for calibration (smoothed is for display)
    this.activeCalibration.readings.push(reading.pressure);

    // Notify progress
    this.notifyStatus();
  };

  /**
   * Stop the current calibration and save the data
   */
  async finishCalibration(): Promise<CalibrationSession | null> {
    if (!this.activeCalibration) {
      console.warn('No active calibration to finish');
      return null;
    }

    const { buildingId, floorId, readings, startedAt } = this.activeCalibration;

    // Stop capturing
    this.cleanup();

    // Check if we have enough readings
    if (readings.length < CALIBRATION_CONFIG.MIN_SAMPLES) {
      console.error(
        `Not enough samples: ${readings.length}/${CALIBRATION_CONFIG.MIN_SAMPLES}`
      );
      return null;
    }

    // Remove outliers and calculate statistics
    const cleanedReadings = removeOutliers(readings);
    const averagePressure = calculateAverage(cleanedReadings);
    const standardDeviation = calculateStandardDeviation(cleanedReadings);
    const { min, max } = calculateMinMax(cleanedReadings);

    // Determine if calibration was successful (stable readings)
    const isSuccessful = standardDeviation <= CALIBRATION_CONFIG.MAX_STD_DEVIATION;

    // Create calibration session
    const session: CalibrationSession = {
      id: uuidv4(),
      buildingId,
      floorId,
      pressureReadings: cleanedReadings,
      averagePressure,
      standardDeviation,
      minPressure: min,
      maxPressure: max,
      timestamp: new Date(),
      deviceInfo: `${Platform.OS} ${Platform.Version}`,
      isSuccessful,
    };

    // Save calibration session
    await StorageService.saveCalibrationSession(session);

    // Update floor with calibration data
    if (isSuccessful) {
      await this.updateFloorCalibration(buildingId, floorId, session);
    }

    console.log('Calibration finished:', {
      samples: cleanedReadings.length,
      average: averagePressure.toFixed(2),
      stdDev: standardDeviation.toFixed(3),
      success: isSuccessful,
    });

    return session;
  }

  /**
   * Update floor with calibration data
   */
  private async updateFloorCalibration(
    buildingId: string,
    floorId: string,
    session: CalibrationSession
  ): Promise<void> {
    // Get building to find ground floor
    const building = await StorageService.getBuildingById(buildingId);
    const floors = await StorageService.getFloorsByBuildingId(buildingId);
    const floor = floors.find((f) => f.id === floorId);
    
    if (!floor || !building) return;

    // Calculate pressure difference from ground floor
    const groundFloor = floors.find(
      (f) => f.floorNumber === building.groundFloorNumber && f.isCalibrated
    );
    
    let pressureDifferenceFromGround = 0;
    if (groundFloor) {
      pressureDifferenceFromGround = calculatePressureDifferenceFromGround(
        session.averagePressure,
        groundFloor.referencePressure
      );
    } else if (floor.floorNumber === building.groundFloorNumber) {
      // This IS the ground floor
      pressureDifferenceFromGround = 0;
    }

    // Update floor
    await StorageService.updateFloor(floorId, {
      referencePressure: session.averagePressure,
      pressureDifferenceFromGround,
      samples: session.pressureReadings,
      isCalibrated: true,
      calibratedAt: new Date(),
    });

    // If this is the ground floor, update all other calibrated floors
    if (floor.floorNumber === building.groundFloorNumber) {
      await this.recalculateAllFloorDifferences(buildingId);
    }
  }

  /**
   * Recalculate pressure differences for all floors when ground floor changes
   */
  private async recalculateAllFloorDifferences(buildingId: string): Promise<void> {
    const building = await StorageService.getBuildingById(buildingId);
    const floors = await StorageService.getFloorsByBuildingId(buildingId);
    
    if (!building) return;

    const groundFloor = floors.find(
      (f) => f.floorNumber === building.groundFloorNumber && f.isCalibrated
    );
    
    if (!groundFloor) return;

    for (const floor of floors) {
      if (floor.isCalibrated && floor.id !== groundFloor.id) {
        const diff = calculatePressureDifferenceFromGround(
          floor.referencePressure,
          groundFloor.referencePressure
        );
        await StorageService.updateFloor(floor.id, {
          pressureDifferenceFromGround: diff,
        });
      }
    }
  }

  /**
   * Cancel the current calibration
   */
  cancelCalibration(): void {
    if (!this.activeCalibration) {
      return;
    }

    console.log('Calibration cancelled');
    this.cleanup();
  }

  /**
   * Clean up resources
   */
  private cleanup(): void {
    if (this.barometerUnsubscribe) {
      this.barometerUnsubscribe();
      this.barometerUnsubscribe = null;
    }

    if (this.captureInterval) {
      clearInterval(this.captureInterval);
      this.captureInterval = null;
    }

    this.activeCalibration = null;
  }

  /**
   * Subscribe to calibration status updates
   */
  subscribeToStatus(callback: CalibrationStatusCallback): () => void {
    this.statusCallbacks.add(callback);
    
    return () => {
      this.statusCallbacks.delete(callback);
    };
  }

  /**
   * Notify status callbacks
   */
  private notifyStatus(): void {
    if (!this.activeCalibration) return;

    const { readings, isCapturing } = this.activeCalibration;
    const currentPressure = BarometerService.getCurrentPressure();
    const isStable = isPressureStable(readings);
    
    // Calculate progress (based on recommended samples)
    const progress = Math.min(
      100,
      (readings.length / CALIBRATION_CONFIG.RECOMMENDED_SAMPLES) * 100
    );

    const status = {
      isCapturing,
      progress,
      samplesCollected: readings.length,
      currentPressure,
      isStable,
    };

    this.statusCallbacks.forEach((callback) => {
      try {
        callback(status);
      } catch (error) {
        console.error('Error in calibration status callback:', error);
      }
    });
  }

  /**
   * Get calibration progress for a building
   */
  async getCalibrationProgress(buildingId: string): Promise<CalibrationProgress> {
    const building = await StorageService.getBuildingById(buildingId);
    const floors = await StorageService.getFloorsByBuildingId(buildingId);
    
    if (!building) {
      return {
        buildingId,
        totalFloors: 0,
        calibratedFloors: 0,
        uncalibratedFloorIds: [],
        lastCalibrationDate: null,
        isComplete: false,
      };
    }

    const calibratedFloors = floors.filter((f) => f.isCalibrated);
    const uncalibratedFloors = floors.filter((f) => !f.isCalibrated);
    
    // Get last calibration date
    const history = await StorageService.getCalibrationHistoryByBuilding(buildingId);
    const lastCalibrationDate = history.length > 0 ? history[0].timestamp : null;

    return {
      buildingId,
      totalFloors: floors.length,
      calibratedFloors: calibratedFloors.length,
      uncalibratedFloorIds: uncalibratedFloors.map((f) => f.id),
      lastCalibrationDate,
      isComplete: uncalibratedFloors.length === 0,
    };
  }

  /**
   * Check if calibration is currently in progress
   */
  isCalibrating(): boolean {
    return this.activeCalibration !== null && this.activeCalibration.isCapturing;
  }

  /**
   * Get current calibration state
   */
  getActiveCalibration(): ActiveCalibration | null {
    return this.activeCalibration ? { ...this.activeCalibration } : null;
  }

  /**
   * Reset a floor's calibration
   */
  async resetFloorCalibration(floorId: string): Promise<boolean> {
    try {
      await StorageService.updateFloor(floorId, {
        referencePressure: 0,
        pressureDifferenceFromGround: 0,
        samples: [],
        isCalibrated: false,
        calibratedAt: null,
      });
      return true;
    } catch (error) {
      console.error('Error resetting floor calibration:', error);
      return false;
    }
  }
}

// Export singleton instance
export const CalibrationService = new CalibrationServiceClass();

// Also export the class for testing
export { CalibrationServiceClass };

