import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRightLeft,
  BedDouble,
  FileText,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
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
  checkoutResident,
  getPrivateSignedUrl,
  listResidentDocuments,
  listResidentHistory,
  listResidents,
  saveResident,
  transferResidentBed,
  uploadResidentAvatar,
  uploadResidentDocument,
  verifyResident,
} from '@/services/residentService';
import { formatCurrency, formatDate, sanitizeErrorMessage, toISODate } from '@/utils/format';
import type { Resident } from '@/types/domain';

const residentSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name required'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().min(6, 'Phone required'),
  date_of_birth: z.string().optional(),
  address: z.string().optional(),
  guardian_name: z.string().optional(),
  guardian_contact: z.string().optional(),
  emergency_contact: z.string().optional(),
  identity_doc_type: z.string().optional(),
  identity_doc_number_masked: z.string().optional(),
  organization_or_college: z.string().optional(),
  joining_date: z.string().optional(),
  monthly_rent: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0),
  agreement_start: z.string().optional(),
  agreement_end: z.string().optional(),
  agreement_notes: z.string().optional(),
});

export default function ResidentsPage() {
  const { activeHostelId, user, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const [detailResident, setDetailResident] = useState<Resident | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'stay' | 'documents' | 'history'>('overview');

  const [selectedBedId, setSelectedBedId] = useState('');
  const [allocDate, setAllocDate] = useState(toISODate());
  const [expectedCheckout, setExpectedCheckout] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [docType, setDocType] = useState('Government ID');
  const [docFile, setDocFile] = useState<File | null>(null);

  const canManageResidents = can('residents:manage');
  const canAllocate = can('allocations:manage');

  const residentsQuery = useQuery({
    queryKey: ['residents', activeHostelId],
    queryFn: () => listResidents(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const roomsQuery = useQuery({
    queryKey: ['rooms', activeHostelId],
    queryFn: () => listRoomsWithOccupancy(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const docsQuery = useQuery({
    queryKey: ['resident-docs', detailResident?.id],
    queryFn: () => listResidentDocuments(detailResident!.id),
    enabled: Boolean(detailResident && detailTab === 'documents'),
  });

  const historyQuery = useQuery({
    queryKey: ['resident-history', detailResident?.id],
    queryFn: () => listResidentHistory(detailResident!.id),
    enabled: Boolean(detailResident && detailTab === 'history'),
  });

  const availableBeds = useMemo(() => {
    const beds: { id: string; label: string; rent: number }[] = [];
    for (const room of roomsQuery.data ?? []) {
      if (room.operational_status !== 'operational') continue;
      for (const bed of room.beds ?? []) {
        if (bed.derived_status === 'available') {
          beds.push({
            id: bed.id,
            label: `Room ${room.room_number} • ${bed.bed_code} (${formatCurrency(
              bed.monthly_rent_override ?? room.monthly_rent
            )})`,
            rent: bed.monthly_rent_override ?? room.monthly_rent,
          });
        }
      }
    }
    return beds;
  }, [roomsQuery.data]);

  const form = useForm({
    resolver: zodResolver(residentSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      date_of_birth: '',
      address: '',
      guardian_name: '',
      guardian_contact: '',
      emergency_contact: '',
      identity_doc_type: 'National ID',
      identity_doc_number_masked: '',
      organization_or_college: '',
      joining_date: toISODate(),
      monthly_rent: 8500,
      security_deposit: 10000,
      agreement_start: toISODate(),
      agreement_end: '',
      agreement_notes: '',
    },
  });

  const invalidateResidentQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['residents', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['rooms', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['resident-history', detailResident?.id] }),
      queryClient.invalidateQueries({ queryKey: ['resident-docs', detailResident?.id] }),
    ]);
  };

  const openResidentModal = (resident?: Resident) => {
    setEditingResident(resident ?? null);
    setAvatarFile(null);
    form.reset({
      full_name: resident?.full_name ?? '',
      email: resident?.email ?? '',
      phone: resident?.phone ?? '',
      date_of_birth: resident?.date_of_birth ?? '',
      address: resident?.address ?? '',
      guardian_name: resident?.guardian_name ?? '',
      guardian_contact: resident?.guardian_contact ?? '',
      emergency_contact: resident?.emergency_contact ?? '',
      identity_doc_type: resident?.identity_doc_type ?? 'National ID',
      identity_doc_number_masked: resident?.identity_doc_number_masked ?? '',
      organization_or_college: resident?.organization_or_college ?? '',
      joining_date: resident?.joining_date ?? toISODate(),
      monthly_rent: resident?.monthly_rent ?? 8500,
      security_deposit: resident?.security_deposit ?? 10000,
      agreement_start: resident?.agreement_start ?? toISODate(),
      agreement_end: resident?.agreement_end ?? '',
      agreement_notes: resident?.agreement_notes ?? '',
    });
    setFormModalOpen(true);
  };

  const handleSaveResident = form.handleSubmit(async (values) => {
    if (!activeHostelId) return;
    try {
      const saved = await saveResident({
        id: editingResident?.id,
        hostel_id: activeHostelId,
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        date_of_birth: values.date_of_birth || null,
        address: values.address || null,
        guardian_name: values.guardian_name || null,
        guardian_contact: values.guardian_contact || null,
        emergency_contact: values.emergency_contact || null,
        identity_doc_type: values.identity_doc_type || null,
        identity_doc_number_masked: values.identity_doc_number_masked || null,
        organization_or_college: values.organization_or_college || null,
        joining_date: values.joining_date || null,
        monthly_rent: values.monthly_rent,
        security_deposit: values.security_deposit,
        agreement_start: values.agreement_start || null,
        agreement_end: values.agreement_end || null,
        agreement_notes: values.agreement_notes || null,
      });
      if (avatarFile) {
        await uploadResidentAvatar(activeHostelId, saved.id, avatarFile);
      }
      await invalidateResidentQueries();
      setFormModalOpen(false);
      pushToast({ title: editingResident ? 'Resident updated' : 'Resident created', tone: 'success' });
    } catch (err) {
      pushToast({ title: 'Save failed', description: sanitizeErrorMessage(err), tone: 'error' });
    }
  });

  const syncedDetail = useMemo(
    () => (residentsQuery.data ?? []).find((r) => r.id === detailResident?.id) ?? null,
    [residentsQuery.data, detailResident]
  );

  const filteredResidents = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (residentsQuery.data ?? []).filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (term) {
        const hay = `${r.full_name} ${r.resident_code} ${r.email} ${r.phone} ${
          r.organization_or_college ?? ''
        }`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [residentsQuery.data, search, statusFilter]);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Residents"
        subtitle="Manage resident profiles, KYC verification, bed allocations, room transfers, and checkouts."
        actions={
          canManageResidents ? (
            <Button
              leftIcon={<Plus size={16} />}
              disabled={!activeHostelId}
              onClick={() => openResidentModal()}
            >
              Add Resident
            </Button>
          ) : null
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="search-input-wrap">
            <Search size={16} className="search-input-icon" />
            <Input
              aria-label="Search residents"
              placeholder="Search name, code, phone, college..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filter by resident status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'pending', label: 'Pending Verification' },
              { value: 'verified', label: 'Verified' },
              { value: 'active', label: 'Active Stay' },
              { value: 'checked_out', label: 'Checked Out' },
              { value: 'suspended', label: 'Suspended' },
            ]}
            style={{ width: 200 }}
          />
        </div>
      </div>

      <DataTable<Resident>
        data={filteredResidents}
        rowKey={(r) => r.id}
        isLoading={residentsQuery.isLoading}
        error={residentsQuery.error ? sanitizeErrorMessage(residentsQuery.error) : null}
        emptyTitle="No residents found"
        emptyDescription="Add a resident manually or approve an application from Admissions."
        columns={[
          {
            key: 'resident',
            header: 'Resident',
            render: (r) => (
              <div>
                <div style={{ fontWeight: 600 }}>{r.full_name}</div>
                <div className="field-hint">
                  {r.resident_code} • {r.phone}
                </div>
              </div>
            ),
          },
          {
            key: 'org',
            header: 'College / Workplace',
            render: (r) => r.organization_or_college || '—',
          },
          {
            key: 'room',
            header: 'Room & Bed',
            render: (r) =>
              r.active_allocation ? (
                <span>
                  Room {r.active_allocation.room?.room_number ?? '—'} •{' '}
                  <strong>{r.active_allocation.bed?.bed_code ?? '—'}</strong>
                </span>
              ) : (
                <span className="field-hint">Unassigned</span>
              ),
          },
          {
            key: 'rent',
            header: 'Monthly Rent',
            render: (r) => <span className="tabular-nums">{formatCurrency(r.monthly_rent)}</span>,
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <Badge tone={statusToBadgeTone(r.status)}>{formatStatusLabel(r.status)}</Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (r) => (
              <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDetailResident(r);
                    setDetailTab('overview');
                    setSelectedBedId(availableBeds[0]?.id ?? '');
                  }}
                >
                  Manage
                </Button>
                {canManageResidents ? (
                  <Button size="sm" variant="ghost" onClick={() => openResidentModal(r)}>
                    Edit
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      {/* Create/Edit Resident Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingResident ? `Edit ${editingResident.full_name}` : 'Create Resident Profile'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="resident-form" loading={form.formState.isSubmitting}>
              Save Resident
            </Button>
          </>
        }
      >
        <form id="resident-form" onSubmit={handleSaveResident} className="stack-md">
          <div className="grid-2">
            <Input label="Full Name" error={form.formState.errors.full_name?.message} {...form.register('full_name')} />
            <Input label="Email" type="email" error={form.formState.errors.email?.message} {...form.register('email')} />
          </div>
          <div className="grid-3">
            <Input label="Phone" error={form.formState.errors.phone?.message} {...form.register('phone')} />
            <Input label="Date of Birth" type="date" {...form.register('date_of_birth')} />
            <Input label="Joining Date" type="date" {...form.register('joining_date')} />
          </div>
          <Input label="Permanent Address" {...form.register('address')} />
          <div className="grid-3">
            <Input label="Guardian Name" {...form.register('guardian_name')} />
            <Input label="Guardian Contact" {...form.register('guardian_contact')} />
            <Input label="Emergency Contact" {...form.register('emergency_contact')} />
          </div>
          <div className="grid-3">
            <Input label="College / Workplace" {...form.register('organization_or_college')} />
            <Input label="ID Document Type" {...form.register('identity_doc_type')} />
            <Input label="Masked ID Ref (e.g. ****1234)" {...form.register('identity_doc_number_masked')} />
          </div>
          <div className="grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--space-3)' }}>
            <Input label="Monthly Rent" type="number" {...form.register('monthly_rent')} />
            <Input label="Security Deposit" type="number" {...form.register('security_deposit')} />
            <Input label="Agreement Start" type="date" {...form.register('agreement_start')} />
            <Input label="Agreement End" type="date" {...form.register('agreement_end')} />
          </div>
          <Input label="Agreement Notes" {...form.register('agreement_notes')} />
          <div className="field">
            <label className="field-label" htmlFor="resident-avatar">
              Profile Image (auto-converted to WebP)
            </label>
            <input
              id="resident-avatar"
              type="file"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
            />
          </div>
        </form>
      </Modal>

      {/* Resident Detail & Lifecycle Modal */}
      <Modal
        open={Boolean(syncedDetail)}
        onClose={() => setDetailResident(null)}
        title={syncedDetail ? `${syncedDetail.full_name} (${syncedDetail.resident_code})` : 'Resident'}
        size="lg"
      >
        {syncedDetail ? (
          <div className="stack-md">
            <div className="tabs-bar">
              {(['overview', 'stay', 'documents', 'history'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`tab-btn ${detailTab === t ? 'is-active' : ''}`}
                  onClick={() => setDetailTab(t)}
                >
                  {formatStatusLabel(t)}
                </button>
              ))}
            </div>

            {detailTab === 'overview' ? (
              <div className="stack-md">
                <div className="grid-2">
                  <Card compact title="Contact & Guardian">
                    <div className="stack-sm">
                      <div><strong>Email:</strong> {syncedDetail.email}</div>
                      <div><strong>Phone:</strong> {syncedDetail.phone}</div>
                      <div><strong>Guardian:</strong> {syncedDetail.guardian_name || '—'} ({syncedDetail.guardian_contact || '—'})</div>
                      <div><strong>Emergency:</strong> {syncedDetail.emergency_contact || '—'}</div>
                      <div><strong>Address:</strong> {syncedDetail.address || '—'}</div>
                    </div>
                  </Card>
                  <Card compact title="Agreement & Verification">
                    <div className="stack-sm">
                      <div className="row-between">
                        <span>Status</span>
                        <Badge tone={statusToBadgeTone(syncedDetail.status)}>
                          {formatStatusLabel(syncedDetail.status)}
                        </Badge>
                      </div>
                      <div><strong>Rent:</strong> {formatCurrency(syncedDetail.monthly_rent)}</div>
                      <div><strong>Deposit:</strong> {formatCurrency(syncedDetail.security_deposit)}</div>
                      <div><strong>Agreement:</strong> {formatDate(syncedDetail.agreement_start)} → {formatDate(syncedDetail.agreement_end)}</div>
                      <div><strong>ID Ref:</strong> {syncedDetail.identity_doc_type || '—'} ({syncedDetail.identity_doc_number_masked || '—'})</div>
                    </div>
                  </Card>
                </div>

                {canManageResidents && syncedDetail.status === 'pending' && user ? (
                  <div>
                    <Button
                      leftIcon={<ShieldCheck size={16} />}
                      onClick={async () => {
                        try {
                          await verifyResident(syncedDetail.id, user.id);
                          await invalidateResidentQueries();
                          pushToast({ title: 'Resident verified', tone: 'success' });
                        } catch (err) {
                          pushToast({ title: 'Verification failed', description: sanitizeErrorMessage(err), tone: 'error' });
                        }
                      }}
                    >
                      Mark Resident Verified
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {detailTab === 'stay' ? (
              <div className="stack-md">
                {syncedDetail.active_allocation ? (
                  <Card compact title="Current Active Allocation">
                    <div className="stack-md">
                      <div>
                        Room <strong>{syncedDetail.active_allocation.room?.room_number}</strong> • Bed{' '}
                        <strong>{syncedDetail.active_allocation.bed?.bed_code}</strong> (since{' '}
                        {formatDate(syncedDetail.active_allocation.start_date)})
                      </div>

                      {canAllocate ? (
                        <>
                          <div className="grid-2">
                            <Select
                              label="Transfer to New Bed"
                              value={selectedBedId}
                              onChange={(e) => setSelectedBedId(e.target.value)}
                              options={
                                availableBeds.length > 0
                                  ? availableBeds.map((b) => ({ value: b.id, label: b.label }))
                                  : [{ value: '', label: 'No available beds' }]
                              }
                            />
                            <Input
                              label="Transfer Reason"
                              placeholder="Resident request / upgrade"
                              value={transferReason}
                              onChange={(e) => setTransferReason(e.target.value)}
                            />
                          </div>
                          <div className="row-between">
                            <Button
                              variant="secondary"
                              leftIcon={<ArrowRightLeft size={15} />}
                              disabled={!selectedBedId}
                              onClick={async () => {
                                try {
                                  await transferResidentBed({
                                    residentId: syncedDetail.id,
                                    newBedId: selectedBedId,
                                    transferDate: toISODate(),
                                    reason: transferReason,
                                  });
                                  await invalidateResidentQueries();
                                  pushToast({ title: 'Room transfer completed', tone: 'success' });
                                } catch (err) {
                                  pushToast({ title: 'Transfer failed', description: sanitizeErrorMessage(err), tone: 'error' });
                                }
                              }}
                            >
                              Transfer Bed
                            </Button>

                            <Button
                              variant="danger"
                              leftIcon={<LogOut size={15} />}
                              onClick={async () => {
                                try {
                                  await checkoutResident({
                                    residentId: syncedDetail.id,
                                    checkoutDate: toISODate(),
                                  });
                                  await invalidateResidentQueries();
                                  pushToast({ title: 'Resident checked out', tone: 'success' });
                                } catch (err) {
                                  pushToast({ title: 'Check-out failed', description: sanitizeErrorMessage(err), tone: 'error' });
                                }
                              }}
                            >
                              Check Out Resident
                            </Button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </Card>
                ) : (
                  <Card compact title="Check-In & Bed Allocation">
                    <div className="stack-md">
                      <Select
                        label="Available Bed"
                        value={selectedBedId}
                        onChange={(e) => setSelectedBedId(e.target.value)}
                        options={
                          availableBeds.length > 0
                            ? availableBeds.map((b) => ({ value: b.id, label: b.label }))
                            : [{ value: '', label: 'No available beds' }]
                        }
                      />
                      <div className="grid-2">
                        <Input
                          label="Check-in Date"
                          type="date"
                          value={allocDate}
                          onChange={(e) => setAllocDate(e.target.value)}
                        />
                        <Input
                          label="Expected Checkout Date (optional)"
                          type="date"
                          value={expectedCheckout}
                          onChange={(e) => setExpectedCheckout(e.target.value)}
                        />
                      </div>
                      {canAllocate ? (
                        <div>
                          <Button
                            leftIcon={<BedDouble size={16} />}
                            disabled={!selectedBedId}
                            onClick={async () => {
                              if (!activeHostelId) return;
                              try {
                                await allocateBed({
                                  hostelId: activeHostelId,
                                  residentId: syncedDetail.id,
                                  bedId: selectedBedId,
                                  startDate: allocDate,
                                  expectedCheckoutDate: expectedCheckout || null,
                                });
                                await invalidateResidentQueries();
                                pushToast({ title: 'Bed allocated & resident checked in', tone: 'success' });
                              } catch (err) {
                                pushToast({ title: 'Allocation failed', description: sanitizeErrorMessage(err), tone: 'error' });
                              }
                            }}
                          >
                            Allocate Bed &amp; Check In
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                )}
              </div>
            ) : null}

            {detailTab === 'documents' ? (
              <div className="stack-md">
                {canManageResidents ? (
                  <Card compact title="Upload Identity / Agreement Document">
                    <div className="row-wrap">
                      <Select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        options={[
                          { value: 'Government ID', label: 'Government ID' },
                          { value: 'College / Work ID', label: 'College / Work ID' },
                          { value: 'Signed Agreement', label: 'Signed Agreement' },
                          { value: 'Guardian Consent', label: 'Guardian Consent' },
                        ]}
                        style={{ width: 190 }}
                      />
                      <input
                        type="file"
                        accept="image/webp,image/png,image/jpeg,application/pdf"
                        onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                      />
                      <Button
                        leftIcon={<Upload size={15} />}
                        disabled={!docFile}
                        onClick={async () => {
                          if (!docFile || !activeHostelId || !user) return;
                          try {
                            await uploadResidentDocument({
                              hostel_id: activeHostelId,
                              resident_id: syncedDetail.id,
                              document_type: docType,
                              file: docFile,
                              uploaded_by: user.id,
                            });
                            setDocFile(null);
                            await invalidateResidentQueries();
                            pushToast({ title: 'Document uploaded to private vault', tone: 'success' });
                          } catch (err) {
                            pushToast({ title: 'Upload failed', description: sanitizeErrorMessage(err), tone: 'error' });
                          }
                        }}
                      >
                        Upload
                      </Button>
                    </div>
                  </Card>
                ) : null}

                <DataTable
                  data={docsQuery.data ?? []}
                  rowKey={(d) => d.id}
                  isLoading={docsQuery.isLoading}
                  emptyTitle="No documents uploaded"
                  columns={[
                    { key: 'type', header: 'Type', render: (d) => d.document_type },
                    { key: 'name', header: 'File', render: (d) => d.file_name },
                    { key: 'date', header: 'Uploaded', render: (d) => formatDate(d.created_at) },
                    {
                      key: 'view',
                      header: '',
                      align: 'right',
                      render: (d) => (
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<FileText size={14} />}
                          onClick={async () => {
                            try {
                              const url = await getPrivateSignedUrl('resident-documents', d.storage_path);
                              window.open(url, '_blank', 'noopener,noreferrer');
                            } catch (err) {
                              pushToast({ title: 'Cannot open document', description: sanitizeErrorMessage(err), tone: 'error' });
                            }
                          }}
                        >
                          Signed View
                        </Button>
                      ),
                    },
                  ]}
                />
              </div>
            ) : null}

            {detailTab === 'history' ? (
              <DataTable
                data={historyQuery.data?.allocations ?? []}
                rowKey={(a) => a.id}
                isLoading={historyQuery.isLoading}
                emptyTitle="No allocation history"
                columns={[
                  {
                    key: 'room',
                    header: 'Room & Bed',
                    render: (a) => `Room ${a.room?.room_number ?? '—'} • ${a.bed?.bed_code ?? '—'}`,
                  },
                  { key: 'start', header: 'From', render: (a) => formatDate(a.start_date) },
                  { key: 'end', header: 'To', render: (a) => formatDate(a.end_date) },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (a) => <Badge tone={statusToBadgeTone(a.status)}>{formatStatusLabel(a.status)}</Badge>,
                  },
                ]}
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
