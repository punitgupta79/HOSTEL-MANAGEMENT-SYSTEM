import { api } from '@/lib/api';
import { memoryCache } from '@/lib/cache';
import type {
  Bed,
  BedStatus,
  Building,
  Floor,
  Hostel,
  Room,
  RoomAllocation,
  RoomStatus,
} from '@/types/domain';

export interface RoomInput {
  hostel_id: string;
  building_id: string;
  floor_id: string;
  room_number: string;
  room_type: string;
  capacity: number;
  monthly_rent: number;
  security_deposit: number;
  facilities: string[];
  operational_status: 'operational' | 'maintenance' | 'inactive';
  notes?: string | null;
}

export function deriveBedStatus(
  bed: Bed,
  room: Pick<Room, 'operational_status'>,
  activeAllocation?: Pick<RoomAllocation, 'resident_id'> & { resident?: { full_name: string } | null }
): BedStatus {
  if (bed.operational_status === 'inactive' || room.operational_status === 'inactive') return 'inactive';
  if (bed.operational_status === 'maintenance' || room.operational_status === 'maintenance') return 'maintenance';
  if (activeAllocation) return 'occupied';
  return 'available';
}

export function deriveRoomStatus(
  room: Room,
  beds: Bed[]
): {
  derived_status: RoomStatus;
  occupied_beds: number;
  available_beds: number;
} {
  if (room.operational_status === 'inactive') {
    return { derived_status: 'inactive', occupied_beds: 0, available_beds: 0 };
  }
  if (room.operational_status === 'maintenance') {
    return { derived_status: 'maintenance', occupied_beds: 0, available_beds: 0 };
  }

  const operationalBeds = beds.filter(
    (b) => b.derived_status !== 'inactive' && b.derived_status !== 'maintenance'
  );
  const occupied = operationalBeds.filter((b) => b.derived_status === 'occupied').length;
  const available = operationalBeds.filter((b) => b.derived_status === 'available').length;

  let derived_status: RoomStatus = 'available';
  if (occupied > 0 && available > 0) derived_status = 'partially_occupied';
  else if (occupied > 0 && available === 0) derived_status = 'full';
  else if (operationalBeds.length === 0 && beds.length > 0) derived_status = 'maintenance';

  return { derived_status, occupied_beds: occupied, available_beds: available };
}

export async function listHostels(): Promise<Hostel[]> {
  const cached = memoryCache.get<Hostel[]>('hostels:all');
  if (cached) return cached;
  const rows = await api.get<Hostel[]>('/api/hostels');
  memoryCache.set('hostels:all', rows, 20_000);
  return rows;
}

export async function createOrUpdateHostel(
  payload: Omit<Hostel, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<Hostel> {
  const saved = await api.post<Hostel>('/api/hostels', payload);
  memoryCache.invalidate('hostels:');
  return saved;
}

export async function listBuildings(hostelId: string): Promise<Building[]> {
  return api.get<Building[]>(`/api/buildings?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function saveBuilding(
  payload: Omit<Building, 'created_at' | 'updated_at' | 'id'> & { id?: string }
): Promise<Building> {
  return api.post<Building>('/api/buildings', payload);
}

export async function listFloors(hostelId: string, buildingId?: string): Promise<Floor[]> {
  const qs = buildingId
    ? `hostelId=${encodeURIComponent(hostelId)}&buildingId=${encodeURIComponent(buildingId)}`
    : `hostelId=${encodeURIComponent(hostelId)}`;
  return api.get<Floor[]>(`/api/floors?${qs}`);
}

export async function createFloor(
  payload: Omit<Floor, 'id' | 'created_at' | 'updated_at'>
): Promise<Floor> {
  return api.post<Floor>('/api/floors', payload);
}

export async function listRoomsWithOccupancy(hostelId: string): Promise<Room[]> {
  return api.get<Room[]>(`/api/rooms?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function saveRoomWithBeds(
  input: RoomInput & { id?: string; autoCreateBeds?: boolean }
): Promise<Room> {
  return api.post<Room>('/api/rooms', input);
}

export async function addBedToRoom(payload: {
  hostel_id: string;
  room_id: string;
  bed_code: string;
  monthly_rent_override?: number | null;
}): Promise<Bed> {
  return api.post<Bed>('/api/beds', payload);
}

export async function updateBedStatus(
  bedId: string,
  operational_status: 'operational' | 'maintenance' | 'inactive'
): Promise<void> {
  await api.patch(`/api/beds/${encodeURIComponent(bedId)}/status`, { operational_status });
}
