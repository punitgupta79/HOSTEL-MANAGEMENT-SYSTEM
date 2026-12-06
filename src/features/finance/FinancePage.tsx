import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Plus,
  Receipt,
  RotateCcw,
  Wallet,
  CalendarClock,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  DataTable,
  Input,
  KpiCard,
  Modal,
  Select,
  formatStatusLabel,
  statusToBadgeTone,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import {
  createExpense,
  generateInvoice,
  listExpenses,
  listFeeStructures,
  listInvoices,
  listPayments,
  listRefunds,
  processRefund,
  recordPayment,
  saveFeeStructure,
  type InvoiceLineInput,
} from '@/services/financeService';
import { listResidents } from '@/services/residentService';
import { formatCurrency, formatDate, formatDateTime, sanitizeErrorMessage, toISODate } from '@/utils/format';
import type { Expense, FeeStructure, Invoice, Payment, PaymentMethod, Refund } from '@/types/domain';

export default function FinancePage() {
  const { activeHostelId, user, can } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'invoices' | 'payments' | 'refunds' | 'expenses' | 'fees'>('invoices');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [paymentTargetInvoice, setPaymentTargetInvoice] = useState<Invoice | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [refundTargetPayment, setRefundTargetPayment] = useState<Payment | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [feeModalOpen, setFeeModalOpen] = useState(false);

  // Invoice form state
  const [invResidentId, setInvResidentId] = useState('');
  const [invPeriodStart, setInvPeriodStart] = useState(toISODate());
  const [invPeriodEnd, setInvPeriodEnd] = useState(toISODate());
  const [invDueDate, setInvDueDate] = useState(toISODate());
  const [invDiscount, setInvDiscount] = useState(0);
  const [invLateFee, setInvLateFee] = useState(0);
  const [invNotes, setInvNotes] = useState('');
  const [invLines, setInvLines] = useState<InvoiceLineInput[]>([
    { description: 'Monthly Hostel Rent', category: 'rent', quantity: 1, unit_price: 8500 },
  ]);

  // Payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('upi');
  const [payTxRef, setPayTxRef] = useState('');
  const [payGatewayRef, setPayGatewayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Refund form state
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('bank_transfer');
  const [refundRef, setRefundRef] = useState('');

  // Expense form state
  const [expCategory, setExpCategory] = useState('Utilities');
  const [expDesc, setExpDesc] = useState('');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(toISODate());

  // Fee structure form state
  const [feeName, setFeeName] = useState('');
  const [feeRoomType, setFeeRoomType] = useState('2-Sharing AC');
  const [feeRent, setFeeRent] = useState(8500);
  const [feeDeposit, setFeeDeposit] = useState(10000);
  const [feeAdmission, setFeeAdmission] = useState(1500);
  const [feeElec, setFeeElec] = useState(500);
  const [feeWater, setFeeWater] = useState(200);
  const [feeMess, setFeeMess] = useState(3500);

  const canManageFinance = can('finance:manage');

  const residentsQuery = useQuery({
    queryKey: ['residents', activeHostelId],
    queryFn: () => listResidents(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const invoicesQuery = useQuery({
    queryKey: ['invoices', activeHostelId],
    queryFn: () => listInvoices(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', activeHostelId],
    queryFn: () => listPayments(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const refundsQuery = useQuery({
    queryKey: ['refunds', activeHostelId],
    queryFn: () => listRefunds(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', activeHostelId],
    queryFn: () => listExpenses(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const feesQuery = useQuery({
    queryKey: ['fee-structures', activeHostelId],
    queryFn: () => listFeeStructures(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const invalidateFinance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['invoices', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['payments', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['refunds', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['expenses', activeHostelId] }),
      queryClient.invalidateQueries({ queryKey: ['fee-structures', activeHostelId] }),
    ]);
  };

  const summary = useMemo(() => {
    const invs = invoicesQuery.data ?? [];
    const pays = paymentsQuery.data ?? [];
    const refs = refundsQuery.data ?? [];
    const exps = expensesQuery.data ?? [];

    const totalCollected = pays.reduce((sum, p) => sum + Number(p.amount), 0);
    const totalRefunded = refs.reduce((sum, r) => sum + Number(r.amount), 0);
    const pendingDues = invs
      .filter((i) => i.status !== 'void')
      .reduce((sum, i) => sum + Number(i.balance_due), 0);
    const overdueCount = invs.filter((i) => i.status === 'overdue').length;
    const totalExpenses = exps.reduce((sum, e) => sum + Number(e.amount), 0);

    return { totalCollected, totalRefunded, pendingDues, overdueCount, totalExpenses };
  }, [invoicesQuery.data, paymentsQuery.data, refundsQuery.data, expensesQuery.data]);

  const filteredInvoices = useMemo(() => {
    return (invoicesQuery.data ?? []).filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (dateFrom && inv.due_date < dateFrom) return false;
      if (dateTo && inv.due_date > dateTo) return false;
      return true;
    });
  }, [invoicesQuery.data, statusFilter, dateFrom, dateTo]);

  const filteredPayments = useMemo(() => {
    return (paymentsQuery.data ?? []).filter((p) => {
      const d = p.paid_at.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [paymentsQuery.data, dateFrom, dateTo]);

  const handleGenerateBatchMonthlyRent = async () => {
    if (!activeHostelId) return;
    const activeResidents = (residentsQuery.data ?? []).filter((r) => r.status === 'active');
    if (activeResidents.length === 0) {
      pushToast({ title: 'No active residents to bill', tone: 'info' });
      return;
    }

    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    const due = new Date(now.getFullYear(), now.getMonth(), 7).toISOString().slice(0, 10);

    let generated = 0;
    for (const res of activeResidents) {
      const rent = res.active_allocation?.monthly_rent ?? res.monthly_rent;
      if (rent <= 0) continue;
      await generateInvoice({
        hostelId: activeHostelId,
        residentId: res.id,
        periodStart: start,
        periodEnd: end,
        dueDate: due,
        items: [{ description: 'Monthly Room Rent', category: 'rent', quantity: 1, unit_price: rent }],
      });
      generated += 1;
    }
    await invalidateFinance();
    pushToast({ title: `Generated ${generated} monthly rent invoices`, tone: 'success' });
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="Billing & Finance"
        subtitle="Invoices, partial payments, immutable transaction ledger, refunds, and hostel expenses."
        actions={
          canManageFinance ? (
            <>
              <Button
                variant="secondary"
                leftIcon={<CalendarClock size={16} />}
                disabled={!activeHostelId}
                onClick={handleGenerateBatchMonthlyRent}
              >
                Run Monthly Rent
              </Button>
              <Button
                leftIcon={<Plus size={16} />}
                disabled={!activeHostelId}
                onClick={() => {
                  const firstRes = residentsQuery.data?.[0];
                  setInvResidentId(firstRes?.id ?? '');
                  setInvLines([
                    {
                      description: 'Monthly Rent',
                      category: 'rent',
                      quantity: 1,
                      unit_price: firstRes?.monthly_rent ?? 8500,
                    },
                  ]);
                  setInvoiceModalOpen(true);
                }}
              >
                New Invoice
              </Button>
            </>
          ) : null
        }
      />

      <div className="kpi-grid">
        <KpiCard label="Gross Collected" value={formatCurrency(summary.totalCollected)} icon={<Wallet size={16} />} />
        <KpiCard label="Outstanding Dues" value={formatCurrency(summary.pendingDues)} icon={<CreditCard size={16} />} />
        <KpiCard label="Overdue Invoices" value={summary.overdueCount} />
        <KpiCard label="Refunds Issued" value={formatCurrency(summary.totalRefunded)} />
        <KpiCard label="Operating Expenses" value={formatCurrency(summary.totalExpenses)} />
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="tabs-bar" role="tablist">
          {(
            [
              ['invoices', `Invoices (${invoicesQuery.data?.length ?? 0})`],
              ['payments', `Payments (${paymentsQuery.data?.length ?? 0})`],
              ['refunds', `Refunds (${refundsQuery.data?.length ?? 0})`],
              ['expenses', `Expenses (${expensesQuery.data?.length ?? 0})`],
              ['fees', 'Fee Structures'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tab-btn ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="row-wrap">
          <Input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            style={{ width: 145 }}
          />
          <Input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            style={{ width: 145 }}
          />
          {tab === 'invoices' ? (
            <Select
              aria-label="Invoice status filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'issued', label: 'Issued' },
                { value: 'partially_paid', label: 'Partially Paid' },
                { value: 'overdue', label: 'Overdue' },
                { value: 'paid', label: 'Paid' },
              ]}
              style={{ width: 160 }}
            />
          ) : null}
        </div>
      </div>

      {tab === 'invoices' ? (
        <DataTable<Invoice>
          data={filteredInvoices}
          rowKey={(i) => i.id}
          isLoading={invoicesQuery.isLoading}
          error={invoicesQuery.error ? sanitizeErrorMessage(invoicesQuery.error) : null}
          emptyTitle="No invoices recorded"
          columns={[
            {
              key: 'num',
              header: 'Invoice',
              render: (i) => (
                <div>
                  <div style={{ fontWeight: 700 }}>{i.invoice_number}</div>
                  <div className="field-hint">
                    {formatDate(i.billing_period_start)} – {formatDate(i.billing_period_end)}
                  </div>
                </div>
              ),
            },
            {
              key: 'res',
              header: 'Resident',
              render: (i) => i.resident?.full_name ?? '—',
            },
            { key: 'due', header: 'Due Date', render: (i) => formatDate(i.due_date) },
            {
              key: 'total',
              header: 'Total',
              align: 'right',
              render: (i) => <span className="tabular-nums">{formatCurrency(i.total_amount)}</span>,
            },
            {
              key: 'balance',
              header: 'Balance Due',
              align: 'right',
              render: (i) => <strong className="tabular-nums">{formatCurrency(i.balance_due)}</strong>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (i) => (
                <Badge tone={statusToBadgeTone(i.status)}>{formatStatusLabel(i.status)}</Badge>
              ),
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (i) =>
                canManageFinance && i.balance_due > 0 ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setPaymentTargetInvoice(i);
                      setPayAmount(String(i.balance_due));
                      setPayMethod('upi');
                      setPayTxRef('');
                      setPayGatewayRef('');
                      setPayNotes('');
                    }}
                  >
                    Record Payment
                  </Button>
                ) : null,
            },
          ]}
        />
      ) : null}

      {tab === 'payments' ? (
        <DataTable<Payment>
          data={filteredPayments}
          rowKey={(p) => p.id}
          isLoading={paymentsQuery.isLoading}
          emptyTitle="No payments recorded"
          columns={[
            {
              key: 'num',
              header: 'Payment #',
              render: (p) => (
                <div>
                  <div style={{ fontWeight: 700 }}>{p.payment_number}</div>
                  <div className="field-hint">{p.invoice?.invoice_number || 'Advance'}</div>
                </div>
              ),
            },
            { key: 'res', header: 'Resident', render: (p) => p.resident?.full_name ?? '—' },
            {
              key: 'method',
              header: 'Method',
              render: (p) => <Badge tone="info">{formatStatusLabel(p.payment_method)}</Badge>,
            },
            { key: 'date', header: 'Paid At', render: (p) => formatDateTime(p.paid_at) },
            {
              key: 'amt',
              header: 'Amount',
              align: 'right',
              render: (p) => <strong className="tabular-nums">{formatCurrency(p.amount)}</strong>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (p) => (
                <Badge tone={statusToBadgeTone(p.status)}>{formatStatusLabel(p.status)}</Badge>
              ),
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (p) => (
                <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                  <Button size="sm" variant="secondary" leftIcon={<Receipt size={14} />} onClick={() => setReceiptPayment(p)}>
                    Receipt
                  </Button>
                  {canManageFinance && p.status !== 'refunded' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<RotateCcw size={14} />}
                      onClick={() => {
                        setRefundTargetPayment(p);
                        setRefundAmount(String(p.amount));
                        setRefundReason('');
                        setRefundRef('');
                      }}
                    >
                      Refund
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      ) : null}

      {tab === 'refunds' ? (
        <DataTable<Refund>
          data={refundsQuery.data ?? []}
          rowKey={(r) => r.id}
          isLoading={refundsQuery.isLoading}
          emptyTitle="No refunds processed"
          columns={[
            { key: 'num', header: 'Refund #', render: (r) => <strong>{r.refund_number}</strong> },
            { key: 'reason', header: 'Reason', render: (r) => r.reason },
            { key: 'method', header: 'Method', render: (r) => formatStatusLabel(r.refund_method) },
            { key: 'date', header: 'Processed', render: (r) => formatDateTime(r.processed_at) },
            { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatCurrency(r.amount) },
          ]}
        />
      ) : null}

      {tab === 'expenses' ? (
        <div className="stack-md">
          {canManageFinance ? (
            <div>
              <Button leftIcon={<Plus size={15} />} onClick={() => setExpenseModalOpen(true)}>
                Record Expense
              </Button>
            </div>
          ) : null}
          <DataTable<Expense>
            data={expensesQuery.data ?? []}
            rowKey={(e) => e.id}
            isLoading={expensesQuery.isLoading}
            emptyTitle="No expenses recorded"
            columns={[
              { key: 'cat', header: 'Category', render: (e) => <Badge tone="neutral">{e.category}</Badge> },
              { key: 'desc', header: 'Description', render: (e) => e.description },
              { key: 'vendor', header: 'Vendor', render: (e) => e.vendor_name || '—' },
              { key: 'date', header: 'Date', render: (e) => formatDate(e.expense_date) },
              { key: 'amount', header: 'Amount', align: 'right', render: (e) => formatCurrency(e.amount) },
            ]}
          />
        </div>
      ) : null}

      {tab === 'fees' ? (
        <div className="stack-md">
          {canManageFinance ? (
            <div>
              <Button leftIcon={<Plus size={15} />} onClick={() => setFeeModalOpen(true)}>
                Add Fee Structure
              </Button>
            </div>
          ) : null}
          <DataTable<FeeStructure>
            data={feesQuery.data ?? []}
            rowKey={(f) => f.id}
            isLoading={feesQuery.isLoading}
            emptyTitle="No fee structures configured"
            columns={[
              { key: 'name', header: 'Template', render: (f) => <strong>{f.name}</strong> },
              { key: 'roomType', header: 'Room Type', render: (f) => f.room_type },
              { key: 'rent', header: 'Rent', render: (f) => formatCurrency(f.monthly_rent) },
              { key: 'utilities', header: 'Elec / Water', render: (f) => `${formatCurrency(f.electricity_charge)} / ${formatCurrency(f.water_charge)}` },
              { key: 'mess', header: 'Mess', render: (f) => formatCurrency(f.mess_charge) },
              { key: 'deposit', header: 'Deposit', render: (f) => formatCurrency(f.security_deposit) },
            ]}
          />
        </div>
      ) : null}

      {/* New Invoice Modal */}
      <Modal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Generate Resident Invoice"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInvoiceModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!invResidentId}
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await generateInvoice({
                    hostelId: activeHostelId,
                    residentId: invResidentId,
                    periodStart: invPeriodStart,
                    periodEnd: invPeriodEnd,
                    dueDate: invDueDate,
                    discount: invDiscount,
                    lateFee: invLateFee,
                    notes: invNotes,
                    items: invLines,
                  });
                  await invalidateFinance();
                  setInvoiceModalOpen(false);
                  pushToast({ title: 'Invoice issued', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Invoice creation failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Issue Invoice
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Select
            label="Resident"
            value={invResidentId}
            onChange={(e) => setInvResidentId(e.target.value)}
            options={(residentsQuery.data ?? []).map((r) => ({
              value: r.id,
              label: `${r.full_name} (${r.resident_code})`,
            }))}
          />
          <div className="grid-3">
            <Input label="Period Start" type="date" value={invPeriodStart} onChange={(e) => setInvPeriodStart(e.target.value)} />
            <Input label="Period End" type="date" value={invPeriodEnd} onChange={(e) => setInvPeriodEnd(e.target.value)} />
            <Input label="Due Date" type="date" value={invDueDate} onChange={(e) => setInvDueDate(e.target.value)} />
          </div>

          <div className="stack-sm">
            <div className="row-between">
              <strong style={{ fontSize: '0.875rem' }}>Line Items</strong>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setInvLines((prev) => [
                    ...prev,
                    { description: 'Electricity Charges', category: 'electricity', quantity: 1, unit_price: 500 },
                  ])
                }
              >
                Add Charge
              </Button>
            </div>
            {invLines.map((line, idx) => (
              <div key={idx} className="grid-3" style={{ alignItems: 'end' }}>
                <Input
                  label="Description"
                  value={line.description}
                  onChange={(e) =>
                    setInvLines((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                    )
                  }
                />
                <Select
                  label="Category"
                  value={line.category}
                  onChange={(e) =>
                    setInvLines((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, category: e.target.value as InvoiceLineInput['category'] } : item
                      )
                    )
                  }
                  options={[
                    { value: 'rent', label: 'Monthly Rent' },
                    { value: 'security_deposit', label: 'Security Deposit' },
                    { value: 'admission', label: 'Admission Charge' },
                    { value: 'electricity', label: 'Electricity' },
                    { value: 'water', label: 'Water' },
                    { value: 'mess', label: 'Mess Charges' },
                    { value: 'other', label: 'Other Service' },
                  ]}
                />
                <Input
                  label="Unit Price"
                  type="number"
                  value={line.unit_price}
                  onChange={(e) =>
                    setInvLines((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, unit_price: Number(e.target.value) } : item))
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div className="grid-3">
            <Input label="Discount" type="number" value={invDiscount} onChange={(e) => setInvDiscount(Number(e.target.value))} />
            <Input label="Late Fee" type="number" value={invLateFee} onChange={(e) => setInvLateFee(Number(e.target.value))} />
            <Input label="Notes" value={invNotes} onChange={(e) => setInvNotes(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentTargetInvoice)}
        onClose={() => setPaymentTargetInvoice(null)}
        title={`Record Payment — ${paymentTargetInvoice?.invoice_number ?? ''}`}
        description={`Remaining balance: ${formatCurrency(paymentTargetInvoice?.balance_due ?? 0)}. Supports partial payments with idempotency protection.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentTargetInvoice(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!activeHostelId || !paymentTargetInvoice) return;
                try {
                  await recordPayment({
                    hostelId: activeHostelId,
                    residentId: paymentTargetInvoice.resident_id,
                    invoiceId: paymentTargetInvoice.id,
                    amount: Number(payAmount),
                    method: payMethod,
                    transactionReference: payTxRef,
                    gatewayReference: payGatewayRef,
                    notes: payNotes,
                  });
                  await invalidateFinance();
                  setPaymentTargetInvoice(null);
                  pushToast({ title: 'Payment recorded & receipt generated', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Payment failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Confirm Payment
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Input label="Amount Paid" type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            <Select
              label="Payment Method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              options={[
                { value: 'upi', label: 'UPI' },
                { value: 'cash', label: 'Cash' },
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'online_gateway', label: 'Online Gateway (Verified)' },
              ]}
            />
          </div>
          <Input label="Transaction / UTR Reference" value={payTxRef} onChange={(e) => setPayTxRef(e.target.value)} />
          {payMethod === 'online_gateway' ? (
            <Input
              label="Backend Gateway Verification ID"
              placeholder="gw_verified_..."
              value={payGatewayRef}
              onChange={(e) => setPayGatewayRef(e.target.value)}
            />
          ) : null}
          <Input label="Notes" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
        </div>
      </Modal>

      {/* Refund Modal */}
      <Modal
        open={Boolean(refundTargetPayment)}
        onClose={() => setRefundTargetPayment(null)}
        title={`Process Refund — ${refundTargetPayment?.payment_number ?? ''}`}
        description="Creates an immutable refund ledger record without altering the original payment entry."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefundTargetPayment(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!refundTargetPayment) return;
                try {
                  await processRefund({
                    paymentId: refundTargetPayment.id,
                    amount: Number(refundAmount),
                    reason: refundReason || 'Security deposit / adjustment refund',
                    method: refundMethod,
                    referenceNumber: refundRef,
                  });
                  await invalidateFinance();
                  setRefundTargetPayment(null);
                  pushToast({ title: 'Refund processed', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Refund failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Issue Refund
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Input label="Refund Amount" type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
            <Select
              label="Refund Method"
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)}
              options={[
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'upi', label: 'UPI' },
                { value: 'cash', label: 'Cash' },
              ]}
            />
          </div>
          <Input label="Reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
          <Input label="Reference Number" value={refundRef} onChange={(e) => setRefundRef(e.target.value)} />
        </div>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        title={`Official Payment Receipt — ${receiptPayment?.payment_number ?? ''}`}
        footer={
          <Button variant="secondary" onClick={() => window.print()}>
            Print Receipt
          </Button>
        }
      >
        {receiptPayment ? (
          <div className="card-inner-box stack-sm">
            <div className="row-between">
              <span>Receipt Number</span>
              <strong>{receiptPayment.payment_number}</strong>
            </div>
            <div className="row-between">
              <span>Resident</span>
              <strong>{receiptPayment.resident?.full_name ?? '—'}</strong>
            </div>
            <div className="row-between">
              <span>Invoice Reference</span>
              <strong>{receiptPayment.invoice?.invoice_number ?? 'Advance Payment'}</strong>
            </div>
            <div className="row-between">
              <span>Method</span>
              <span>{formatStatusLabel(receiptPayment.payment_method)}</span>
            </div>
            <div className="row-between">
              <span>Paid Timestamp</span>
              <span>{formatDateTime(receiptPayment.paid_at)}</span>
            </div>
            <div className="row-between" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
              <strong>Amount Verified</strong>
              <strong style={{ fontSize: '1.125rem' }}>{formatCurrency(receiptPayment.amount)}</strong>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Record Hostel Expense"
        footer={
          <>
            <Button variant="secondary" onClick={() => setExpenseModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await createExpense({
                    hostel_id: activeHostelId,
                    category: expCategory,
                    description: expDesc,
                    vendor_name: expVendor || null,
                    amount: Number(expAmount),
                    expense_date: expDate,
                    payment_method: 'bank_transfer',
                    receipt_reference: null,
                    recorded_by: user?.id ?? null,
                  });
                  await invalidateFinance();
                  setExpenseModalOpen(false);
                  pushToast({ title: 'Expense recorded', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Save failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Save Expense
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Input label="Category" value={expCategory} onChange={(e) => setExpCategory(e.target.value)} />
            <Input label="Date" type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} />
          </div>
          <Input label="Description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
          <div className="grid-2">
            <Input label="Vendor Name" value={expVendor} onChange={(e) => setExpVendor(e.target.value)} />
            <Input label="Amount" type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* Fee Structure Modal */}
      <Modal
        open={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        title="Add Fee Structure"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFeeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!activeHostelId) return;
                try {
                  await saveFeeStructure({
                    hostel_id: activeHostelId,
                    name: feeName || `${feeRoomType} Standard`,
                    room_type: feeRoomType,
                    monthly_rent: feeRent,
                    security_deposit: feeDeposit,
                    admission_fee: feeAdmission,
                    electricity_charge: feeElec,
                    water_charge: feeWater,
                    mess_charge: feeMess,
                    late_fee_per_day: 50,
                    is_active: true,
                  });
                  await invalidateFinance();
                  setFeeModalOpen(false);
                  pushToast({ title: 'Fee structure saved', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Save failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Save Template
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <div className="grid-2">
            <Input label="Template Name" value={feeName} onChange={(e) => setFeeName(e.target.value)} />
            <Input label="Room Type" value={feeRoomType} onChange={(e) => setFeeRoomType(e.target.value)} />
          </div>
          <div className="grid-3">
            <Input label="Monthly Rent" type="number" value={feeRent} onChange={(e) => setFeeRent(Number(e.target.value))} />
            <Input label="Security Deposit" type="number" value={feeDeposit} onChange={(e) => setFeeDeposit(Number(e.target.value))} />
            <Input label="Admission Fee" type="number" value={feeAdmission} onChange={(e) => setFeeAdmission(Number(e.target.value))} />
          </div>
          <div className="grid-3">
            <Input label="Electricity" type="number" value={feeElec} onChange={(e) => setFeeElec(Number(e.target.value))} />
            <Input label="Water" type="number" value={feeWater} onChange={(e) => setFeeWater(Number(e.target.value))} />
            <Input label="Mess" type="number" value={feeMess} onChange={(e) => setFeeMess(Number(e.target.value))} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
