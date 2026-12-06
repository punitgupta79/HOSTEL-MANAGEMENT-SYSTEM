import { describe, expect, it } from 'vitest';
import { calculateInvoiceSummary } from '@/services/financeService';

describe('Phase 4: Financial Integrity & Invoice Balance Calculations', () => {
  it('computes subtotal, discounts, late fees, partial payments, and refunds accurately', () => {
    const items = [
      { description: 'Monthly Rent', category: 'rent' as const, quantity: 1, unit_price: 8500 },
      { description: 'Mess Charges', category: 'mess' as const, quantity: 1, unit_price: 3000 },
      { description: 'Electricity', category: 'electricity' as const, quantity: 1, unit_price: 500 },
    ];

    // Issued: 12000 - 500 discount + 200 late fee = 11700
    const issued = calculateInvoiceSummary(items, 500, 200, 0, 0);
    expect(issued).toEqual({
      subtotal: 12000,
      total_amount: 11700,
      balance_due: 11700,
      status: 'issued',
    });

    // Partial payment of 5000 -> balance 6700
    const partial = calculateInvoiceSummary(items, 500, 200, 5000, 0);
    expect(partial.balance_due).toBe(6700);
    expect(partial.status).toBe('partially_paid');

    // Paid in full -> balance 0
    const paid = calculateInvoiceSummary(items, 500, 200, 11700, 0);
    expect(paid.balance_due).toBe(0);
    expect(paid.status).toBe('paid');

    // Refund of 1700 restores balance due without mutating paid_amount
    const refunded = calculateInvoiceSummary(items, 500, 200, 11700, 1700);
    expect(refunded.balance_due).toBe(1700);
    expect(refunded.status).toBe('partially_paid');
  });
});
