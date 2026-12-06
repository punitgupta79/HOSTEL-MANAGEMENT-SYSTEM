import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { HttpError, requireAuth, requireRoles } from '../middleware/auth.js';
import { generateCode, roundMoney } from '../utils/serializers.js';

export const financeRouter = Router();
financeRouter.use(requireAuth);

const FINANCE_VIEW_ROLES = ['super_admin', 'hostel_admin', 'accountant', 'warden'];
const FINANCE_WRITE_ROLES = ['super_admin', 'hostel_admin', 'accountant'];

const feeStructureSchema = z.object({
  id: z.string().uuid().optional(),
  hostel_id: z.string().uuid(),
  name: z.string().trim().min(1),
  room_type: z.string().trim().min(1),
  monthly_rent: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0).default(0),
  admission_fee: z.coerce.number().min(0).default(0),
  electricity_charge: z.coerce.number().min(0).default(0),
  water_charge: z.coerce.number().min(0).default(0),
  mess_charge: z.coerce.number().min(0).default(0),
  late_fee_per_day: z.coerce.number().min(0).default(0),
  is_active: z.boolean().optional().default(true),
});

const generateInvoiceSchema = z.object({
  hostelId: z.string().uuid(),
  residentId: z.string().uuid(),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
  dueDate: z.string().min(1),
  discount: z.coerce.number().min(0).default(0),
  lateFee: z.coerce.number().min(0).default(0),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1),
        category: z.enum([
          'rent',
          'security_deposit',
          'admission',
          'electricity',
          'water',
          'mess',
          'late_fee',
          'discount',
          'other',
        ]),
        quantity: z.coerce.number().positive(),
        unit_price: z.coerce.number(),
      })
    )
    .min(1),
});

const recordPaymentSchema = z.object({
  hostelId: z.string().uuid(),
  residentId: z.string().uuid(),
  invoiceId: z.string().uuid().nullable(),
  amount: z.coerce.number().positive(),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'online_gateway']),
  idempotencyKey: z.string().min(6),
  transactionReference: z.string().optional(),
  gatewayReference: z.string().optional(),
  notes: z.string().optional(),
});

const refundSchema = z.object({
  paymentId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(2),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'online_gateway']),
  referenceNumber: z.string().optional(),
});

const expenseSchema = z.object({
  hostel_id: z.string().uuid(),
  category: z.string().trim().min(1),
  description: z.string().trim().min(1),
  vendor_name: z.string().nullable().optional(),
  amount: z.coerce.number().positive(),
  expense_date: z.string().min(1),
  payment_method: z.enum(['cash', 'upi', 'bank_transfer', 'online_gateway']).default('bank_transfer'),
  receipt_reference: z.string().nullable().optional(),
});

