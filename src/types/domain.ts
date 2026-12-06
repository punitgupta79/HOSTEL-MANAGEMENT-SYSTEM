export type AppRole =
  | 'super_admin'
  | 'hostel_admin'
  | 'warden'
  | 'accountant'
  | 'receptionist'
  | 'maintenance_staff'
  | 'resident';

export type RoomStatus = 'available' | 'partially_occupied' | 'full' | 'maintenance' | 'inactive';
export type BedStatus = 'available' | 'occupied' | 'reserved' | 'maintenance' | 'inactive';
export type ResidentStatus = 'pending' | 'verified' | 'active' | 'checked_out' | 'suspended';
export type ApplicationStatus = 'submitted' | 'verification' | 'approved' | 'rejected' | 'waitlisted' | 'booking_confirmed' | 'checked_in' | 'cancelled';
export type BookingStatus = 'pending' | 'confirmed' | 'checked_in' | 'cancelled' | 'expired';
export type AllocationStatus = 'active' | 'transferred' | 'checked_out' | 'cancelled';
export type InvoiceStatus = 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'void';
export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'online_gateway';
export type PaymentStatus = 'pending' | 'verified' | 'failed' | 'refunded';
export type ComplaintCategory = 'electricity' | 'plumbing' | 'cleaning' | 'internet' | 'furniture' | 'security' | 'other';
export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ComplaintStatus = 'submitted' | 'assigned' | 'in_progress' | 'resolved' | 'closed';
export type MaintenanceStatus = 'open' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
export type AttendanceStatus = 'present' | 'absent' | 'half_day' | 'on_leave';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserRoleRecord {
  id: string;
  user_id: string;
  hostel_id: string | null;
  role: AppRole;
  created_at: string;
}

