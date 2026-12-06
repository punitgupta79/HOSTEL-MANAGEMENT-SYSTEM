import { api } from '@/lib/api';
import { convertImageToWebP } from '@/utils/format';
import type {
  Application,
  ApplicationStatus,
  AuditLog,
  Booking,
  Resident,
  ResidentDocument,
  RoomAllocation,
} from '@/types/domain';

const ALLOWED_DOC_MIMES = new Set(['image/webp', 'image/png', 'image/jpeg', 'application/pdf']);
const MAX_DOC_BYTES = 10 * 1024 * 1024;

export async function listResidents(hostelId: string): Promise<Resident[]> {
  return api.get<Resident[]>(`/api/residents?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function saveResident(
  payload: Partial<Resident> & {
    id?: string;
    hostel_id: string;
    full_name: string;
    email: string;
    phone: string;
  }
): Promise<Resident> {
  const { active_allocation: _unused, ...rest } = payload;
  return api.post<Resident>('/api/residents', rest);
}

export async function verifyResident(residentId: string, _verifierId: string): Promise<void> {
  await api.post(`/api/residents/${encodeURIComponent(residentId)}/verify`);
}

export async function uploadResidentAvatar(
  _hostelId: string,
  residentId: string,
  file: File
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Profile image must be an image file.');
  }
  const webpFile = await convertImageToWebP(file, 0.82, 600);
  const formData = new FormData();
  formData.append('file', webpFile);
  const res = await api.post<{ path: string }>(
    `/api/files/upload/resident-avatar/${encodeURIComponent(residentId)}`,
    formData
  );
  return res.path;
}

export async function listResidentDocuments(residentId: string): Promise<ResidentDocument[]> {
  return api.get<ResidentDocument[]>(`/api/residents/${encodeURIComponent(residentId)}/documents`);
}

export async function uploadResidentDocument(params: {
  hostel_id: string;
  resident_id: string;
  document_type: string;
  file: File;
  uploaded_by: string;
}): Promise<ResidentDocument> {
  if (!ALLOWED_DOC_MIMES.has(params.file.type)) {
    throw new Error('Allowed document types: WebP, PNG, JPEG, or PDF.');
  }
  if (params.file.size > MAX_DOC_BYTES) {
    throw new Error('Document file size must be 10 MB or less.');
  }

  const preparedFile = params.file.type.startsWith('image/')
    ? await convertImageToWebP(params.file, 0.85, 1600)
    : params.file;

  const formData = new FormData();
  formData.append('file', preparedFile);
  formData.append('document_type', params.document_type);

  return api.post<ResidentDocument>(
    `/api/files/upload/resident-document/${encodeURIComponent(params.resident_id)}`,
    formData
  );
}

export async function getPrivateSignedUrl(
  _bucket: 'resident-documents' | 'resident-avatars' | 'complaint-attachments',
  storagePath: string
): Promise<string> {
  // Served securely via authenticated Express RBAC file endpoint (never static)
  return `/api/files/${storagePath}`;
}

export async function listResidentHistory(residentId: string): Promise<{
  allocations: RoomAllocation[];
  auditLogs: AuditLog[];
}> {
  return api.get(`/api/residents/${encodeURIComponent(residentId)}/history`);
}

export async function allocateBed(params: {
  hostelId: string;
  residentId: string;
  bedId: string;
  startDate: string;
  expectedCheckoutDate?: string | null;
  monthlyRent?: number | null;
}): Promise<string> {
  const res = await api.post<{ id: string }>('/api/allocations/allocate', params);
  return res.id;
}

export async function transferResidentBed(params: {
  residentId: string;
  newBedId: string;
  transferDate: string;
  reason?: string;
}): Promise<string> {
  const res = await api.post<{ id: string }>('/api/allocations/transfer', params);
  return res.id;
}

export async function checkoutResident(params: {
  residentId: string;
  checkoutDate: string;
  notes?: string;
}): Promise<void> {
  await api.post('/api/allocations/checkout', params);
}

export async function listApplications(hostelId: string): Promise<Application[]> {
  return api.get<Application[]>(`/api/applications?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function createApplication(
  payload: Omit<
    Application,
    | 'id'
    | 'application_number'
    | 'status'
    | 'rejection_reason'
    | 'reviewed_by'
    | 'reviewed_at'
    | 'created_at'
    | 'updated_at'
  >
): Promise<Application> {
  return api.post<Application>('/api/applications', payload);
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
  rejectionReason?: string
): Promise<void> {
  await api.patch(`/api/applications/${encodeURIComponent(applicationId)}/status`, {
    status,
    rejection_reason: rejectionReason || null,
  });
}

export async function approveApplicationAndBook(params: {
  applicationId: string;
  bedId: string;
  expectedMoveIn?: string;
}): Promise<string> {
  const res = await api.post<{ bookingId: string }>(
    `/api/applications/${encodeURIComponent(params.applicationId)}/approve`,
    {
      bedId: params.bedId,
      expectedMoveIn: params.expectedMoveIn,
    }
  );
  return res.bookingId;
}

export async function listBookings(hostelId: string): Promise<Booking[]> {
  return api.get<Booking[]>(`/api/bookings?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function cancelBooking(bookingId: string): Promise<void> {
  await api.post(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`);
}
