import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Plus, UserCheck, XCircle } from 'lucide-react';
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
import { listRoomsWithOccupancy } from '@/services/hostelService';
import {
  allocateBed,
  approveApplicationAndBook,
  cancelBooking,
  createApplication,
  listApplications,
  listBookings,
  saveResident,
  updateApplicationStatus,
} from '@/services/residentService';
import { formatCurrency, formatDate, sanitizeErrorMessage, toISODate } from '@/utils/format';
import type { Application, Booking } from '@/types/domain';

const applicationSchema = z.object({
  applicant_name: z.string().trim().min(2, 'Applicant name is required'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().min(6, 'Phone number required'),
  organization_or_college: z.string().trim().optional(),
  guardian_name: z.string().trim().optional(),
  guardian_contact: z.string().trim().optional(),
  preferred_room_type: z.string().trim().optional(),
  expected_move_in_date: z.string().min(1, 'Move-in date required'),
  monthly_rent_agreed: z.coerce.number().min(0),
  security_deposit_agreed: z.coerce.number().min(0),
});

export default function AdmissionsPage() {
  const { activeHostelId, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'applications' | 'bookings'>('applications');
  const [statusFilter, setStatusFilter] = useState('all');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [approveTarget, setApproveTarget] = useState<Application | null>(null);
  const [selectedBedId, setSelectedBedId] = useState('');
  const [moveInDate, setMoveInDate] = useState(toISODate());

  const canApprove = can('admissions:approve');

  const appsQuery = useQuery({
    queryKey: ['applications', activeHostelId],
    queryFn: () => listApplications(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const bookingsQuery = useQuery({
    queryKey: ['bookings', activeHostelId],
    queryFn: () => listBookings(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const roomsQuery = useQuery({
    queryKey: ['rooms', activeHostelId],
    queryFn: () => listRoomsWithOccupancy(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const availableBeds = useMemo(() => {
    const beds: { id: string; label: string; rent: number }[] = [];
    for (const room of roomsQuery.data ?? []) {
      if (room.operational_status !== 'operational') continue;
      for (const bed of room.beds ?? []) {
        if (bed.derived_status === 'available') {
          beds.push({
            id: bed.id,
            label: `Room ${room.room_number} • ${bed.bed_code} (${room.room_type})`,
            rent: bed.monthly_rent_override ?? room.monthly_rent,
          });
        }
      }
    }
    return beds;
  }, [roomsQuery.data]);

  const form = useForm({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      applicant_name: '',
      email: '',
      phone: '',
      organization_or_college: '',
      guardian_name: '',
      guardian_contact: '',
      preferred_room_type: '2-Sharing AC',
      expected_move_in_date: toISODate(),
      monthly_rent_agreed: 8500,
      security_deposit_agreed: 10000,
    },
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['applications', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['bookings', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['residents', activeHostelId] }),
    ]);
  };

  const handleCreateApplication = form.handleSubmit(async (values) => {
    if (!activeHostelId) return;
    try {
      await createApplication({
        hostel_id: activeHostelId,
        applicant_name: values.applicant_name,
        email: values.email,
        phone: values.phone,
        date_of_birth: null,
        address: null,
        guardian_name: values.guardian_name || null,
        guardian_contact: values.guardian_contact || null,
        emergency_contact: null,
        organization_or_college: values.organization_or_college || null,
        preferred_room_type: values.preferred_room_type || null,
        preferred_bed_id: null,
        expected_move_in_date: values.expected_move_in_date,
        monthly_rent_agreed: values.monthly_rent_agreed,
        security_deposit_agreed: values.security_deposit_agreed,
        document_storage_path: null,
      });
      await invalidateAll();
      setNewModalOpen(false);
      form.reset();
      pushToast({ title: 'Admission application submitted', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Submission failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const handleApproveAndBook = async () => {
    if (!approveTarget || !selectedBedId) return;
    try {
      await approveApplicationAndBook({
        applicationId: approveTarget.id,
        bedId: selectedBedId,
        expectedMoveIn: moveInDate,
      });
      await invalidateAll();
      setApproveTarget(null);
      pushToast({ title: 'Admission approved & booking confirmed', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Approval failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  };

  const handleCheckInFromApplication = async (app: Application) => {
    if (!activeHostelId || !app.preferred_bed_id) return;
    try {
      const resident = await saveResident({
        hostel_id: activeHostelId,
        full_name: app.applicant_name,
        email: app.email,
        phone: app.phone,
        date_of_birth: app.date_of_birth,
        address: app.address,
        guardian_name: app.guardian_name,
        guardian_contact: app.guardian_contact,
        emergency_contact: app.emergency_contact,
        organization_or_college: app.organization_or_college,
        monthly_rent: app.monthly_rent_agreed,
        security_deposit: app.security_deposit_agreed,
        joining_date: app.expected_move_in_date,
        status: 'verified',
      });

      await allocateBed({
        hostelId: activeHostelId,
        residentId: resident.id,
        bedId: app.preferred_bed_id,
        startDate: toISODate(),
        monthlyRent: app.monthly_rent_agreed,
      });

      await updateApplicationStatus(app.id, 'checked_in');
      await invalidateAll();
      pushToast({ title: `${app.applicant_name} checked in`, tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Check-in failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  };

  const filteredApps = useMemo(() => {
    return (appsQuery.data ?? []).filter((a) => statusFilter === 'all' || a.status === statusFilter);
  }, [appsQuery.data, statusFilter]);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Admissions & Bookings"
        subtitle="Track applications from submission and verification through confirmed bed booking and check-in."
        actions={
          <Button
            leftIcon={<Plus size={16} />}
            disabled={!activeHostelId}
            onClick={() => setNewModalOpen(true)}
          >
            New Application
          </Button>
        }
      />

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'applications'}
            className={`tab-btn ${tab === 'applications' ? 'is-active' : ''}`}
            onClick={() => setTab('applications')}
          >
            Applications ({appsQuery.data?.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bookings'}
            className={`tab-btn ${tab === 'bookings' ? 'is-active' : ''}`}
            onClick={() => setTab('bookings')}
          >
            Bookings ({bookingsQuery.data?.length ?? 0})
          </button>
        </div>

        {tab === 'applications' ? (
          <Select
            aria-label="Filter applications"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Stages' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'verification', label: 'Verification' },
              { value: 'waitlisted', label: 'Waitlisted' },
              { value: 'booking_confirmed', label: 'Booking Confirmed' },
              { value: 'checked_in', label: 'Checked In' },
              { value: 'rejected', label: 'Rejected' },
            ]}
            style={{ width: 200 }}
          />
        ) : null}
      </div>

      {tab === 'applications' ? (
        <DataTable<Application>
          data={filteredApps}
          rowKey={(a) => a.id}
          isLoading={appsQuery.isLoading}
          error={appsQuery.error ? sanitizeErrorMessage(appsQuery.error) : null}
          emptyTitle="No admission applications"
          emptyDescription="Submit an admission application to begin the onboarding workflow."
          columns={[
            {
              key: 'app',
              header: 'Applicant',
              render: (a) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{a.applicant_name}</div>
                  <div className="field-hint">
                    {a.application_number} • {a.phone}
                  </div>
                </div>
              ),
            },
            {
              key: 'pref',
              header: 'Preference & Move-in',
              render: (a) => (
                <div>
                  <div>{a.preferred_room_type || 'Standard'}</div>
                  <div className="field-hint">Move-in: {formatDate(a.expected_move_in_date)}</div>
                </div>
              ),
            },
            {
              key: 'terms',
              header: 'Agreed Terms',
              render: (a) => (
                <span className="tabular-nums">
                  {formatCurrency(a.monthly_rent_agreed)} / mo
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Stage',
              render: (a) => (
                <Badge tone={statusToBadgeTone(a.status)}>{formatStatusLabel(a.status)}</Badge>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (a) => (
                <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                  {a.status === 'submitted' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await updateApplicationStatus(a.id, 'verification');
                        await invalidateAll();
                        pushToast({ title: 'Moved to verification', tone: 'info' });
                      }}
                    >
                      Verify
                    </Button>
                  ) : null}

                  {canApprove && ['submitted', 'verification', 'waitlisted'].includes(a.status) ? (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={<CheckCircle2 size={14} />}
                        onClick={() => {
                          setApproveTarget(a);
                          setSelectedBedId(availableBeds[0]?.id ?? '');
                          setMoveInDate(a.expected_move_in_date);
                        }}
                      >
                        Approve &amp; Book
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Clock size={14} />}
                        onClick={async () => {
                          await updateApplicationStatus(a.id, 'waitlisted');
                          await invalidateAll();
                        }}
                      >
                        Waitlist
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<XCircle size={14} />}
                        onClick={async () => {
                          await updateApplicationStatus(a.id, 'rejected', 'Not approved by admin');
                          await invalidateAll();
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}

                  {a.status === 'booking_confirmed' && a.preferred_bed_id ? (
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<UserCheck size={14} />}
                      onClick={() => handleCheckInFromApplication(a)}
                    >
                      Complete Check-in
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      ) : (
        <DataTable<Booking>
          data={bookingsQuery.data ?? []}
          rowKey={(b) => b.id}
          isLoading={bookingsQuery.isLoading}
          emptyTitle="No bed bookings"
          emptyDescription="Approved admissions automatically create confirmed bed bookings."
          columns={[
            {
              key: 'bed',
              header: 'Booked Bed',
              render: (b) => b.bed?.bed_code ?? b.bed_id,
            },
            {
              key: 'resident',
              header: 'Resident',
              render: (b) => b.resident?.full_name ?? 'Pending Check-in',
            },
            {
              key: 'checkin',
              header: 'Scheduled Check-in',
              render: (b) => formatDate(b.check_in_scheduled_date),
            },
            {
              key: 'amount',
              header: 'Booking Deposit',
              render: (b) => <span className="tabular-nums">{formatCurrency(b.booking_amount)}</span>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (b) => (
                <Badge tone={statusToBadgeTone(b.status)}>{formatStatusLabel(b.status)}</Badge>
              ),
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (b) =>
                b.status === 'confirmed' || b.status === 'pending' ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await cancelBooking(b.id);
                      await invalidateAll();
                      pushToast({ title: 'Booking cancelled', tone: 'info' });
                    }}
                  >
                    Cancel Booking
                  </Button>
                ) : null,
            },
          ]}
        />
      )}

      {/* New Application Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New Admission Application"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="app-form" loading={form.formState.isSubmitting}>
              Submit Application
            </Button>
          </>
        }
      >
        <form id="app-form" onSubmit={handleCreateApplication} className="stack-md">
          <Input
            label="Applicant Full Name"
            error={form.formState.errors.applicant_name?.message}
            {...form.register('applicant_name')}
          />
          <div className="grid-2">
            <Input
              label="Email"
              type="email"
              error={form.formState.errors.email?.message}
              {...form.register('email')}
            />
            <Input
              label="Phone"
              error={form.formState.errors.phone?.message}
              {...form.register('phone')}
            />
          </div>
          <div className="grid-2">
            <Input label="College or Workplace" {...form.register('organization_or_college')} />
            <Input label="Preferred Room Type" {...form.register('preferred_room_type')} />
          </div>
          <div className="grid-2">
            <Input label="Guardian Name" {...form.register('guardian_name')} />
            <Input label="Guardian Contact" {...form.register('guardian_contact')} />
          </div>
          <div className="grid-3">
            <Input
              label="Expected Move-In"
              type="date"
              error={form.formState.errors.expected_move_in_date?.message}
              {...form.register('expected_move_in_date')}
            />
            <Input label="Agreed Monthly Rent" type="number" {...form.register('monthly_rent_agreed')} />
            <Input label="Security Deposit" type="number" {...form.register('security_deposit_agreed')} />
          </div>
        </form>
      </Modal>

      {/* Approve & Book Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={`Approve & Confirm Bed — ${approveTarget?.applicant_name ?? ''}`}
        description="Atomically verifies availability and prevents double-booking on the selected bed."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveTarget(null)}>
              Cancel
            </Button>
            <Button disabled={!selectedBedId} onClick={handleApproveAndBook}>
              Confirm Booking
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Select
            label="Assign Available Bed"
            value={selectedBedId}
            onChange={(e) => setSelectedBedId(e.target.value)}
            options={
              availableBeds.length > 0
                ? availableBeds.map((b) => ({ value: b.id, label: b.label }))
                : [{ value: '', label: 'No available beds right now' }]
            }
          />
          <Input
            label="Scheduled Check-in Date"
            type="date"
            value={moveInDate}
            onChange={(e) => setMoveInDate(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