export interface Hostel {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone: string | null;
  email: string | null;
  total_capacity: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Building {
  id: string;
  hostel_id: string;
  name: string;
  code: string;
  gender_policy: 'male' | 'female' | 'co_ed';
  floors_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Floor {
  id: string;
  hostel_id: string;
  building_id: string;
  floor_number: number;
  label: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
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
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Computed / joined fields
  occupied_beds?: number;
  available_beds?: number;
  derived_status?: RoomStatus;
  building?: Pick<Building, 'id' | 'name' | 'code'>;
  floor?: Pick<Floor, 'id' | 'floor_number' | 'label'>;
  beds?: Bed[];
}

export interface Bed {
  id: string;
  hostel_id: string;
  room_id: string;
  bed_code: string;
  monthly_rent_override: number | null;
  operational_status: 'operational' | 'maintenance' | 'inactive';
  created_at: string;
  updated_at: string;
  derived_status?: BedStatus;
  active_resident_id?: string | null;
  active_resident_name?: string | null;
}

export interface Resident {
  id: string;
  hostel_id: string;
  profile_id: string | null;
  resident_code: string;
  full_name: string;
  profile_image_path: string | null;
  email: string;
  phone: string;
  date_of_birth: string | null;
  address: string | null;
  guardian_name: string | null;
  guardian_contact: string | null;
  emergency_contact: string | null;
  identity_doc_type: string | null;
  identity_doc_number_masked: string | null;
  organization_or_college: string | null;
  joining_date: string | null;
  monthly_rent: number;
  security_deposit: number;
  agreement_start: string | null;
  agreement_end: string | null;
  agreement_notes: string | null;
  status: ResidentStatus;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  active_allocation?: RoomAllocation | null;
}

export interface ResidentDocument {
  id: string;
  hostel_id: string;
  resident_id: string;
  document_type: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  verified: boolean;
  uploaded_by: string | null;
  created_at: string;
}

export interface Application {
  id: string;
  hostel_id: string;
  application_number: string;
  applicant_name: string;
  email: string;
  phone: string;
  date_of_birth: string | null;
  address: string | null;
  guardian_name: string | null;
  guardian_contact: string | null;
  emergency_contact: string | null;
  organization_or_college: string | null;
  preferred_room_type: string | null;
  preferred_bed_id: string | null;
  expected_move_in_date: string;
  monthly_rent_agreed: number;
  security_deposit_agreed: number;
  document_storage_path: string | null;
  status: ApplicationStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  hostel_id: string;
  application_id: string | null;
  resident_id: string | null;
  bed_id: string;
  check_in_scheduled_date: string;
  check_out_expected_date: string | null;
  booking_amount: number;
  status: BookingStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  bed?: Bed;
  resident?: Pick<Resident, 'id' | 'full_name' | 'resident_code'>;
}

export interface RoomAllocation {
  id: string;
  hostel_id: string;
  resident_id: string;
  room_id: string;
  bed_id: string;
  start_date: string;
  end_date: string | null;
  expected_checkout_date: string | null;
  monthly_rent: number;
  is_primary: boolean;
  status: AllocationStatus;
  transfer_reason: string | null;
  allocated_by: string | null;
  checked_out_by: string | null;
  created_at: string;
  updated_at: string;
  room?: Pick<Room, 'id' | 'room_number' | 'room_type' | 'building_id' | 'floor_id'>;
  bed?: Pick<Bed, 'id' | 'bed_code'>;
  resident?: Pick<Resident, 'id' | 'full_name' | 'resident_code' | 'phone' | 'email'>;
}

export interface FeeStructure {
  id: string;
  hostel_id: string;
  name: string;
  room_type: string;
  monthly_rent: number;
  security_deposit: number;
  admission_fee: number;
  electricity_charge: number;
  water_charge: number;
  mess_charge: number;
  late_fee_per_day: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  description: string;
  category: 'rent' | 'security_deposit' | 'admission' | 'electricity' | 'water' | 'mess' | 'late_fee' | 'discount' | 'other';
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface Invoice {
  id: string;
  hostel_id: string;
  resident_id: string;
  allocation_id: string | null;
  invoice_number: string;
  billing_period_start: string;
  billing_period_end: string;
  due_date: string;
  subtotal: number;
  discount_amount: number;
  late_fee_amount: number;
  total_amount: number;
  paid_amount: number;
  refunded_amount: number;
  balance_due: number;
  status: InvoiceStatus;
  notes: string | null;
  issued_by: string | null;
  created_at: string;
  updated_at: string;
  resident?: Pick<Resident, 'id' | 'full_name' | 'resident_code' | 'email' | 'phone'>;
  items?: InvoiceItem[];
}

export interface Payment {
  id: string;
  hostel_id: string;
  invoice_id: string | null;
  resident_id: string;
  payment_number: string;
  idempotency_key: string;
  amount: number;
  payment_method: PaymentMethod;
  gateway_reference: string | null;
  transaction_reference: string | null;
  status: PaymentStatus;
  paid_at: string;
  recorded_by: string | null;
  notes: string | null;
  created_at: string;
  resident?: Pick<Resident, 'id' | 'full_name' | 'resident_code'>;
  invoice?: Pick<Invoice, 'id' | 'invoice_number'>;
}

export interface Refund {
  id: string;
  hostel_id: string;
  payment_id: string;
  invoice_id: string | null;
  resident_id: string;
  refund_number: string;
  amount: number;
  reason: string;
  refund_method: PaymentMethod;
  reference_number: string | null;
  processed_by: string | null;
  processed_at: string;
  created_at: string;
}

export interface Expense {
  id: string;
  hostel_id: string;
  category: string;
  description: string;
  vendor_name: string | null;
  amount: number;
  expense_date: string;
  payment_method: PaymentMethod;
  receipt_reference: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface Complaint {
  id: string;
  hostel_id: string;
  resident_id: string;
  room_id: string | null;
  ticket_number: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  image_paths: string[];
  status: ComplaintStatus;
  assigned_staff_id: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  resident?: Pick<Resident, 'id' | 'full_name' | 'resident_code'>;
  room?: Pick<Room, 'id' | 'room_number'>;
  assigned_staff?: Pick<StaffMember, 'id' | 'full_name' | 'designation'> | null;
}

export interface ComplaintComment {
  id: string;
  complaint_id: string;
  author_id: string;
  author_name: string;
  author_role: AppRole;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export interface MaintenanceTask {
  id: string;
  hostel_id: string;
  room_id: string | null;
  complaint_id: string | null;
  assigned_staff_id: string | null;
  title: string;
  description: string;
  priority: ComplaintPriority;
  status: MaintenanceStatus;
  scheduled_date: string | null;
  completed_at: string | null;
  cost_estimate: number;
  actual_cost: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  room?: Pick<Room, 'id' | 'room_number'> | null;
  assigned_staff?: Pick<StaffMember, 'id' | 'full_name' | 'designation'> | null;
}

export interface StaffMember {
  id: string;
  hostel_id: string;
  profile_id: string | null;
  staff_code: string;
  full_name: string;
  role: AppRole;
  designation: string;
  phone: string;
  email: string | null;
  shift_schedule: string | null;
  duty_area: string | null;
  joined_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StaffAttendance {
  id: string;
  hostel_id: string;
  staff_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  check_in_time: string | null;
  check_out_time: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  hostel_id: string;
  title: string;
  body: string;
  audience: 'all' | 'residents' | 'staff';
  priority: 'normal' | 'important' | 'emergency';
  published_by: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  hostel_id: string | null;
  user_id: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp';
  category: 'rent_reminder' | 'payment_confirmation' | 'complaint_update' | 'maintenance' | 'emergency' | 'announcement' | 'general';
  title: string;
  message: string;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  hostel_id: string | null;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface HostelSetting {
  id: string;
  hostel_id: string;
  key: string;
  value: Record<string, unknown>;
  updated_by: string | null;
  updated_at: string;
}

export interface DashboardMetrics {
  totalResidents: number;
  totalBuildings: number;
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyPercentage: number;
  monthlyRevenue: number;
  pendingPayments: number;
  overdueInvoices: number;
  openComplaints: number;
  maintenanceRooms: number;
  openMaintenanceTasks: number;
}
