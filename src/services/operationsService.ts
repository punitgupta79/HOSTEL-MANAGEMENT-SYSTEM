import { api } from '@/lib/api';
import { convertImageToWebP } from '@/utils/format';
import type {
  Announcement,
  AppNotification,
  AppRole,
  AttendanceStatus,
  Complaint,
  ComplaintCategory,
  ComplaintComment,
  ComplaintPriority,
  ComplaintStatus,
  HostelSetting,
  Invoice,
  MaintenanceStatus,
  MaintenanceTask,
  Payment,
  Resident,
  RoomAllocation,
  StaffAttendance,
  StaffMember,
} from '@/types/domain';

const ALLOWED_COMPLAINT_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  submitted: ['assigned', 'in_progress', 'resolved'],
  assigned: ['in_progress', 'resolved'],
  in_progress: ['resolved'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

export function canTransitionComplaintStatus(from: ComplaintStatus, to: ComplaintStatus): boolean {
  if (from === to) return true;
  return ALLOWED_COMPLAINT_TRANSITIONS[from]?.includes(to) ?? false;
}

export async function listComplaints(hostelId: string): Promise<Complaint[]> {
  return api.get<Complaint[]>(`/api/complaints?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function createComplaint(params: {
  hostel_id: string;
  resident_id: string;
  room_id: string | null;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  files?: File[];
}): Promise<Complaint> {
  const image_paths: string[] = [];
  for (const file of params.files ?? []) {
    if (!file.type.startsWith('image/')) continue;
    const webp = await convertImageToWebP(file, 0.82, 1200);
    const formData = new FormData();
    formData.append('file', webp);
    const uploaded = await api.post<{ path: string }>('/api/files/upload/complaint-attachment', formData);
    image_paths.push(uploaded.path);
  }

  return api.post<Complaint>('/api/complaints', {
    hostel_id: params.hostel_id,
    resident_id: params.resident_id,
    room_id: params.room_id,
    category: params.category,
    priority: params.priority,
    title: params.title,
    description: params.description,
    image_paths,
  });
}

export async function updateComplaintWorkflow(params: {
  complaint: Complaint;
  nextStatus: ComplaintStatus;
  assignedStaffId?: string | null;
  resolutionNotes?: string;
}): Promise<void> {
  if (!canTransitionComplaintStatus(params.complaint.status, params.nextStatus)) {
    throw new Error(
      `Invalid status transition from ${params.complaint.status} to ${params.nextStatus}.`
    );
  }

  await api.patch(`/api/complaints/${encodeURIComponent(params.complaint.id)}/workflow`, {
    status: params.nextStatus,
    assigned_staff_id: params.assignedStaffId,
    resolution_notes: params.resolutionNotes,
  });
}

export async function listComplaintComments(complaintId: string): Promise<ComplaintComment[]> {
  return api.get<ComplaintComment[]>(`/api/complaints/${encodeURIComponent(complaintId)}/comments`);
}

export async function addComplaintComment(params: {
  complaint_id: string;
  author_id: string;
  author_name: string;
  author_role: AppRole;
  body: string;
  is_internal?: boolean;
}): Promise<ComplaintComment> {
  return api.post<ComplaintComment>(
    `/api/complaints/${encodeURIComponent(params.complaint_id)}/comments`,
    {
      body: params.body,
      is_internal: Boolean(params.is_internal),
    }
  );
}

export async function listMaintenanceTasks(hostelId: string): Promise<MaintenanceTask[]> {
  return api.get<MaintenanceTask[]>(`/api/maintenance?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function createMaintenanceTask(
  payload: Omit<
    MaintenanceTask,
    'id' | 'completed_at' | 'created_at' | 'updated_at' | 'room' | 'assigned_staff'
  >
): Promise<MaintenanceTask> {
  return api.post<MaintenanceTask>('/api/maintenance', payload);
}

export async function updateMaintenanceStatus(
  taskId: string,
  status: MaintenanceStatus,
  actualCost?: number
): Promise<void> {
  await api.patch(`/api/maintenance/${encodeURIComponent(taskId)}/status`, {
    status,
    actual_cost: actualCost,
  });
}

export async function listStaff(hostelId: string): Promise<StaffMember[]> {
  return api.get<StaffMember[]>(`/api/staff?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function saveStaffMember(
  payload: Omit<StaffMember, 'id' | 'created_at' | 'updated_at' | 'staff_code'> & {
    id?: string;
    staff_code?: string;
  }
): Promise<StaffMember> {
  return api.post<StaffMember>('/api/staff', payload);
}

export async function listStaffAttendance(hostelId: string, date: string): Promise<StaffAttendance[]> {
  return api.get<StaffAttendance[]>(
    `/api/staff-attendance?hostelId=${encodeURIComponent(hostelId)}&date=${encodeURIComponent(date)}`
  );
}

export async function upsertStaffAttendance(params: {
  hostel_id: string;
  staff_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  recorded_by: string | null;
  notes?: string;
}): Promise<void> {
  await api.post('/api/staff-attendance', params);
}

export async function listAnnouncements(hostelId: string): Promise<Announcement[]> {
  return api.get<Announcement[]>(`/api/announcements?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function publishAnnouncement(
  payload: Omit<Announcement, 'id' | 'created_at'>
): Promise<Announcement> {
  return api.post<Announcement>('/api/announcements', payload);
}

export async function listMyNotifications(_userId: string): Promise<AppNotification[]> {
  return api.get<AppNotification[]>('/api/notifications');
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.patch(`/api/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllNotificationsRead(_userId: string): Promise<void> {
  await api.post('/api/notifications/read-all');
}

export async function getResidentPortalBundle(_profileId: string): Promise<{
  resident: Resident | null;
  allocation: RoomAllocation | null;
  invoices: Invoice[];
  payments: Payment[];
  complaints: Complaint[];
  announcements: Announcement[];
}> {
  return api.get('/api/portal/me');
}

export async function updateResidentSelfDetails(
  _residentId: string,
  fields: { phone: string; address: string; emergency_contact: string }
): Promise<void> {
  await api.patch('/api/portal/me', fields);
}

export async function listHostelSettings(hostelId: string): Promise<HostelSetting[]> {
  return api.get<HostelSetting[]>(`/api/settings?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function upsertHostelSetting(
  hostelId: string,
  key: string,
  value: Record<string, unknown>,
  _updatedBy: string | null
): Promise<void> {
  await api.post('/api/settings', { hostel_id: hostelId, key, value });
}
