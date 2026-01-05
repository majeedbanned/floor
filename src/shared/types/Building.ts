export interface Building {
  id: string;
  name: string;
  address?: string;
  totalFloors: number;
  groundFloorNumber: number; // Which floor is considered "ground" (usually 0)
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBuildingInput {
  name: string;
  address?: string;
  totalFloors: number;
  groundFloorNumber?: number;
}

export interface UpdateBuildingInput {
  name?: string;
  address?: string;
  totalFloors?: number;
  groundFloorNumber?: number;
}

