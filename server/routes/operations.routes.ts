import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { HttpError, isStaffAuth, requireAuth, requireRoles } from '../middleware/auth.js';
import {
  createDatabaseBackup,
  listBackups,
  runDatabaseIntegrityCheck,
} from '../services/backupService.js';
import {
  generateCode,
  parseJsonArray,
  parseJsonObject,
  roundMoney,
} from '../utils/serializers.js';

export const operationsRouter = Router();
operationsRouter.use(requireAuth);

const STAFF_ROLES = [
  'super_admin',
  'hostel_admin',
  'warden',
  'accountant',
  'receptionist',
  'maintenance_staff',
];

const ALLOWED_COMPLAINT_TRANSITIONS: Record<string, string[]> = {
  submitted: ['assigned', 'in_progress', 'resolved'],
  assigned: ['in_progress', 'resolved'],
  in_progress: ['resolved'],
  resolved: ['closed', 'in_progress'],
  closed: [],
};

// Dashboard Live Metrics
operationsRouter.get('/dashboard', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const dateFrom = String(req.query.dateFrom || '2000-01-01');
    const dateTo = String(req.query.dateTo || '2099-12-31');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');

    const [
      residents,
      totalBuildings,
      rooms,
      beds,
      activeAllocs,
      invoices,
      payments,
      expenses,
      complaints,
      maintenance,
    ] = await Promise.all([
      prisma.resident.findMany({ where: { hostelId }, select: { id: true, status: true } }),
      prisma.building.count({ where: { hostelId } }),
      prisma.room.findMany({
        where: { hostelId },
        select: { id: true, operationalStatus: true, roomNumber: true },
      }),
      prisma.bed.findMany({ where: { hostelId } }),
      prisma.roomAllocation.findMany({
        where: { hostelId, status: 'active' },
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true } },
          room: { select: { id: true, roomNumber: true } },
          bed: { select: { id: true, bedCode: true } },
        },
      }),
      prisma.invoice.findMany({ where: { hostelId } }),
      prisma.payment.findMany({
        where: {
          hostelId,
          paidAt: {
            gte: new Date(`${dateFrom}T00:00:00.000Z`),
            lte: new Date(`${dateTo}T23:59:59.999Z`),
          },
        },
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true } },
          invoice: { select: { id: true, invoiceNumber: true } },
        },
        orderBy: { paidAt: 'desc' },
      }),
      prisma.expense.findMany({
        where: {
          hostelId,
          expenseDate: { gte: dateFrom, lte: dateTo },
        },
        select: { amount: true, expenseDate: true },
      }),
      prisma.complaint.findMany({ where: { hostelId }, select: { id: true, status: true } }),
      prisma.maintenanceTask.findMany({ where: { hostelId }, select: { id: true, status: true } }),
    ]);

    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const allocByBed = new Map(activeAllocs.map((a) => [a.bedId, a]));

    let occupiedBeds = 0;
    let availableBeds = 0;
    let maintenanceBeds = 0;

    for (const bed of beds) {
      const parent = roomMap.get(bed.roomId);
      if (!parent) continue;
      if (bed.operationalStatus === 'inactive' || parent.operationalStatus === 'inactive') continue;
      if (bed.operationalStatus === 'maintenance' || parent.operationalStatus === 'maintenance') {
        maintenanceBeds += 1;
      } else if (allocByBed.has(bed.id)) {
        occupiedBeds += 1;
      } else {
        availableBeds += 1;
      }
    }

    const activePool = occupiedBeds + availableBeds;
    const occupancyPercentage = activePool > 0 ? Math.round((occupiedBeds / activePool) * 100) : 0;
    const today = new Date().toISOString().slice(0, 10);

    const monthlyRevenue = roundMoney(payments.reduce((s, p) => s + p.amount, 0));
    const pendingPayments = roundMoney(
      invoices.filter((i) => i.status !== 'void').reduce((s, i) => s + i.balanceDue, 0)
    );
    const overdueInvoices = invoices.filter(
      (i) => i.balanceDue > 0 && i.dueDate < today && i.status !== 'void' && i.status !== 'draft'
    ).length;

    const monthBuckets = new Map<string, { revenue: number; expenses: number }>();
    for (const p of payments) {
      const m = p.paidAt.toISOString().slice(0, 7);
      const cur = monthBuckets.get(m) ?? { revenue: 0, expenses: 0 };
      cur.revenue = roundMoney(cur.revenue + p.amount);
      monthBuckets.set(m, cur);
    }
    for (const e of expenses) {
      const m = e.expenseDate.slice(0, 7);
      const cur = monthBuckets.get(m) ?? { revenue: 0, expenses: 0 };
      cur.expenses = roundMoney(cur.expenses + e.amount);
      monthBuckets.set(m, cur);
    }

    res.json({
      metrics: {
        totalResidents: residents.filter((r) => r.status === 'active').length,
        totalBuildings,
        totalRooms: rooms.length,
        totalBeds: beds.length,
        occupiedBeds,
        availableBeds,
        occupancyPercentage,
        monthlyRevenue,
        pendingPayments,
        overdueInvoices,
        openComplaints: complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length,
        maintenanceRooms: rooms.filter((r) => r.operationalStatus === 'maintenance').length,
        openMaintenanceTasks: maintenance.filter((m) =>
          ['open', 'assigned', 'in_progress'].includes(m.status)
        ).length,
      },
      recentPayments: payments.slice(0, 6).map((p) => ({
        id: p.id,
        payment_number: p.paymentNumber,
        amount: p.amount,
        paid_at: p.paidAt.toISOString(),
        resident: { id: p.resident.id, full_name: p.resident.fullName, resident_code: p.resident.residentCode },
      })),
      upcomingCheckouts: activeAllocs
        .filter((a) => Boolean(a.expectedCheckoutDate))
        .sort((a, b) => (a.expectedCheckoutDate ?? '').localeCompare(b.expectedCheckoutDate ?? ''))
        .slice(0, 6)
        .map((a) => ({
          id: a.id,
          expected_checkout_date: a.expectedCheckoutDate,
          status: a.status,
          resident: { id: a.resident.id, full_name: a.resident.fullName },
          room: { id: a.room.id, room_number: a.room.roomNumber },
          bed: { id: a.bed.id, bed_code: a.bed.bedCode },
        })),
      revenueSeries: Array.from(monthBuckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, vals]) => ({ month, ...vals })),
      occupancySeries: [
        { name: 'Occupied', count: occupiedBeds },
        { name: 'Available', count: availableBeds },
        { name: 'Maintenance', count: maintenanceBeds },
      ],
    });
  } catch (err) {
    next(err);
  }
});

