export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function generateCode(prefix: string): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export function parseJsonArray<T = string>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function mapHostel(h: {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string | null;
  email: string | null;
  totalCapacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: h.id,
    name: h.name,
    code: h.code,
    address: h.address,
    city: h.city,
    state: h.state,
    postal_code: h.postalCode,
    phone: h.phone,
    email: h.email,
    total_capacity: h.totalCapacity,
    is_active: h.isActive,
    created_at: h.createdAt.toISOString(),
    updated_at: h.updatedAt.toISOString(),
  };
}

export function mapBuilding(b: {
  id: string;
  hostelId: string;
  name: string;
  code: string;
  genderPolicy: string;
  floorsCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: b.id,
    hostel_id: b.hostelId,
    name: b.name,
    code: b.code,
    gender_policy: b.genderPolicy,
    floors_count: b.floorsCount,
    is_active: b.isActive,
    created_at: b.createdAt.toISOString(),
    updated_at: b.updatedAt.toISOString(),
  };
}

export function mapFloor(f: {
  id: string;
  hostelId: string;
  buildingId: string;
  floorNumber: number;
  label: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: f.id,
    hostel_id: f.hostelId,
    building_id: f.buildingId,
    floor_number: f.floorNumber,
    label: f.label,
    is_active: f.isActive,
    created_at: f.createdAt.toISOString(),
    updated_at: f.updatedAt.toISOString(),
  };
}

export function mapBed(b: {
  id: string;
  hostelId: string;
  roomId: string;
  bedCode: string;
  monthlyRentOverride: number | null;
  operationalStatus: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: b.id,
    hostel_id: b.hostelId,
    room_id: b.roomId,
    bed_code: b.bedCode,
    monthly_rent_override: b.monthlyRentOverride,
    operational_status: b.operationalStatus,
    created_at: b.createdAt.toISOString(),
    updated_at: b.updatedAt.toISOString(),
  };
}

export function mapRoom(r: {
  id: string;
  hostelId: string;
  buildingId: string;
  floorId: string;
  roomNumber: string;
  roomType: string;
  capacity: number;
  monthlyRent: number;
  securityDeposit: number;
  facilitiesJson: string;
  operationalStatus: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: r.id,
    hostel_id: r.hostelId,
    building_id: r.buildingId,
    floor_id: r.floorId,
    room_number: r.roomNumber,
    room_type: r.roomType,
    capacity: r.capacity,
    monthly_rent: r.monthlyRent,
    security_deposit: r.securityDeposit,
    facilities: parseJsonArray<string>(r.facilitiesJson),
    operational_status: r.operationalStatus,
    notes: r.notes,
    created_at: r.createdAt.toISOString(),
    updated_at: r.updatedAt.toISOString(),
  };
}

export function mapResident(r: {
  id: string;
  hostelId: string;
  profileId: string | null;
  residentCode: string;
  fullName: string;
  profileImagePath: string | null;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  address: string | null;
  guardianName: string | null;
  guardianContact: string | null;
  emergencyContact: string | null;
  identityDocType: string | null;
  identityDocNumberMasked: string | null;
  organizationOrCollege: string | null;
  joiningDate: string | null;
  monthlyRent: number;
  securityDeposit: number;
  agreementStart: string | null;
  agreementEnd: string | null;
  agreementNotes: string | null;
  status: string;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: r.id,
    hostel_id: r.hostelId,
    profile_id: r.profileId,
    resident_code: r.residentCode,
    full_name: r.fullName,
    profile_image_path: r.profileImagePath,
    email: r.email,
    phone: r.phone,
    date_of_birth: r.dateOfBirth,
    address: r.address,
    guardian_name: r.guardianName,
    guardian_contact: r.guardianContact,
    emergency_contact: r.emergencyContact,
    identity_doc_type: r.identityDocType,
    identity_doc_number_masked: r.identityDocNumberMasked,
    organization_or_college: r.organizationOrCollege,
    joining_date: r.joiningDate,
    monthly_rent: r.monthlyRent,
    security_deposit: r.securityDeposit,
    agreement_start: r.agreementStart,
    agreement_end: r.agreementEnd,
    agreement_notes: r.agreementNotes,
    status: r.status,
    verified_by: r.verifiedBy,
    verified_at: r.verifiedAt ? r.verifiedAt.toISOString() : null,
    created_at: r.createdAt.toISOString(),
    updated_at: r.updatedAt.toISOString(),
  };
}
