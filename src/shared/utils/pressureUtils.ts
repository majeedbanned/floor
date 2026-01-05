import { Floor } from '../types';
import { BAROMETER_CONFIG, DETECTION_CONFIG } from '../constants/config';

/**
 * Calculate the average of an array of numbers
 */
export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + val, 0);
  return sum / values.length;
}

/**
 * Calculate the standard deviation of an array of numbers
 */
export function calculateStandardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = calculateAverage(values);
  const squaredDiffs = values.map((val) => Math.pow(val - avg, 2));
  const avgSquaredDiff = calculateAverage(squaredDiffs);
  return Math.sqrt(avgSquaredDiff);
}

/**
 * Calculate min and max of an array
 */
export function calculateMinMax(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: 0, max: 0 };
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/**
 * Apply a simple moving average filter to smooth pressure readings
 */
export function applySmoothingFilter(
  values: number[],
  windowSize: number = BAROMETER_CONFIG.SMOOTHING_WINDOW
): number {
  if (values.length === 0) return 0;
  
  // Use the last `windowSize` values
  const recentValues = values.slice(-windowSize);
  return calculateAverage(recentValues);
}

/**
 * Apply exponential moving average for real-time smoothing
 */
export function applyExponentialSmoothing(
  currentValue: number,
  previousSmoothed: number,
  alpha: number = 0.3 // Smoothing factor (0-1), higher = more responsive
): number {
  return alpha * currentValue + (1 - alpha) * previousSmoothed;
}

/**
 * Calculate pressure difference from ground floor
 */
export function calculatePressureDifferenceFromGround(
  currentPressure: number,
  groundFloorPressure: number
): number {
  return currentPressure - groundFloorPressure;
}

/**
 * Estimate floor number based on pressure difference from ground
 */
export function estimateFloorFromPressure(
  pressureDifference: number,
  pressurePerFloor: number = BAROMETER_CONFIG.PRESSURE_PER_FLOOR_DEFAULT
): number {
  // Negative pressure difference = higher floor (pressure decreases with altitude)
  return Math.round(-pressureDifference / pressurePerFloor);
}

/**
 * Find the best matching floor based on current pressure
 */
export function findMatchingFloor(
  currentPressure: number,
  floors: Floor[],
  groundFloorPressure: number
): {
  floor: Floor | null;
  confidence: number;
  alternatives: { floor: Floor; confidence: number }[];
} {
  if (floors.length === 0 || !groundFloorPressure) {
    return { floor: null, confidence: 0, alternatives: [] };
  }

  const currentDiffFromGround = calculatePressureDifferenceFromGround(
    currentPressure,
    groundFloorPressure
  );

  // Calculate match scores for each calibrated floor
  const scores: { floor: Floor; score: number; difference: number }[] = [];

  for (const floor of floors) {
    if (!floor.isCalibrated) continue;

    const floorDiffFromGround = floor.pressureDifferenceFromGround;
    const difference = Math.abs(currentDiffFromGround - floorDiffFromGround);
    
    // Score is inverse of difference - closer match = higher score
    // Using a Gaussian-like scoring where score drops off with distance
    const score = Math.exp(-(difference * difference) / (2 * 0.1 * 0.1));
    
    scores.push({ floor, score, difference });
  }

  // Sort by score (highest first)
  scores.sort((a, b) => b.score - a.score);

  if (scores.length === 0) {
    return { floor: null, confidence: 0, alternatives: [] };
  }

  const bestMatch = scores[0];
  
  // Calculate confidence based on:
  // 1. Absolute match quality
  // 2. Relative margin to next best match
  let confidence = bestMatch.score * 100;

  // If the difference is too large, reduce confidence significantly
  if (bestMatch.difference > DETECTION_CONFIG.MAX_FLOOR_MATCH_DIFFERENCE) {
    confidence *= 0.5;
  }

  // If there's a close second match, reduce confidence
  if (scores.length > 1) {
    const marginToSecond = bestMatch.score - scores[1].score;
    if (marginToSecond < 0.3) {
      confidence *= 0.7;
    }
  }

  // Cap confidence at 100
  confidence = Math.min(100, Math.max(0, confidence));

  // Prepare alternatives (excluding the best match)
  const alternatives = scores.slice(1, 4).map(({ floor, score }) => ({
    floor,
    confidence: Math.min(100, score * 100),
  }));

  return {
    floor: bestMatch.floor,
    confidence,
    alternatives,
  };
}

/**
 * Calculate the pressure per floor for a building based on calibration data
 */
export function calculateBuildingPressurePerFloor(floors: Floor[]): number {
  const calibratedFloors = floors
    .filter((f) => f.isCalibrated)
    .sort((a, b) => a.floorNumber - b.floorNumber);

  if (calibratedFloors.length < 2) {
    return BAROMETER_CONFIG.PRESSURE_PER_FLOOR_DEFAULT;
  }

  // Calculate average pressure difference between consecutive floors
  const differences: number[] = [];
  
  for (let i = 1; i < calibratedFloors.length; i++) {
    const pressureDiff = Math.abs(
      calibratedFloors[i].referencePressure - calibratedFloors[i - 1].referencePressure
    );
    const floorDiff = Math.abs(
      calibratedFloors[i].floorNumber - calibratedFloors[i - 1].floorNumber
    );
    
    if (floorDiff > 0) {
      differences.push(pressureDiff / floorDiff);
    }
  }

  if (differences.length === 0) {
    return BAROMETER_CONFIG.PRESSURE_PER_FLOOR_DEFAULT;
  }

  const avgPressurePerFloor = calculateAverage(differences);
  
  // Clamp to reasonable bounds
  return Math.max(
    BAROMETER_CONFIG.PRESSURE_PER_FLOOR_MIN,
    Math.min(BAROMETER_CONFIG.PRESSURE_PER_FLOOR_MAX, avgPressurePerFloor)
  );
}

/**
 * Determine confidence level category
 */
export function getConfidenceLevel(
  confidence: number
): 'high' | 'medium' | 'low' | 'none' {
  if (confidence >= DETECTION_CONFIG.HIGH_CONFIDENCE_THRESHOLD) {
    return 'high';
  }
  if (confidence >= DETECTION_CONFIG.MEDIUM_CONFIDENCE_THRESHOLD) {
    return 'medium';
  }
  if (confidence >= DETECTION_CONFIG.LOW_CONFIDENCE_THRESHOLD) {
    return 'low';
  }
  return 'none';
}

/**
 * Format pressure value for display
 */
export function formatPressure(pressure: number, decimals: number = 2): string {
  return `${pressure.toFixed(decimals)} hPa`;
}

/**
 * Check if pressure readings are stable enough for calibration
 */
export function isPressureStable(
  readings: number[],
  maxStdDev: number = 0.15
): boolean {
  if (readings.length < 5) return false;
  const stdDev = calculateStandardDeviation(readings);
  return stdDev <= maxStdDev;
}

/**
 * Remove outliers from pressure readings using IQR method
 */
export function removeOutliers(values: number[]): number[] {
  if (values.length < 4) return values;

  const sorted = [...values].sort((a, b) => a - b);
  const q1Index = Math.floor(sorted.length * 0.25);
  const q3Index = Math.floor(sorted.length * 0.75);
  
  const q1 = sorted[q1Index];
  const q3 = sorted[q3Index];
  const iqr = q3 - q1;
  
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  return values.filter((v) => v >= lowerBound && v <= upperBound);
}