// Fee Structures
financeRouter.get('/fee-structures', requireRoles(FINANCE_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.feeStructure.findMany({
      where: { hostelId },
      orderBy: { roomType: 'asc' },
    });
    res.json(
      rows.map((f) => ({
        id: f.id,
        hostel_id: f.hostelId,
        name: f.name,
        room_type: f.roomType,
        monthly_rent: f.monthlyRent,
        security_deposit: f.securityDeposit,
        admission_fee: f.admissionFee,
        electricity_charge: f.electricityCharge,
        water_charge: f.waterCharge,
        mess_charge: f.messCharge,
        late_fee_per_day: f.lateFeePerDay,
        is_active: f.isActive,
        created_at: f.createdAt.toISOString(),
        updated_at: f.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/fee-structures', requireRoles(FINANCE_WRITE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = feeStructureSchema.parse(req.body);
    const data = {
      hostelId: parsed.hostel_id,
      name: parsed.name,
      roomType: parsed.room_type,
      monthlyRent: parsed.monthly_rent,
      securityDeposit: parsed.security_deposit,
      admissionFee: parsed.admission_fee,
      electricityCharge: parsed.electricity_charge,
      waterCharge: parsed.water_charge,
      messCharge: parsed.mess_charge,
      lateFeePerDay: parsed.late_fee_per_day,
      isActive: parsed.is_active,
    };
    const row = parsed.id
      ? await prisma.feeStructure.update({ where: { id: parsed.id }, data })
      : await prisma.feeStructure.create({ data });
    res.status(parsed.id ? 200 : 201).json({ id: row.id });
  } catch (err) {
    next(err);
  }
});

// Invoices
financeRouter.get('/invoices', requireRoles(FINANCE_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.invoice.findMany({
      where: { hostelId },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true, email: true, phone: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const today = new Date().toISOString().slice(0, 10);
    res.json(
      rows.map((i) => ({
        id: i.id,
        hostel_id: i.hostelId,
        resident_id: i.residentId,
        allocation_id: i.allocationId,
        invoice_number: i.invoiceNumber,
        billing_period_start: i.billingPeriodStart,
        billing_period_end: i.billingPeriodEnd,
        due_date: i.dueDate,
        subtotal: i.subtotal,
        discount_amount: i.discountAmount,
        late_fee_amount: i.lateFeeAmount,
        total_amount: i.totalAmount,
        paid_amount: i.paidAmount,
        refunded_amount: i.refundedAmount,
        balance_due: i.balanceDue,
        status:
          i.balanceDue > 0 && i.dueDate < today && i.status !== 'void' && i.status !== 'draft'
            ? 'overdue'
            : i.status,
        notes: i.notes,
        issued_by: i.issuedBy,
        created_at: i.createdAt.toISOString(),
        updated_at: i.updatedAt.toISOString(),
        resident: {
          id: i.resident.id,
          full_name: i.resident.fullName,
          resident_code: i.resident.residentCode,
          email: i.resident.email,
          phone: i.resident.phone,
        },
        items: i.items.map((it) => ({
          id: it.id,
          invoice_id: it.invoiceId,
          description: it.description,
          category: it.category,
          quantity: it.quantity,
          unit_price: it.unitPrice,
          amount: it.amount,
        })),
      }))
    );
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/invoices', requireRoles(FINANCE_WRITE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = generateInvoiceSchema.parse(req.body);

    const invoiceId = await prisma.$transaction(async (tx) => {
      const resident = await tx.resident.findUnique({ where: { id: parsed.residentId } });
      if (!resident || resident.hostelId !== parsed.hostelId) {
        throw new HttpError(404, 'Resident not found in hostel.');
      }

      const activeAlloc = await tx.roomAllocation.findFirst({
        where: { residentId: parsed.residentId, status: 'active' },
      });

      const subtotal = roundMoney(
        parsed.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
      );
      const totalAmount = roundMoney(Math.max(0, subtotal - parsed.discount + parsed.lateFee));
      const invoiceNumber = generateCode('INV');

      const invoice = await tx.invoice.create({
        data: {
          hostelId: parsed.hostelId,
          residentId: parsed.residentId,
          allocationId: activeAlloc?.id ?? null,
          invoiceNumber,
          billingPeriodStart: parsed.periodStart,
          billingPeriodEnd: parsed.periodEnd,
          dueDate: parsed.dueDate,
          subtotal,
          discountAmount: parsed.discount,
          lateFeeAmount: parsed.lateFee,
          totalAmount,
          paidAmount: 0,
          refundedAmount: 0,
          balanceDue: totalAmount,
          status: totalAmount === 0 ? 'paid' : 'issued',
          notes: parsed.notes || null,
          issuedBy: req.auth!.userId,
        },
      });

      for (const item of parsed.items) {
        await tx.invoiceItem.create({
          data: {
            invoiceId: invoice.id,
            description: item.description,
            category: item.category,
            quantity: item.quantity,
            unitPrice: item.unit_price,
            amount: roundMoney(item.quantity * item.unit_price),
          },
        });
      }

      if (resident.profileId) {
        await tx.notification.create({
          data: {
            hostelId: parsed.hostelId,
            userId: resident.profileId,
            category: 'rent_reminder',
            title: `New Invoice ${invoiceNumber}`,
            message: `An invoice of ${totalAmount} has been issued, due on ${parsed.dueDate}.`,
            linkUrl: '/portal/finance',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          hostelId: parsed.hostelId,
          actorId: req.auth!.userId,
          actorRole: req.auth!.roles[0],
          action: 'invoice_generated',
          entityType: 'invoice',
          entityId: invoice.id,
          metadataJson: JSON.stringify({ invoice_number: invoiceNumber, total_amount: totalAmount }),
        },
      });

      return invoice.id;
    });

    res.status(201).json({ id: invoiceId });
  } catch (err) {
    next(err);
  }
});

// Payments (Idempotent + Immutable)
financeRouter.get('/payments', requireRoles(FINANCE_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.payment.findMany({
      where: { hostelId },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true } },
        invoice: { select: { id: true, invoiceNumber: true } },
      },
      orderBy: { paidAt: 'desc' },
    });

    res.json(
      rows.map((p) => ({
        id: p.id,
        hostel_id: p.hostelId,
        invoice_id: p.invoiceId,
        resident_id: p.residentId,
        payment_number: p.paymentNumber,
        idempotency_key: p.idempotencyKey,
        amount: p.amount,
        payment_method: p.paymentMethod,
        gateway_reference: p.gatewayReference,
        transaction_reference: p.transactionReference,
        status: p.status,
        paid_at: p.paidAt.toISOString(),
        recorded_by: p.recordedBy,
        notes: p.notes,
        created_at: p.createdAt.toISOString(),
        resident: {
          id: p.resident.id,
          full_name: p.resident.fullName,
          resident_code: p.resident.residentCode,
        },
        invoice: p.invoice ? { id: p.invoice.id, invoice_number: p.invoice.invoiceNumber } : undefined,
      }))
    );
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/payments', requireRoles(FINANCE_WRITE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = recordPaymentSchema.parse(req.body);
    if (parsed.method === 'online_gateway' && !parsed.gatewayReference?.trim()) {
      throw new HttpError(400, 'Online gateway payments require a verified gateway reference.');
    }

    const paymentId = await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { idempotencyKey: parsed.idempotencyKey },
      });
      if (existing) return existing.id;

      const amount = roundMoney(parsed.amount);
      if (parsed.invoiceId) {
        const invoice = await tx.invoice.findUnique({ where: { id: parsed.invoiceId } });
        if (!invoice || invoice.hostelId !== parsed.hostelId) {
          throw new HttpError(404, 'Invoice not found.');
        }
        if (invoice.status === 'void') {
          throw new HttpError(409, 'Cannot record payment against a void invoice.');
        }
        if (amount > invoice.balanceDue + 0.001) {
          throw new HttpError(400, `Payment (${amount}) exceeds remaining balance (${invoice.balanceDue}).`);
        }

        const newPaid = roundMoney(invoice.paidAmount + amount);
        const newBalance = roundMoney(
          Math.max(0, invoice.totalAmount - (newPaid - invoice.refundedAmount))
        );
        const nextStatus = newBalance === 0 ? 'paid' : 'partially_paid';

        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: newPaid,
            balanceDue: newBalance,
            status: nextStatus,
          },
        });
      }

      const paymentNumber = generateCode('PAY');
      const payment = await tx.payment.create({
        data: {
          hostelId: parsed.hostelId,
          invoiceId: parsed.invoiceId,
          residentId: parsed.residentId,
          paymentNumber,
          idempotencyKey: parsed.idempotencyKey,
          amount,
          paymentMethod: parsed.method,
          gatewayReference: parsed.gatewayReference || null,
          transactionReference: parsed.transactionReference || null,
          status: 'verified',
          recordedBy: req.auth!.userId,
          notes: parsed.notes || null,
        },
      });

      const resident = await tx.resident.findUnique({ where: { id: parsed.residentId } });
      if (resident?.profileId) {
        await tx.notification.create({
          data: {
            hostelId: parsed.hostelId,
            userId: resident.profileId,
            category: 'payment_confirmation',
            title: `Payment Receipt ${paymentNumber}`,
            message: `Payment of ${amount} has been verified.`,
            linkUrl: '/portal/finance',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          hostelId: parsed.hostelId,
          actorId: req.auth!.userId,
          actorRole: req.auth!.roles[0],
          action: 'payment_recorded',
          entityType: 'payment',
          entityId: payment.id,
          metadataJson: JSON.stringify({
            payment_number: paymentNumber,
            invoice_id: parsed.invoiceId,
            amount,
            method: parsed.method,
          }),
        },
      });

      return payment.id;
    });

    res.status(201).json({ id: paymentId });
  } catch (err) {
    next(err);
  }
});