// Complaints
operationsRouter.get('/complaints', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.complaint.findMany({
      where: { hostelId },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true } },
        room: { select: { id: true, roomNumber: true } },
        assignedStaff: { select: { id: true, fullName: true, designation: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      rows.map((c) => ({
        id: c.id,
        hostel_id: c.hostelId,
        resident_id: c.residentId,
        room_id: c.roomId,
        ticket_number: c.ticketNumber,
        category: c.category,
        priority: c.priority,
        title: c.title,
        description: c.description,
        image_paths: parseJsonArray<string>(c.imagePathsJson),
        status: c.status,
        assigned_staff_id: c.assignedStaffId,
        resolution_notes: c.resolutionNotes,
        resolved_at: c.resolvedAt ? c.resolvedAt.toISOString() : null,
        closed_at: c.closedAt ? c.closedAt.toISOString() : null,
        created_at: c.createdAt.toISOString(),
        updated_at: c.updatedAt.toISOString(),
        resident: {
          id: c.resident.id,
          full_name: c.resident.fullName,
          resident_code: c.resident.residentCode,
        },
        room: c.room ? { id: c.room.id, room_number: c.room.roomNumber } : null,
        assigned_staff: c.assignedStaff
          ? {
              id: c.assignedStaff.id,
              full_name: c.assignedStaff.fullName,
              designation: c.assignedStaff.designation,
            }
          : null,
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.post('/complaints', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      hostel_id: z.string().uuid(),
      resident_id: z.string().uuid(),
      room_id: z.string().uuid().nullable().optional(),
      category: z.enum([
        'electricity',
        'plumbing',
        'cleaning',
        'internet',
        'furniture',
        'security',
        'other',
      ]),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
      title: z.string().trim().min(2),
      description: z.string().trim().min(2),
      image_paths: z.array(z.string()).default([]),
    });
    const parsed = schema.parse(req.body);

    if (!isStaffAuth(req.auth!) && req.auth!.residentId !== parsed.resident_id) {
      throw new HttpError(403, 'Residents can only submit complaints for their own profile.');
    }

    const created = await prisma.complaint.create({
      data: {
        hostelId: parsed.hostel_id,
        residentId: parsed.resident_id,
        roomId: parsed.room_id || null,
        ticketNumber: generateCode('CMP'),
        category: parsed.category,
        priority: parsed.priority,
        title: parsed.title,
        description: parsed.description,
        imagePathsJson: JSON.stringify(parsed.image_paths),
        status: 'submitted',
      },
    });
    res.status(201).json({ id: created.id, ticket_number: created.ticketNumber });
  } catch (err) {
    next(err);
  }
});

operationsRouter.patch(
  '/complaints/:id/workflow',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'maintenance_staff']),
  async (req, res, next) => {
    try {
      const schema = z.object({
        status: z.enum(['submitted', 'assigned', 'in_progress', 'resolved', 'closed']),
        assigned_staff_id: z.string().uuid().nullable().optional(),
        resolution_notes: z.string().nullable().optional(),
      });
      const parsed = schema.parse(req.body);
      const complaint = await prisma.complaint.findUnique({ where: { id: String(req.params.id) } });
      if (!complaint) throw new HttpError(404, 'Complaint not found.');

      if (
        complaint.status !== parsed.status &&
        !ALLOWED_COMPLAINT_TRANSITIONS[complaint.status]?.includes(parsed.status)
      ) {
        throw new HttpError(
          400,
          `Invalid status transition from ${complaint.status} to ${parsed.status}.`
        );
      }

      await prisma.complaint.update({
        where: { id: complaint.id },
        data: {
          status: parsed.status,
          ...(parsed.assigned_staff_id !== undefined ? { assignedStaffId: parsed.assigned_staff_id } : {}),
          ...(parsed.resolution_notes !== undefined ? { resolutionNotes: parsed.resolution_notes } : {}),
          ...(parsed.status === 'resolved' ? { resolvedAt: new Date() } : {}),
          ...(parsed.status === 'closed' ? { closedAt: new Date() } : {}),
        },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get('/complaints/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const complaintId = String(req.params.id);
    const complaint = await prisma.complaint.findUnique({ where: { id: complaintId } });
    if (!complaint) throw new HttpError(404, 'Complaint not found.');

    const staff = isStaffAuth(req.auth!);
    if (!staff && req.auth!.residentId !== complaint.residentId) {
      throw new HttpError(403, 'Unauthorized to view comments on this complaint.');
    }

    const rows = await prisma.complaintComment.findMany({
      where: {
        complaintId,
        ...(staff ? {} : { isInternal: false }),
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json(
      rows.map((cm) => ({
        id: cm.id,
        complaint_id: cm.complaintId,
        author_id: cm.authorId,
        author_name: cm.authorName,
        author_role: cm.authorRole,
        body: cm.body,
        is_internal: cm.isInternal,
        created_at: cm.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.post('/complaints/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      body: z.string().trim().min(1),
      is_internal: z.boolean().optional().default(false),
    });
    const parsed = schema.parse(req.body);
    const complaintId = String(req.params.id);
    const complaint = await prisma.complaint.findUnique({ where: { id: complaintId } });
    if (!complaint) throw new HttpError(404, 'Complaint not found.');

    const staff = isStaffAuth(req.auth!);
    if (!staff && (req.auth!.residentId !== complaint.residentId || parsed.is_internal)) {
      throw new HttpError(403, 'Unauthorized comment operation.');
    }

    const row = await prisma.complaintComment.create({
      data: {
        complaintId,
        authorId: req.auth!.userId,
        authorName: req.auth!.fullName,
        authorRole: req.auth!.roles[0] ?? 'resident',
        body: parsed.body,
        isInternal: staff ? parsed.is_internal : false,
      },
    });
    res.status(201).json({
      id: row.id,
      complaint_id: row.complaintId,
      author_id: row.authorId,
      author_name: row.authorName,
      author_role: row.authorRole,
      body: row.body,
      is_internal: row.isInternal,
      created_at: row.createdAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// Maintenance Tasks
operationsRouter.get(
  '/maintenance',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'maintenance_staff'], 'query'),
  async (req, res, next) => {
    try {
      const hostelId = String(req.query.hostelId || '');
      const rows = await prisma.maintenanceTask.findMany({
        where: { hostelId },
        include: {
          room: { select: { id: true, roomNumber: true } },
          assignedStaff: { select: { id: true, fullName: true, designation: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json(
        rows.map((t) => ({
          id: t.id,
          hostel_id: t.hostelId,
          room_id: t.roomId,
          complaint_id: t.complaintId,
          assigned_staff_id: t.assignedStaffId,
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: t.status,
          scheduled_date: t.scheduledDate,
          completed_at: t.completedAt ? t.completedAt.toISOString() : null,
          cost_estimate: t.costEstimate,
          actual_cost: t.actualCost,
          created_by: t.createdBy,
          created_at: t.createdAt.toISOString(),
          updated_at: t.updatedAt.toISOString(),
          room: t.room ? { id: t.room.id, room_number: t.room.roomNumber } : null,
          assigned_staff: t.assignedStaff
            ? {
                id: t.assignedStaff.id,
                full_name: t.assignedStaff.fullName,
                designation: t.assignedStaff.designation,
              }
            : null,
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/maintenance',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'maintenance_staff'], 'body'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        hostel_id: z.string().uuid(),
        room_id: z.string().uuid().nullable().optional(),
        complaint_id: z.string().uuid().nullable().optional(),
        assigned_staff_id: z.string().uuid().nullable().optional(),
        title: z.string().trim().min(2),
        description: z.string().trim().default(''),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
        status: z.enum(['open', 'assigned', 'in_progress', 'completed', 'cancelled']).default('open'),
        scheduled_date: z.string().nullable().optional(),
        cost_estimate: z.coerce.number().min(0).default(0),
      });
      const parsed = schema.parse(req.body);
      const row = await prisma.maintenanceTask.create({
        data: {
          hostelId: parsed.hostel_id,
          roomId: parsed.room_id || null,
          complaintId: parsed.complaint_id || null,
          assignedStaffId: parsed.assigned_staff_id || null,
          title: parsed.title,
          description: parsed.description,
          priority: parsed.priority,
          status: parsed.status,
          scheduledDate: parsed.scheduled_date || null,
          costEstimate: parsed.cost_estimate,
          actualCost: 0,
          createdBy: req.auth!.userId,
        },
      });
      res.status(201).json({ id: row.id });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/maintenance/:id/status',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'maintenance_staff']),
  async (req, res, next) => {
    try {
      const schema = z.object({
        status: z.enum(['open', 'assigned', 'in_progress', 'completed', 'cancelled']),
        actual_cost: z.coerce.number().min(0).optional(),
      });
      const parsed = schema.parse(req.body);
      await prisma.maintenanceTask.update({
        where: { id: String(req.params.id) },
        data: {
          status: parsed.status,
          ...(parsed.status === 'completed' ? { completedAt: new Date() } : {}),
          ...(parsed.actual_cost !== undefined ? { actualCost: parsed.actual_cost } : {}),
        },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Staff & Attendance
operationsRouter.get('/staff', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.staff.findMany({ where: { hostelId }, orderBy: { fullName: 'asc' } });
    res.json(
      rows.map((s) => ({
        id: s.id,
        hostel_id: s.hostelId,
        profile_id: s.profileId,
        staff_code: s.staffCode,
        full_name: s.fullName,
        role: s.role,
        designation: s.designation,
        phone: s.phone,
        email: s.email,
        shift_schedule: s.shiftSchedule,
        duty_area: s.dutyArea,
        joined_date: s.joinedDate,
        is_active: s.isActive,
        created_at: s.createdAt.toISOString(),
        updated_at: s.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/staff',
  requireRoles(['super_admin', 'hostel_admin'], 'body'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        id: z.string().uuid().optional(),
        hostel_id: z.string().uuid(),
        full_name: z.string().trim().min(2),
        role: z.string().min(2),
        designation: z.string().trim().min(2),
        phone: z.string().trim().min(6),
        email: z.string().email().nullable().optional(),
        shift_schedule: z.string().nullable().optional(),
        duty_area: z.string().nullable().optional(),
        joined_date: z.string().min(1),
        is_active: z.boolean().optional().default(true),
      });
      const parsed = schema.parse(req.body);
      const data = {
        hostelId: parsed.hostel_id,
        fullName: parsed.full_name,
        role: parsed.role,
        designation: parsed.designation,
        phone: parsed.phone,
        email: parsed.email || null,
        shiftSchedule: parsed.shift_schedule || null,
        dutyArea: parsed.duty_area || null,
        joinedDate: parsed.joined_date,
        isActive: parsed.is_active,
      };
      const row = parsed.id
        ? await prisma.staff.update({ where: { id: parsed.id }, data })
        : await prisma.staff.create({ data: { ...data, staffCode: generateCode('STF') } });
      res.status(parsed.id ? 200 : 201).json({ id: row.id });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get(
  '/staff-attendance',
  requireRoles(['super_admin', 'hostel_admin', 'warden'], 'query'),
  async (req, res, next) => {
    try {
      const hostelId = String(req.query.hostelId || '');
      const date = String(req.query.date || '');
      const rows = await prisma.staffAttendance.findMany({
        where: { hostelId, attendanceDate: date },
      });
      res.json(
        rows.map((a) => ({
          id: a.id,
          hostel_id: a.hostelId,
          staff_id: a.staffId,
          attendance_date: a.attendanceDate,
          status: a.status,
          check_in_time: a.checkInTime,
          check_out_time: a.checkOutTime,
          notes: a.notes,
          recorded_by: a.recordedBy,
          created_at: a.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/staff-attendance',
  requireRoles(['super_admin', 'hostel_admin', 'warden'], 'body'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        hostel_id: z.string().uuid(),
        staff_id: z.string().uuid(),
        attendance_date: z.string().min(1),
        status: z.enum(['present', 'absent', 'half_day', 'on_leave']),
        notes: z.string().optional(),
      });
      const parsed = schema.parse(req.body);
      await prisma.staffAttendance.upsert({
        where: {
          staffId_attendanceDate: {
            staffId: parsed.staff_id,
            attendanceDate: parsed.attendance_date,
          },
        },
        create: {
          hostelId: parsed.hostel_id,
          staffId: parsed.staff_id,
          attendanceDate: parsed.attendance_date,
          status: parsed.status,
          notes: parsed.notes || null,
          recordedBy: req.auth!.userId,
        },
        update: {
          status: parsed.status,
          notes: parsed.notes || null,
          recordedBy: req.auth!.userId,
        },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Announcements & Notifications
operationsRouter.get('/announcements', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.announcement.findMany({
      where: { hostelId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      rows.map((a) => ({
        id: a.id,
        hostel_id: a.hostelId,
        title: a.title,
        body: a.body,
        audience: a.audience,
        priority: a.priority,
        published_by: a.publishedBy,
        expires_at: a.expiresAt ? a.expiresAt.toISOString() : null,
        is_active: a.isActive,
        created_at: a.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/announcements',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'receptionist'], 'body'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        hostel_id: z.string().uuid(),
        title: z.string().trim().min(2),
        body: z.string().trim().min(2),
        audience: z.enum(['all', 'residents', 'staff']).default('all'),
        priority: z.enum(['normal', 'important', 'emergency']).default('normal'),
      });
      const parsed = schema.parse(req.body);
      const row = await prisma.announcement.create({
        data: {
          hostelId: parsed.hostel_id,
          title: parsed.title,
          body: parsed.body,
          audience: parsed.audience,
          priority: parsed.priority,
          publishedBy: req.auth!.userId,
          isActive: true,
        },
      });
      res.status(201).json({ id: row.id });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.notification.findMany({
      where: { userId: req.auth!.userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    res.json(
      rows.map((n) => ({
        id: n.id,
        hostel_id: n.hostelId,
        user_id: n.userId,
        channel: n.channel,
        category: n.category,
        title: n.title,
        message: n.message,
        link_url: n.linkUrl,
        is_read: n.isRead,
        created_at: n.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: String(req.params.id), userId: req.auth!.userId },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.auth!.userId, isRead: false },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Resident Self-Service Portal (Strictly isolated to req.auth.userId)
operationsRouter.get('/portal/me', requireAuth, async (req, res, next) => {
  try {
    const resident = await prisma.resident.findUnique({
      where: { profileId: req.auth!.userId },
    });
    if (!resident) {
      res.json({
        resident: null,
        allocation: null,
        invoices: [],
        payments: [],
        complaints: [],
        announcements: [],
      });
      return;
    }

    const [alloc, invoices, payments, complaints, announcements] = await Promise.all([
      prisma.roomAllocation.findFirst({
        where: { residentId: resident.id, status: 'active' },
        include: {
          room: { select: { id: true, roomNumber: true, roomType: true, buildingId: true, floorId: true } },
          bed: { select: { id: true, bedCode: true } },
        },
      }),
      prisma.invoice.findMany({
        where: { residentId: resident.id },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.findMany({
        where: { residentId: resident.id },
        include: { invoice: { select: { id: true, invoiceNumber: true } } },
        orderBy: { paidAt: 'desc' },
      }),
      prisma.complaint.findMany({
        where: { residentId: resident.id },
        include: { room: { select: { id: true, roomNumber: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.announcement.findMany({
        where: {
          hostelId: resident.hostelId,
          isActive: true,
          audience: { in: ['all', 'residents'] },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      resident: {
        id: resident.id,
        hostel_id: resident.hostelId,
        profile_id: resident.profileId,
        resident_code: resident.residentCode,
        full_name: resident.fullName,
        email: resident.email,
        phone: resident.phone,
        address: resident.address,
        guardian_name: resident.guardianName,
        guardian_contact: resident.guardianContact,
        emergency_contact: resident.emergencyContact,
        organization_or_college: resident.organizationOrCollege,
        joining_date: resident.joiningDate,
        monthly_rent: resident.monthlyRent,
        security_deposit: resident.securityDeposit,
        status: resident.status,
      },
      allocation: alloc
        ? {
            id: alloc.id,
            room_id: alloc.roomId,
            bed_id: alloc.bedId,
            start_date: alloc.startDate,
            room: { id: alloc.room.id, room_number: alloc.room.roomNumber, room_type: alloc.room.roomType },
            bed: { id: alloc.bed.id, bed_code: alloc.bed.bedCode },
          }
        : null,
      invoices: invoices.map((i) => ({
        id: i.id,
        invoice_number: i.invoiceNumber,
        due_date: i.dueDate,
        total_amount: i.totalAmount,
        balance_due: i.balanceDue,
        status: i.status,
      })),
      payments: payments.map((p) => ({
        id: p.id,
        payment_number: p.paymentNumber,
        payment_method: p.paymentMethod,
        paid_at: p.paidAt.toISOString(),
        amount: p.amount,
        invoice: p.invoice ? { id: p.invoice.id, invoice_number: p.invoice.invoiceNumber } : undefined,
      })),
      complaints: complaints.map((c) => ({
        id: c.id,
        ticket_number: c.ticketNumber,
        title: c.title,
        category: c.category,
        status: c.status,
        resolution_notes: c.resolutionNotes,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        priority: a.priority,
        created_at: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

operationsRouter.patch('/portal/me', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      phone: z.string().trim().min(6),
      address: z.string().trim().default(''),
      emergency_contact: z.string().trim().default(''),
    });
    const parsed = schema.parse(req.body);
    if (!req.auth!.residentId) {
      throw new HttpError(404, 'No resident profile linked to your account.');
    }
    await prisma.resident.update({
      where: { id: req.auth!.residentId },
      data: {
        phone: parsed.phone,
        address: parsed.address || null,
        emergencyContact: parsed.emergency_contact || null,
      },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Check-In / Check-Out Allocations Report Query
operationsRouter.get(
  '/allocations',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'accountant', 'receptionist'], 'query'),
  async (req, res, next) => {
    try {
      const hostelId = String(req.query.hostelId || '');
      const rows = await prisma.roomAllocation.findMany({
        where: { hostelId },
        include: {
          resident: { select: { fullName: true, residentCode: true } },
          room: { select: { roomNumber: true } },
          bed: { select: { bedCode: true } },
        },
        orderBy: { startDate: 'desc' },
      });
      res.json(
        rows.map((a) => ({
          id: a.id,
          start_date: a.startDate,
          end_date: a.endDate,
          status: a.status,
          resident: { full_name: a.resident.fullName, resident_code: a.resident.residentCode },
          room: { room_number: a.room.roomNumber },
          bed: { bed_code: a.bed.bedCode },
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

// Settings & System Backup / Integrity
operationsRouter.get('/settings', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const rows = await prisma.setting.findMany({ where: { hostelId } });
    res.json(
      rows.map((s) => ({
        id: s.id,
        hostel_id: s.hostelId,
        key: s.key,
        value: parseJsonObject(s.valueJson),
        updated_by: s.updatedBy,
        updated_at: s.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/settings',
  requireRoles(['super_admin', 'hostel_admin'], 'body'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        hostel_id: z.string().uuid(),
        key: z.string().trim().min(1),
        value: z.record(z.string(), z.unknown()),
      });
      const parsed = schema.parse(req.body);
      await prisma.setting.upsert({
        where: { hostelId_key: { hostelId: parsed.hostel_id, key: parsed.key } },
        create: {
          hostelId: parsed.hostel_id,
          key: parsed.key,
          valueJson: JSON.stringify(parsed.value),
          updatedBy: req.auth!.userId,
        },
        update: {
          valueJson: JSON.stringify(parsed.value),
          updatedBy: req.auth!.userId,
        },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get(
  '/system/backups',
  requireRoles(['super_admin', 'hostel_admin']),
  async (_req, res, next) => {
    try {
      res.json(listBackups());
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/system/backups',
  requireRoles(['super_admin', 'hostel_admin']),
  async (req, res, next) => {
    try {
      const entry = await createDatabaseBackup('manual');
      await prisma.auditLog.create({
        data: {
          actorId: req.auth!.userId,
          actorRole: req.auth!.roles[0],
          action: 'manual_backup_created',
          entityType: 'system',
          entityId: entry.filename,
          metadataJson: JSON.stringify(entry),
        },
      });
      res.status(201).json(entry);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get(
  '/system/integrity',
  requireRoles(['super_admin', 'hostel_admin']),
  async (_req, res, next) => {
    try {
      res.json(await runDatabaseIntegrityCheck());
    } catch (err) {
      next(err);
    }
  }
);
