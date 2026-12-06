import { describe, expect, it } from 'vitest';
import { deriveBedStatus, deriveRoomStatus } from '@/services/hostelService';
import type { Bed, Room } from '@/types/domain';

const baseRoom: Room = {
  id: 'room-1',
  hostel_id: 'h-1',
  building_id: 'b-1',
  floor_id: 'f-1',
  room_number: '101',
  room_type: '2-Sharing',
  capacity: 2,
  monthly_rent: 8500,
  security_deposit: 10000,
  facilities: ['Wi-Fi'],
  operational_status: 'operational',
  notes: null,
  created_at: '',
  updated_at: '',
};

const makeBed = (id: string, status: Bed['operational_status'] = 'operational'): Bed => ({
  id,
  hostel_id: 'h-1',
  room_id: 'room-1',
  bed_code: id,
  monthly_rent_override: null,
  operational_status: status,
  created_at: '',
  updated_at: '',
});

describe('Phase 2: Hostel Hierarchy & Derived Room/Bed Status', () => {
  it('derives bed status from active allocation and operational hold', () => {
    const bed = makeBed('B1', 'operational');
    expect(deriveBedStatus(bed, baseRoom, undefined)).toBe('available');
    expect(deriveBedStatus(bed, baseRoom, { resident_id: 'res-1', resident: { full_name: 'Aarav' } })).toBe('occupied');
    expect(deriveBedStatus(bed, { operational_status: 'maintenance' }, undefined)).toBe('maintenance');
    expect(deriveBedStatus(makeBed('B2', 'maintenance'), baseRoom, undefined)).toBe('maintenance');
  });

  it('derives room status accurately from bed occupancy', () => {
    const b1: Bed = { ...makeBed('B1'), derived_status: 'occupied' };
    const b2: Bed = { ...makeBed('B2'), derived_status: 'available' };
    expect(deriveRoomStatus(baseRoom, [b1, b2])).toEqual({
      derived_status: 'partially_occupied',
      occupied_beds: 1,
      available_beds: 1,
    });

    const b2Occupied: Bed = { ...b2, derived_status: 'occupied' };
    expect(deriveRoomStatus(baseRoom, [b1, b2Occupied])).toEqual({
      derived_status: 'full',
      occupied_beds: 2,
      available_beds: 0,
    });

    expect(deriveRoomStatus({ ...baseRoom, operational_status: 'maintenance' }, [b1, b2])).toEqual({
      derived_status: 'maintenance',
      occupied_beds: 0,
      available_beds: 0,
    });
  });
});
