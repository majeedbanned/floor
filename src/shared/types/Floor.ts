export interface Floor {
  id: string;
  buildingId: string;
  floorNumber: number; // e.g., -1 (basement), 0 (ground), 1, 2, etc.
  label: string; // e.g., "Ground Floor", "First Floor", "Parking B1"
  referencePressure: number; // hPa - average captured during calibration
  pressureDifferenceFromGround: number; // Difference from ground floor
  calibratedAt: Date | null;
  samples: number[]; // Raw pressure samples for accuracy reference
  isCalibrated: boolean;
}

export interface CreateFloorInput {
  buildingId: string;
  floorNumber: number;
  label: string;
}

export interface UpdateFloorInput {
  label?: string;
  referencePressure?: number;
  pressureDifferenceFromGround?: number;
  samples?: number[];
  isCalibrated?: boolean;
  calibratedAt?: Date | null;
}

export interface FloorDetectionResult {
  floor: Floor | null;
  confidence: number; // 0-100 percentage
  currentPressure: number;
  pressureDifferenceFromGround: number;
  alternativeFloors: {
    floor: Floor;
    confidence: number;
  }[];
  timestamp: Date;
}