// Refunds (Immutable Ledger)
financeRouter.get('/refunds', requireRoles(FINANCE_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.refund.findMany({
      where: { hostelId },
      orderBy: { processedAt: 'desc' },
    });
    res.json(
      rows.map((r) => ({
        id: r.id,
        hostel_id: r.hostelId,
        payment_id: r.paymentId,
        invoice_id: r.invoiceId,
        resident_id: r.residentId,
        refund_number: r.refundNumber,
        amount: r.amount,
        reason: r.reason,
        refund_method: r.refundMethod,
        reference_number: r.referenceNumber,
        processed_by: r.processedBy,
        processed_at: r.processedAt.toISOString(),
        created_at: r.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/refunds', requireRoles(FINANCE_WRITE_ROLES), async (req, res, next) => {
  try {
    const parsed = refundSchema.parse(req.body);
    const refundId = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: parsed.paymentId } });
      if (!payment) throw new HttpError(404, 'Payment not found.');

      const prevRefunds = await tx.refund.aggregate({
        where: { paymentId: payment.id },
        _sum: { amount: true },
      });
      const alreadyRefunded = prevRefunds._sum.amount ?? 0;
      const refundAmount = roundMoney(parsed.amount);

      if (alreadyRefunded + refundAmount > payment.amount + 0.001) {
        throw new HttpError(
          400,
          `Refund exceeds remaining refundable amount (${roundMoney(payment.amount - alreadyRefunded)}).`
        );
      }

      const refundNumber = generateCode('RFD');
      const refund = await tx.refund.create({
        data: {
          hostelId: payment.hostelId,
          paymentId: payment.id,
          invoiceId: payment.invoiceId,
          residentId: payment.residentId,
          refundNumber,
          amount: refundAmount,
          reason: parsed.reason,
          refundMethod: parsed.method,
          referenceNumber: parsed.referenceNumber || null,
          processedBy: req.auth!.userId,
        },
      });

      if (Math.abs(alreadyRefunded + refundAmount - payment.amount) < 0.01) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'refunded' },
        });
      }

      if (payment.invoiceId) {
        const inv = await tx.invoice.findUnique({ where: { id: payment.invoiceId } });
        if (inv) {
          const newRefunded = roundMoney(inv.refundedAmount + refundAmount);
          const newBalance = roundMoney(
            Math.min(inv.totalAmount, Math.max(0, inv.totalAmount - (inv.paidAmount - newRefunded)))
          );
          const nextStatus =
            newBalance === 0
              ? 'paid'
              : inv.paidAmount - newRefunded > 0
                ? 'partially_paid'
                : 'issued';
          await tx.invoice.update({
            where: { id: inv.id },
            data: {
              refundedAmount: newRefunded,
              balanceDue: newBalance,
              status: nextStatus,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          hostelId: payment.hostelId,
          actorId: req.auth!.userId,
          actorRole: req.auth!.roles[0],
          action: 'refund_processed',
          entityType: 'refund',
          entityId: refund.id,
          metadataJson: JSON.stringify({
            refund_number: refundNumber,
            payment_id: payment.id,
            amount: refundAmount,
            reason: parsed.reason,
          }),
        },
      });

      return refund.id;
    });

    res.status(201).json({ id: refundId });
  } catch (err) {
    next(err);
  }
});

// Expenses
financeRouter.get('/expenses', requireRoles(FINANCE_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.expense.findMany({
      where: { hostelId },
      orderBy: { expenseDate: 'desc' },
    });
    res.json(
      rows.map((e) => ({
        id: e.id,
        hostel_id: e.hostelId,
        category: e.category,
        description: e.description,
        vendor_name: e.vendorName,
        amount: e.amount,
        expense_date: e.expenseDate,
        payment_method: e.paymentMethod,
        receipt_reference: e.receiptReference,
        recorded_by: e.recordedBy,
        created_at: e.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/expenses', requireRoles(FINANCE_WRITE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = expenseSchema.parse(req.body);
    const row = await prisma.expense.create({
      data: {
        hostelId: parsed.hostel_id,
        category: parsed.category,
        description: parsed.description,
        vendorName: parsed.vendor_name || null,
        amount: roundMoney(parsed.amount),
        expenseDate: parsed.expense_date,
        paymentMethod: parsed.payment_method,
        receiptReference: parsed.receipt_reference || null,
        recordedBy: req.auth!.userId,
      },
    });
    res.status(201).json({ id: row.id });
  } catch (err) {
    next(err);
  }
});
