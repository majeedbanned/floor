import { Floor } from './Floor';

export interface CalibrationSession {
  id: string;
  buildingId: string;
  floorId: string;
  pressureReadings: number[];
  averagePressure: number;
  standardDeviation: number;
  minPressure: number;
  maxPressure: number;
  timestamp: Date;
  deviceInfo: string;
  notes?: string;
  isSuccessful: boolean;
}

export interface CalibrationProgress {
  buildingId: string;
  totalFloors: number;
  calibratedFloors: number;
  uncalibratedFloorIds: string[];
  lastCalibrationDate: Date | null;
  isComplete: boolean;
}

export interface CalibrationTestResult {
  actualFloor: Floor;
  detectedFloor: Floor | null;
  isCorrect: boolean;
  confidence: number;
  currentPressure: number;
  timestamp: Date;
}

export interface ActiveCalibration {
  buildingId: string;
  floorId: string;
  startedAt: Date;
  readings: number[];
  isCapturing: boolean;
}

