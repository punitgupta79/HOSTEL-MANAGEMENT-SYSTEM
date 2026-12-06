import { api } from '@/lib/api';
import type {
  Expense,
  FeeStructure,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  Payment,
  PaymentMethod,
  Refund,
} from '@/types/domain';

export interface InvoiceLineInput {
  description: string;
  category: InvoiceItem['category'];
  quantity: number;
  unit_price: number;
}

export function calculateInvoiceSummary(
  items: InvoiceLineInput[],
  discountAmount = 0,
  lateFeeAmount = 0,
  paidAmount = 0,
  refundedAmount = 0
): {
  subtotal: number;
  total_amount: number;
  balance_due: number;
  status: InvoiceStatus;
} {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const total_amount = Math.max(0, subtotal - discountAmount + lateFeeAmount);
  const netPaid = Math.max(0, paidAmount - refundedAmount);
  const balance_due = Math.max(0, total_amount - netPaid);

  let status: InvoiceStatus = 'issued';
  if (balance_due === 0 && total_amount > 0) status = 'paid';
  else if (netPaid > 0 && balance_due > 0) status = 'partially_paid';

  return { subtotal, total_amount, balance_due, status };
}

export async function listFeeStructures(hostelId: string): Promise<FeeStructure[]> {
  return api.get<FeeStructure[]>(`/api/finance/fee-structures?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function saveFeeStructure(
  payload: Omit<FeeStructure, 'id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<FeeStructure> {
  return api.post<FeeStructure>('/api/finance/fee-structures', payload);
}

export async function listInvoices(hostelId: string): Promise<Invoice[]> {
  return api.get<Invoice[]>(`/api/finance/invoices?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function generateInvoice(params: {
  hostelId: string;
  residentId: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  discount?: number;
  lateFee?: number;
  notes?: string;
  items: InvoiceLineInput[];
}): Promise<string> {
  if (params.items.length === 0) {
    throw new Error('Add at least one invoice line item.');
  }
  const res = await api.post<{ id: string }>('/api/finance/invoices', params);
  return res.id;
}

export async function listPayments(hostelId: string): Promise<Payment[]> {
  return api.get<Payment[]>(`/api/finance/payments?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function recordPayment(params: {
  hostelId: string;
  residentId: string;
  invoiceId: string | null;
  amount: number;
  method: PaymentMethod;
  idempotencyKey?: string;
  transactionReference?: string;
  gatewayReference?: string;
  notes?: string;
}): Promise<string> {
  if (params.method === 'online_gateway' && !params.gatewayReference?.trim()) {
    throw new Error('Online gateway payments require a verified gateway transaction reference.');
  }
  const idempotencyKey =
    params.idempotencyKey ||
    `pay-${params.hostelId}-${params.residentId}-${params.invoiceId ?? 'adv'}-${crypto.randomUUID()}`;

  const res = await api.post<{ id: string }>('/api/finance/payments', {
    ...params,
    idempotencyKey,
  });
  return res.id;
}

export async function listRefunds(hostelId: string): Promise<Refund[]> {
  return api.get<Refund[]>(`/api/finance/refunds?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function processRefund(params: {
  paymentId: string;
  amount: number;
  reason: string;
  method: PaymentMethod;
  referenceNumber?: string;
}): Promise<string> {
  const res = await api.post<{ id: string }>('/api/finance/refunds', params);
  return res.id;
}

export async function listExpenses(hostelId: string): Promise<Expense[]> {
  return api.get<Expense[]>(`/api/finance/expenses?hostelId=${encodeURIComponent(hostelId)}`);
}

export async function createExpense(payload: Omit<Expense, 'id' | 'created_at'>): Promise<Expense> {
  return api.post<Expense>('/api/finance/expenses', payload);
}
