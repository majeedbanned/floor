import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import {
  Building,
  CreateBuildingInput,
  UpdateBuildingInput,
  Floor,
  CreateFloorInput,
  UpdateFloorInput,
  CalibrationSession,
} from '../types';
import { STORAGE_KEYS } from '../constants/config';

// ==================== BUILDINGS ====================

export async function getBuildings(): Promise<Building[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.BUILDINGS);
    if (!data) return [];
    const buildings = JSON.parse(data);
    // Convert date strings back to Date objects
    return buildings.map((b: Building) => ({
      ...b,
      createdAt: new Date(b.createdAt),
      updatedAt: new Date(b.updatedAt),
    }));
  } catch (error) {
    console.error('Error getting buildings:', error);
    return [];
  }
}

export async function getBuildingById(id: string): Promise<Building | null> {
  const buildings = await getBuildings();
  return buildings.find((b) => b.id === id) || null;
}

export async function createBuilding(input: CreateBuildingInput): Promise<Building> {
  const buildings = await getBuildings();
  const now = new Date();
  
  const newBuilding: Building = {
    id: uuidv4(),
    name: input.name,
    address: input.address,
    totalFloors: input.totalFloors,
    groundFloorNumber: input.groundFloorNumber ?? 0,
    createdAt: now,
    updatedAt: now,
  };
  
  buildings.push(newBuilding);
  await AsyncStorage.setItem(STORAGE_KEYS.BUILDINGS, JSON.stringify(buildings));
  
  // Create default floors for this building
  await createDefaultFloors(newBuilding);
  
  return newBuilding;
}

export async function updateBuilding(
  id: string,
  input: UpdateBuildingInput
): Promise<Building | null> {
  const buildings = await getBuildings();
  const index = buildings.findIndex((b) => b.id === id);
  
  if (index === -1) return null;
  
  const updatedBuilding: Building = {
    ...buildings[index],
    ...input,
    updatedAt: new Date(),
  };
  
  buildings[index] = updatedBuilding;
  await AsyncStorage.setItem(STORAGE_KEYS.BUILDINGS, JSON.stringify(buildings));
  
  return updatedBuilding;
}

export async function deleteBuilding(id: string): Promise<boolean> {
  try {
    const buildings = await getBuildings();
    const filtered = buildings.filter((b) => b.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.BUILDINGS, JSON.stringify(filtered));
    
    // Also delete all floors for this building
    const floors = await getFloors();
    const filteredFloors = floors.filter((f) => f.buildingId !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(filteredFloors));
    
    // Delete calibration history for this building
    const history = await getCalibrationHistory();
    const filteredHistory = history.filter((h) => h.buildingId !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.CALIBRATION_HISTORY, JSON.stringify(filteredHistory));
    
    return true;
  } catch (error) {
    console.error('Error deleting building:', error);
    return false;
  }
}

// ==================== FLOORS ====================

export async function getFloors(): Promise<Floor[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.FLOORS);
    if (!data) return [];
    const floors = JSON.parse(data);
    return floors.map((f: Floor) => ({
      ...f,
      calibratedAt: f.calibratedAt ? new Date(f.calibratedAt) : null,
    }));
  } catch (error) {
    console.error('Error getting floors:', error);
    return [];
  }
}

export async function getFloorsByBuildingId(buildingId: string): Promise<Floor[]> {
  const floors = await getFloors();
  return floors
    .filter((f) => f.buildingId === buildingId)
    .sort((a, b) => a.floorNumber - b.floorNumber);
}

export async function getFloorById(id: string): Promise<Floor | null> {
  const floors = await getFloors();
  return floors.find((f) => f.id === id) || null;
}

export async function createFloor(input: CreateFloorInput): Promise<Floor> {
  const floors = await getFloors();
  
  const newFloor: Floor = {
    id: uuidv4(),
    buildingId: input.buildingId,
    floorNumber: input.floorNumber,
    label: input.label,
    referencePressure: 0,
    pressureDifferenceFromGround: 0,
    calibratedAt: null,
    samples: [],
    isCalibrated: false,
  };
  
  floors.push(newFloor);
  await AsyncStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(floors));
  
  return newFloor;
}

export async function updateFloor(
  id: string,
  input: UpdateFloorInput
): Promise<Floor | null> {
  const floors = await getFloors();
  const index = floors.findIndex((f) => f.id === id);
  
  if (index === -1) return null;
  
  const updatedFloor: Floor = {
    ...floors[index],
    ...input,
  };
  
  floors[index] = updatedFloor;
  await AsyncStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(floors));
  
  return updatedFloor;
}

