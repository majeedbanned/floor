import { Barometer, BarometerMeasurement } from 'expo-sensors';
import { BAROMETER_CONFIG } from '../constants/config';
import { applyExponentialSmoothing, applySmoothingFilter } from '../utils/pressureUtils';

export interface BarometerReading {
  pressure: number; // hPa (hectopascals)
  relativeAltitude: number | null; // meters (iOS only)
  timestamp: number;
}

export interface BarometerState {
  isAvailable: boolean;
  isListening: boolean;
  currentPressure: number;
  smoothedPressure: number;
  recentReadings: number[];
  lastUpdate: Date | null;
}

type BarometerCallback = (reading: BarometerReading, smoothed: number) => void;
type AvailabilityCallback = (isAvailable: boolean) => void;

class BarometerServiceClass {
  private subscription: ReturnType<typeof Barometer.addListener> | null = null;
  private callbacks: Set<BarometerCallback> = new Set();
  private availabilityCallbacks: Set<AvailabilityCallback> = new Set();
  
  private state: BarometerState = {
    isAvailable: false,
    isListening: false,
    currentPressure: 0,
    smoothedPressure: 0,
    recentReadings: [],
    lastUpdate: null,
  };

  /**
   * Check if barometer is available on this device
   */
  async checkAvailability(): Promise<boolean> {
    try {
      const isAvailable = await Barometer.isAvailableAsync();
      this.state.isAvailable = isAvailable;
      this.notifyAvailabilityCallbacks(isAvailable);
      return isAvailable;
    } catch (error) {
      console.error('Error checking barometer availability:', error);
      this.state.isAvailable = false;
      return false;
    }
  }

  /**
   * Start listening to barometer updates
   */
  async startListening(): Promise<boolean> {
    if (this.subscription) {
      console.log('Barometer already listening');
      return true;
    }

    const isAvailable = await this.checkAvailability();
    if (!isAvailable) {
      console.warn('Barometer not available on this device');
      return false;
    }

    try {
      // Set update interval
      Barometer.setUpdateInterval(BAROMETER_CONFIG.SAMPLE_INTERVAL);

      // Subscribe to updates
      this.subscription = Barometer.addListener(this.handleBarometerUpdate);
      this.state.isListening = true;
      
      console.log('Barometer listening started');
      return true;
    } catch (error) {
      console.error('Error starting barometer:', error);
      return false;
    }
  }

  /**
   * Stop listening to barometer updates
   */
  stopListening(): void {
    if (this.subscription) {
      this.subscription.remove();
      this.subscription = null;
      this.state.isListening = false;
      console.log('Barometer listening stopped');
    }
  }

  /**
   * Handle incoming barometer data
   */
  private handleBarometerUpdate = (data: BarometerMeasurement): void => {
    const pressure = data.pressure; // Already in hPa from expo-sensors
    const timestamp = Date.now();

    // Store recent readings for smoothing
    this.state.recentReadings.push(pressure);
    
    // Keep only the last N readings
    const maxReadings = BAROMETER_CONFIG.SMOOTHING_WINDOW * 2;
    if (this.state.recentReadings.length > maxReadings) {
      this.state.recentReadings = this.state.recentReadings.slice(-maxReadings);
    }

    // Calculate smoothed pressure using moving average
    const smoothedPressure = applySmoothingFilter(
      this.state.recentReadings,
      BAROMETER_CONFIG.SMOOTHING_WINDOW
    );

    // Update state
    this.state.currentPressure = pressure;
    this.state.smoothedPressure = smoothedPressure;
    this.state.lastUpdate = new Date();

    // Create reading object
    const reading: BarometerReading = {
      pressure,
      relativeAltitude: (data as { relativeAltitude?: number }).relativeAltitude ?? null,
      timestamp,
    };

    // Notify all callbacks
    this.notifyCallbacks(reading, smoothedPressure);
  };

  /**
   * Subscribe to barometer updates
   */
  subscribe(callback: BarometerCallback): () => void {
    this.callbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Subscribe to availability changes
   */
  subscribeToAvailability(callback: AvailabilityCallback): () => void {
    this.availabilityCallbacks.add(callback);
    
    return () => {
      this.availabilityCallbacks.delete(callback);
    };
  }

  /**
   * Notify all registered callbacks
   */
  private notifyCallbacks(reading: BarometerReading, smoothed: number): void {
    this.callbacks.forEach((callback) => {
      try {
        callback(reading, smoothed);
      } catch (error) {
        console.error('Error in barometer callback:', error);
      }
    });
  }

  /**
   * Notify availability callbacks
   */
  private notifyAvailabilityCallbacks(isAvailable: boolean): void {
    this.availabilityCallbacks.forEach((callback) => {
      try {
        callback(isAvailable);
      } catch (error) {
        console.error('Error in availability callback:', error);
      }
    });
  }

  /**
   * Get current state
   */
  getState(): BarometerState {
    return { ...this.state };
  }

  /**
   * Get current smoothed pressure reading
   */
  getCurrentPressure(): number {
    return this.state.smoothedPressure || this.state.currentPressure;
  }

  /**
   * Get recent readings for analysis
   */
  getRecentReadings(): number[] {
    return [...this.state.recentReadings];
  }

  /**
   * Clear recent readings (useful when changing floors)
   */
  clearReadings(): void {
    this.state.recentReadings = [];
    this.state.currentPressure = 0;
    this.state.smoothedPressure = 0;
  }

  /**
   * Take a single pressure reading
   */
  async takeSingleReading(): Promise<number | null> {
    const isAvailable = await this.checkAvailability();
    if (!isAvailable) return null;

    return new Promise((resolve) => {
      const unsubscribe = Barometer.addListener((data) => {
        unsubscribe.remove();
        resolve(data.pressure);
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        unsubscribe.remove();
        resolve(null);
      }, 5000);
    });
  }

  /**
   * Collect multiple readings over a duration
   */
  async collectReadings(
    durationMs: number,
    intervalMs: number = BAROMETER_CONFIG.SAMPLE_INTERVAL
  ): Promise<number[]> {
    const readings: number[] = [];
    const isAvailable = await this.checkAvailability();
    
    if (!isAvailable) {
      return readings;
    }

    return new Promise((resolve) => {
      Barometer.setUpdateInterval(intervalMs);
      
      const subscription = Barometer.addListener((data) => {
        readings.push(data.pressure);
      });

      setTimeout(() => {
        subscription.remove();
        resolve(readings);
      }, durationMs);
    });
  }
}

// Export singleton instance
export const BarometerService = new BarometerServiceClass();

// Also export the class for testing
export { BarometerServiceClass };

