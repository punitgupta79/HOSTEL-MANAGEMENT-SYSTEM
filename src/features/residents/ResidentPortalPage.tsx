import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  KpiCard,
  Modal,
  Select,
  SkeletonBlock,
  Textarea,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  createComplaint,
  getResidentPortalBundle,
  updateResidentSelfDetails,
} from '@/services/operationsService';
import { formatCurrency, formatDate, formatDateTime, sanitizeErrorMessage } from '@/utils/format';
import type { ComplaintCategory, ComplaintPriority, Payment } from '@/types/domain';

interface ResidentPortalPageProps {
  tab: 'overview' | 'finance' | 'complaints' | 'announcements';
}

export default function ResidentPortalPage({ tab }: ResidentPortalPageProps) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');

  const [complaintOpen, setComplaintOpen] = useState(false);
  const [cmpCategory, setCmpCategory] = useState<ComplaintCategory>('electricity');
  const [cmpPriority, setCmpPriority] = useState<ComplaintPriority>('medium');
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');

  const [requestOpen, setRequestOpen] = useState<'room_change' | 'checkout' | null>(null);
  const [requestReason, setRequestReason] = useState('');
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  const portalQuery = useQuery({
    queryKey: ['resident-portal', user?.id],
    queryFn: () => getResidentPortalBundle(user!.id),
    enabled: Boolean(user),
  });

  const bundle = portalQuery.data;
  const resident = bundle?.resident ?? null;

  useEffect(() => {
    if (resident) {
      setPhone(resident.phone);
      setAddress(resident.address ?? '');
      setEmergencyContact(resident.emergency_contact ?? '');
    }
  }, [resident]);

  const totalPendingDues = useMemo(
    () => (bundle?.invoices ?? []).reduce((sum, inv) => sum + Number(inv.balance_due), 0),
    [bundle?.invoices]
  );

  if (portalQuery.isLoading) {
    return (
      <div className="stack-lg">
        <PageHeader title="Resident Portal" subtitle="Loading your stay, dues, and receipts..." />
        <Card>
          <div className="stack-md">
            <SkeletonBlock height={24} width="40%" />
            <SkeletonBlock height={120} />
          </div>
        </Card>
      </div>
    );
  }

  if (!resident) {
    return (
      <div className="stack-lg">
        <PageHeader title="Resident Portal" />
        <EmptyState
          title="Resident profile not linked"
          description="Your user account is not linked to an active resident profile yet. Contact hostel reception."
        />
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <PageHeader
        title="Resident Portal"
        subtitle={resident ? `Welcome back, ${resident.full_name} (${resident.resident_code})` : undefined}
        actions={
          resident ? (
            <>
              <Button variant="secondary" onClick={() => setRequestOpen('room_change')}>
                Request Room Change
              </Button>
              <Button variant="secondary" onClick={() => setRequestOpen('checkout')}>
                Request Checkout
              </Button>
              <Button leftIcon={<Plus size={16} />} onClick={() => setComplaintOpen(true)}>
                New Complaint
              </Button>
            </>
          ) : null
        }
      />

      {tab === 'overview' && resident ? (
        <div className="stack-lg">
          <div className="kpi-grid">
            <KpiCard
              label="Allocated Room & Bed"
              value={
                bundle?.allocation
                  ? `Room ${bundle.allocation.room?.room_number ?? '—'} • ${bundle.allocation.bed?.bed_code ?? '—'}`
                  : 'Unassigned'
              }
              meta={bundle?.allocation ? `Since ${formatDate(bundle.allocation.start_date)}` : undefined}
            />
            <KpiCard label="Monthly Rent" value={formatCurrency(resident.monthly_rent)} />
            <KpiCard label="Pending Dues" value={formatCurrency(totalPendingDues)} />
            <KpiCard
              label="Open Complaints"
              value={(bundle?.complaints ?? []).filter((c) => !['resolved', 'closed'].includes(c.status)).length}
            />
          </div>

          <div className="grid-2">
            <Card title="My Stay & Agreement">
              <div className="stack-sm">
                <div><strong>Status:</strong> <Badge tone={statusToBadgeTone(resident.status)}>{formatStatusLabel(resident.status)}</Badge></div>
                <div><strong>Joining Date:</strong> {formatDate(resident.joining_date)}</div>
                <div><strong>Security Deposit:</strong> {formatCurrency(resident.security_deposit)}</div>
                <div><strong>College / Workplace:</strong> {resident.organization_or_college || '—'}</div>
                <div><strong>Guardian:</strong> {resident.guardian_name || '—'} ({resident.guardian_contact || '—'})</div>
              </div>
            </Card>

            <Card title="Update Contact Details">
              <div className="stack-md">
                <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <Input label="Emergency Contact" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} />
                <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
                <div>
                  <Button
                    onClick={async () => {
                      try {
                        await updateResidentSelfDetails(resident.id, {
                          phone,
                          address,
                          emergency_contact: emergencyContact,
                        });
                        await queryClient.invalidateQueries({ queryKey: ['resident-portal', user?.id] });
                        pushToast({ title: 'Contact details updated', tone: 'success' });
                      } catch (err) {
                        pushToast({ title: 'Update failed', description: sanitizeErrorMessage(err), tone: 'error' });
                      }
                    }}
                  >
                    Save Details
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'finance' ? (
        <div className="stack-lg">
          <Card title="My Invoices">
            <DataTable
              data={bundle?.invoices ?? []}
              rowKey={(i) => i.id}
              isLoading={portalQuery.isLoading}
              emptyTitle="No invoices issued"
              columns={[
                { key: 'num', header: 'Invoice #', render: (i) => <strong>{i.invoice_number}</strong> },
                { key: 'due', header: 'Due Date', render: (i) => formatDate(i.due_date) },
                { key: 'total', header: 'Total', render: (i) => formatCurrency(i.total_amount) },
                { key: 'balance', header: 'Balance Due', render: (i) => <strong>{formatCurrency(i.balance_due)}</strong> },
                { key: 'status', header: 'Status', render: (i) => <Badge tone={statusToBadgeTone(i.status)}>{formatStatusLabel(i.status)}</Badge> },
              ]}
            />
          </Card>

          <Card title="Payment History & Receipts">
            <DataTable
              data={bundle?.payments ?? []}
              rowKey={(p) => p.id}
              isLoading={portalQuery.isLoading}
              emptyTitle="No payments recorded"
              columns={[
                { key: 'num', header: 'Receipt #', render: (p) => <strong>{p.payment_number}</strong> },
                { key: 'inv', header: 'Invoice', render: (p) => p.invoice?.invoice_number ?? 'Advance' },
                { key: 'method', header: 'Method', render: (p) => formatStatusLabel(p.payment_method) },
                { key: 'date', header: 'Paid At', render: (p) => formatDateTime(p.paid_at) },
                { key: 'amt', header: 'Amount', render: (p) => formatCurrency(p.amount) },
                {
                  key: 'receipt',
                  header: '',
                  align: 'right',
                  render: (p) => (
                    <Button size="sm" variant="secondary" leftIcon={<Receipt size={14} />} onClick={() => setReceiptPayment(p)}>
                      Receipt
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </div>
      ) : null}

      {tab === 'complaints' ? (
        <DataTable
          data={bundle?.complaints ?? []}
          rowKey={(c) => c.id}
          isLoading={portalQuery.isLoading}
          emptyTitle="No complaints submitted"
          columns={[
            { key: 'ticket', header: 'Ticket', render: (c) => <strong>{c.ticket_number}</strong> },
            { key: 'title', header: 'Subject', render: (c) => c.title },
            { key: 'cat', header: 'Category', render: (c) => formatStatusLabel(c.category) },
            { key: 'status', header: 'Status', render: (c) => <Badge tone={statusToBadgeTone(c.status)}>{formatStatusLabel(c.status)}</Badge> },
            { key: 'res', header: 'Resolution Notes', render: (c) => c.resolution_notes || '—' },
          ]}
        />
      ) : null}

      {tab === 'announcements' ? (
        <div className="stack-md">
          {(bundle?.announcements ?? []).length === 0 ? (
            <EmptyState title="No active notices" />
          ) : (
            (bundle?.announcements ?? []).map((a) => (
              <Card key={a.id}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <strong>{a.title}</strong>
                  <Badge tone={statusToBadgeTone(a.priority)}>{formatStatusLabel(a.priority)}</Badge>
                </div>
                <p style={{ color: 'var(--text-secondary)' }}>{a.body}</p>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {/* Resident Complaint Modal */}
      <Modal
        open={complaintOpen}
        onClose={() => setComplaintOpen(false)}
        title="Submit Complaint"
        footer={
          <>
            <Button variant="secondary" onClick={() => setComplaintOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!cmpTitle.trim() || !resident}
              onClick={async () => {
                if (!resident) return;
                try {
                  await createComplaint({
                    hostel_id: resident.hostel_id,
                    resident_id: resident.id,
                    room_id: bundle?.allocation?.room_id ?? null,
                    category: cmpCategory,
                    priority: cmpPriority,
                    title: cmpTitle,
                    description: cmpDesc,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['resident-portal', user?.id] });
                  setComplaintOpen(false);
                  setCmpTitle('');
                  setCmpDesc('');
                  pushToast({ title: 'Complaint submitted', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Submission failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Submit
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Select
              label="Category"
              value={cmpCategory}
              onChange={(e) => setCmpCategory(e.target.value as ComplaintCategory)}
              options={[
                { value: 'electricity', label: 'Electricity' },
                { value: 'plumbing', label: 'Plumbing' },
                { value: 'cleaning', label: 'Cleaning' },
                { value: 'internet', label: 'Internet' },
                { value: 'furniture', label: 'Furniture' },
                { value: 'security', label: 'Security' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Select
              label="Priority"
              value={cmpPriority}
              onChange={(e) => setCmpPriority(e.target.value as ComplaintPriority)}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
            />
          </div>
          <Input label="Summary" value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} />
          <Textarea label="Description" value={cmpDesc} onChange={(e) => setCmpDesc(e.target.value)} />
        </div>
      </Modal>

      {/* Room Change / Checkout Request Modal */}
      <Modal
        open={Boolean(requestOpen)}
        onClose={() => setRequestOpen(null)}
        title={requestOpen === 'room_change' ? 'Request Room Change' : 'Request Checkout'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRequestOpen(null)}>
              Cancel
            </Button>
            <Button
              disabled={!requestReason.trim() || !resident}
              onClick={async () => {
                if (!resident || !requestOpen) return;
                try {
                  await createComplaint({
                    hostel_id: resident.hostel_id,
                    resident_id: resident.id,
                    room_id: bundle?.allocation?.room_id ?? null,
                    category: 'other',
                    priority: 'medium',
                    title:
                      requestOpen === 'room_change'
                        ? 'Resident Room Change Request'
                        : 'Resident Checkout Notice',
                    description: requestReason,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['resident-portal', user?.id] });
                  setRequestOpen(null);
                  setRequestReason('');
                  pushToast({ title: 'Request sent to hostel administration', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Request failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Send Request
            </Button>
          </>
        }
      >
        <Textarea
          label={requestOpen === 'room_change' ? 'Preferred Room / Reason' : 'Planned Checkout Date & Notes'}
          value={requestReason}
          onChange={(e) => setRequestReason(e.target.value)}
        />
      </Modal>

      {/* Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        title={`Payment Receipt — ${receiptPayment?.payment_number ?? ''}`}
      >
        {receiptPayment ? (
          <div className="card-inner-box stack-sm">
            <div className="row-between"><span>Receipt</span><strong>{receiptPayment.payment_number}</strong></div>
            <div className="row-between"><span>Method</span><span>{formatStatusLabel(receiptPayment.payment_method)}</span></div>
            <div className="row-between"><span>Date</span><span>{formatDateTime(receiptPayment.paid_at)}</span></div>
            <div className="row-between"><span>Amount</span><strong>{formatCurrency(receiptPayment.amount)}</strong></div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
