import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  Select,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import { ROLE_LABELS } from '@/lib/permissions';
import {
  listStaff,
  listStaffAttendance,
  saveStaffMember,
  upsertStaffAttendance,
} from '@/services/operationsService';
import { sanitizeErrorMessage, toISODate } from '@/utils/format';
import type { AppRole, AttendanceStatus, StaffMember } from '@/types/domain';

export default function StaffPage() {
  const { activeHostelId, user, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'roster' | 'attendance'>('roster');
  const [attendanceDate, setAttendanceDate] = useState(toISODate());
  const [modalOpen, setModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AppRole>('warden');
  const [designation, setDesignation] = useState('Floor Warden');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [shiftSchedule, setShiftSchedule] = useState('08:00 – 17:00');
  const [dutyArea, setDutyArea] = useState('Block A');

  const canManageStaff = can('staff:manage');

  const staffQuery = useQuery({
    queryKey: ['staff', activeHostelId],
    queryFn: () => listStaff(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const attendanceQuery = useQuery({
    queryKey: ['staff-attendance', activeHostelId, attendanceDate],
    queryFn: () => listStaffAttendance(activeHostelId!, attendanceDate),
    enabled: Boolean(activeHostelId && tab === 'attendance'),
  });

  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    for (const row of attendanceQuery.data ?? []) {
      map.set(row.staff_id, row.status);
    }
    return map;
  }, [attendanceQuery.data]);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Staff & Attendance"
        subtitle="Manage hostel personnel, duty schedules, and daily attendance records."
        actions={
          canManageStaff ? (
            <Button leftIcon={<Plus size={16} />} disabled={!activeHostelId} onClick={() => setModalOpen(true)}>
              Add Staff Member
            </Button>
          ) : null
        }
      />

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="tabs-bar">
          <button
            type="button"
            className={`tab-btn ${tab === 'roster' ? 'is-active' : ''}`}
            onClick={() => setTab('roster')}
          >
            Staff Directory ({staffQuery.data?.length ?? 0})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'attendance' ? 'is-active' : ''}`}
            onClick={() => setTab('attendance')}
          >
            Daily Attendance
          </button>
        </div>

        {tab === 'attendance' ? (
          <Input
            type="date"
            aria-label="Attendance date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
            style={{ width: 170 }}
          />
        ) : null}
      </div>

      {tab === 'roster' ? (
        <DataTable<StaffMember>
          data={staffQuery.data ?? []}
          rowKey={(s) => s.id}
          isLoading={staffQuery.isLoading}
          error={staffQuery.error ? sanitizeErrorMessage(staffQuery.error) : null}
          emptyTitle="No staff members added"
          columns={[
            {
              key: 'name',
              header: 'Staff Member',
              render: (s) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{s.full_name}</div>
                  <div className="field-hint">
                    {s.staff_code} • {s.designation}
                  </div>
                </div>
              ),
            },
            { key: 'role', header: 'Role', render: (s) => <Badge tone="info">{ROLE_LABELS[s.role]}</Badge> },
            { key: 'contact', header: 'Contact', render: (s) => s.phone },
            { key: 'shift', header: 'Shift & Area', render: (s) => `${s.shift_schedule || '—'} (${s.duty_area || 'All'})` },
            {
              key: 'status',
              header: 'Status',
              render: (s) => (
                <Badge tone={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
              ),
            },
          ]}
        />
      ) : (
        <DataTable<StaffMember>
          data={(staffQuery.data ?? []).filter((s) => s.is_active)}
          rowKey={(s) => s.id}
          isLoading={attendanceQuery.isLoading || staffQuery.isLoading}
          emptyTitle="No active staff"
          columns={[
            {
              key: 'name',
              header: 'Staff Member',
              render: (s) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{s.full_name}</div>
                  <div className="field-hint">{s.designation}</div>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (s) => {
                const status = attendanceMap.get(s.id);
                return status ? (
                  <Badge tone={statusToBadgeTone(status)}>{formatStatusLabel(status)}</Badge>
                ) : (
                  <span className="field-hint">Not marked</span>
                );
              },
            },
            {
              key: 'mark',
              header: 'Mark Attendance',
              align: 'right',
              render: (s) => (
                <Select
                  aria-label={`Attendance for ${s.full_name}`}
                  value={attendanceMap.get(s.id) ?? ''}
                  onChange={async (e) => {
                    const next = e.target.value as AttendanceStatus;
                    if (!next || !activeHostelId) return;
                    try {
                      await upsertStaffAttendance({
                        hostel_id: activeHostelId,
                        staff_id: s.id,
                        attendance_date: attendanceDate,
                        status: next,
                        recorded_by: user?.id ?? null,
                      });
                      await queryClient.invalidateQueries({
                        queryKey: ['staff-attendance', activeHostelId, attendanceDate],
                      });
                      pushToast({ title: `Marked ${s.full_name} ${formatStatusLabel(next)}`, tone: 'success' });
                    } catch (err) {
                      pushToast({ title: 'Update failed', description: sanitizeErrorMessage(err), tone: 'error' });
                    }
                  }}
                  options={[
                    { value: '', label: 'Select...' },
                    { value: 'present', label: 'Present' },
                    { value: 'half_day', label: 'Half Day' },
                    { value: 'absent', label: 'Absent' },
                    { value: 'on_leave', label: 'On Leave' },
                  ]}
                  style={{ width: 150 }}
                />
              ),
            },
          ]}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Staff Member"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!fullName.trim() || !phone.trim()}
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await saveStaffMember({
                    hostel_id: activeHostelId,
                    profile_id: null,
                    full_name: fullName,
                    role,
                    designation,
                    phone,
                    email: email || null,
                    shift_schedule: shiftSchedule || null,
                    duty_area: dutyArea || null,
                    joined_date: toISODate(),
                    is_active: true,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['staff', activeHostelId] });
                  setModalOpen(false);
                  setFullName('');
                  setPhone('');
                  pushToast({ title: 'Staff member added', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Save failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Save Staff
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Select
              label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value as AppRole)}
              options={[
                { value: 'warden', label: 'Warden' },
                { value: 'accountant', label: 'Accountant' },
                { value: 'receptionist', label: 'Receptionist' },
                { value: 'maintenance_staff', label: 'Maintenance Staff' },
                { value: 'hostel_admin', label: 'Hostel Admin' },
              ]}
            />
          </div>
          <div className="grid-2">
            <Input label="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} />
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid-3">
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Shift Schedule" value={shiftSchedule} onChange={(e) => setShiftSchedule(e.target.value)} />
            <Input label="Duty Area" value={dutyArea} onChange={(e) => setDutyArea(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