export async function deleteFloor(id: string): Promise<boolean> {
  try {
    const floors = await getFloors();
    const filtered = floors.filter((f) => f.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.FLOORS, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error('Error deleting floor:', error);
    return false;
  }
}

async function createDefaultFloors(building: Building): Promise<void> {
  const floorLabels = generateFloorLabels(building.totalFloors, building.groundFloorNumber);
  
  for (let i = 0; i < building.totalFloors; i++) {
    const floorNumber = i - building.groundFloorNumber;
    await createFloor({
      buildingId: building.id,
      floorNumber,
      label: floorLabels[i],
    });
  }
}

function generateFloorLabels(totalFloors: number, groundFloorIndex: number): string[] {
  const labels: string[] = [];
  
  for (let i = 0; i < totalFloors; i++) {
    const floorNumber = i - groundFloorIndex;
    
    if (floorNumber < 0) {
      labels.push(`Basement ${Math.abs(floorNumber)}`);
    } else if (floorNumber === 0) {
      labels.push('Ground Floor');
    } else {
      labels.push(`Floor ${floorNumber}`);
    }
  }
  
  return labels;
}

// ==================== CALIBRATION HISTORY ====================

export async function getCalibrationHistory(): Promise<CalibrationSession[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.CALIBRATION_HISTORY);
    if (!data) return [];
    const history = JSON.parse(data);
    return history.map((h: CalibrationSession) => ({
      ...h,
      timestamp: new Date(h.timestamp),
    }));
  } catch (error) {
    console.error('Error getting calibration history:', error);
    return [];
  }
}

export async function getCalibrationHistoryByBuilding(
  buildingId: string
): Promise<CalibrationSession[]> {
  const history = await getCalibrationHistory();
  return history
    .filter((h) => h.buildingId === buildingId)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export async function getCalibrationHistoryByFloor(
  floorId: string
): Promise<CalibrationSession[]> {
  const history = await getCalibrationHistory();
  return history
    .filter((h) => h.floorId === floorId)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export async function saveCalibrationSession(
  session: CalibrationSession
): Promise<CalibrationSession> {
  const history = await getCalibrationHistory();
  history.push(session);
  await AsyncStorage.setItem(STORAGE_KEYS.CALIBRATION_HISTORY, JSON.stringify(history));
  return session;
}

// ==================== CURRENT BUILDING ====================

export async function getCurrentBuildingId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.CURRENT_BUILDING);
  } catch (error) {
    console.error('Error getting current building:', error);
    return null;
  }
}

export async function setCurrentBuildingId(buildingId: string | null): Promise<void> {
  try {
    if (buildingId) {
      await AsyncStorage.setItem(STORAGE_KEYS.CURRENT_BUILDING, buildingId);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.CURRENT_BUILDING);
    }
  } catch (error) {
    console.error('Error setting current building:', error);
  }
}

// ==================== DETECTION HISTORY ====================

export interface DetectionHistoryEntry {
  id: string;
  buildingId: string;
  buildingName: string;
  floorId: string | null;
  floorLabel: string | null;
  floorNumber: number | null;
  confidence: number;
  pressure: number;
  timestamp: Date;
}

export async function getDetectionHistory(): Promise<DetectionHistoryEntry[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.DETECTION_HISTORY);
    if (!data) return [];
    const history = JSON.parse(data);
    return history.map((h: DetectionHistoryEntry) => ({
      ...h,
      timestamp: new Date(h.timestamp),
    }));
  } catch (error) {
    console.error('Error getting detection history:', error);
    return [];
  }
}

export async function saveDetectionEntry(
  entry: Omit<DetectionHistoryEntry, 'id'>
): Promise<DetectionHistoryEntry> {
  const history = await getDetectionHistory();
  const newEntry: DetectionHistoryEntry = {
    ...entry,
    id: uuidv4(),
  };
  
  // Keep only last 100 entries
  history.unshift(newEntry);
  if (history.length > 100) {
    history.pop();
  }
  
  await AsyncStorage.setItem(STORAGE_KEYS.DETECTION_HISTORY, JSON.stringify(history));
  return newEntry;
}

export async function clearDetectionHistory(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.DETECTION_HISTORY);
}

// ==================== UTILITY ====================

export async function clearAllData(): Promise<void> {
  try {
    const keys = Object.values(STORAGE_KEYS);
    await AsyncStorage.multiRemove(keys);
  } catch (error) {
    console.error('Error clearing all data:', error);
  }
}

export async function exportAllData(): Promise<string> {
  try {
    const buildings = await getBuildings();
    const floors = await getFloors();
    const calibrationHistory = await getCalibrationHistory();
    const detectionHistory = await getDetectionHistory();
    const currentBuildingId = await getCurrentBuildingId();
    
    const data = {
      buildings,
      floors,
      calibrationHistory,
      detectionHistory,
      currentBuildingId,
      exportedAt: new Date().toISOString(),
    };
    
    return JSON.stringify(data, null, 2);
  } catch (error) {
    console.error('Error exporting data:', error);
    throw error;
  }
}

