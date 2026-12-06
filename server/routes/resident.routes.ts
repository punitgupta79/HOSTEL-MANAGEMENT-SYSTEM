import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { HttpError, requireAuth, requireRoles } from '../middleware/auth.js';
import { generateCode, mapResident, parseJsonObject } from '../utils/serializers.js';

export const residentRouter = Router();
residentRouter.use(requireAuth);

const RESIDENT_VIEW_ROLES = ['super_admin', 'hostel_admin', 'warden', 'accountant', 'receptionist'];
const RESIDENT_MANAGE_ROLES = ['super_admin', 'hostel_admin', 'warden', 'receptionist'];

const residentUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  hostel_id: z.string().uuid(),
  full_name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6),
  date_of_birth: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  guardian_name: z.string().nullable().optional(),
  guardian_contact: z.string().nullable().optional(),
  emergency_contact: z.string().nullable().optional(),
  identity_doc_type: z.string().nullable().optional(),
  identity_doc_number_masked: z.string().nullable().optional(),
  organization_or_college: z.string().nullable().optional(),
  joining_date: z.string().nullable().optional(),
  monthly_rent: z.coerce.number().min(0).default(0),
  security_deposit: z.coerce.number().min(0).default(0),
  agreement_start: z.string().nullable().optional(),
  agreement_end: z.string().nullable().optional(),
  agreement_notes: z.string().nullable().optional(),
  status: z.enum(['pending', 'verified', 'active', 'checked_out', 'suspended']).optional(),
});

const allocateSchema = z.object({
  hostelId: z.string().uuid(),
  residentId: z.string().uuid(),
  bedId: z.string().uuid(),
  startDate: z.string().min(1),
  expectedCheckoutDate: z.string().nullable().optional(),
  monthlyRent: z.coerce.number().min(0).nullable().optional(),
});

const transferSchema = z.object({
  residentId: z.string().uuid(),
  newBedId: z.string().uuid(),
  transferDate: z.string().min(1),
  reason: z.string().optional(),
});

const checkoutSchema = z.object({
  residentId: z.string().uuid(),
  checkoutDate: z.string().min(1),
  notes: z.string().optional(),
});

const applicationSchema = z.object({
  hostel_id: z.string().uuid(),
  applicant_name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6),
  date_of_birth: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  guardian_name: z.string().nullable().optional(),
  guardian_contact: z.string().nullable().optional(),
  emergency_contact: z.string().nullable().optional(),
  organization_or_college: z.string().nullable().optional(),
  preferred_room_type: z.string().nullable().optional(),
  preferred_bed_id: z.string().uuid().nullable().optional(),
  expected_move_in_date: z.string().min(1),
  monthly_rent_agreed: z.coerce.number().min(0).default(0),
  security_deposit_agreed: z.coerce.number().min(0).default(0),
});

const approveAppSchema = z.object({
  bedId: z.string().uuid(),
  expectedMoveIn: z.string().optional(),
});

// List Residents
residentRouter.get('/residents', requireRoles(RESIDENT_VIEW_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');

    const [residents, allocs] = await Promise.all([
      prisma.resident.findMany({ where: { hostelId }, orderBy: { createdAt: 'desc' } }),
      prisma.roomAllocation.findMany({
        where: { hostelId, status: 'active' },
        include: {
          room: { select: { id: true, roomNumber: true, roomType: true, buildingId: true, floorId: true } },
          bed: { select: { id: true, bedCode: true } },
        },
      }),
    ]);

    const allocMap = new Map(allocs.map((a) => [a.residentId, a]));

    res.json(
      residents.map((r) => {
        const a = allocMap.get(r.id);
        return {
          ...mapResident(r),
          active_allocation: a
            ? {
                id: a.id,
                hostel_id: a.hostelId,
                resident_id: a.residentId,
                room_id: a.roomId,
                bed_id: a.bedId,
                start_date: a.startDate,
                end_date: a.endDate,
                expected_checkout_date: a.expectedCheckoutDate,
                monthly_rent: a.monthlyRent,
                is_primary: a.isPrimary,
                status: a.status,
                transfer_reason: a.transferReason,
                allocated_by: a.allocatedBy,
                checked_out_by: a.checkedOutBy,
                created_at: a.createdAt.toISOString(),
                updated_at: a.updatedAt.toISOString(),
                room: {
                  id: a.room.id,
                  room_number: a.room.roomNumber,
                  room_type: a.room.roomType,
                  building_id: a.room.buildingId,
                  floor_id: a.room.floorId,
                },
                bed: {
                  id: a.bed.id,
                  bed_code: a.bed.bedCode,
                },
              }
            : null,
        };
      })
    );
  } catch (err) {
    next(err);
  }
});

// Create or Update Resident
residentRouter.post('/residents', requireRoles(RESIDENT_MANAGE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = residentUpsertSchema.parse(req.body);
    const data = {
      hostelId: parsed.hostel_id,
      fullName: parsed.full_name,
      email: parsed.email.toLowerCase(),
      phone: parsed.phone,
      dateOfBirth: parsed.date_of_birth || null,
      address: parsed.address || null,
      guardianName: parsed.guardian_name || null,
      guardianContact: parsed.guardian_contact || null,
      emergencyContact: parsed.emergency_contact || null,
      identityDocType: parsed.identity_doc_type || null,
      identityDocNumberMasked: parsed.identity_doc_number_masked || null,
      organizationOrCollege: parsed.organization_or_college || null,
      joiningDate: parsed.joining_date || null,
      monthlyRent: parsed.monthly_rent,
      securityDeposit: parsed.security_deposit,
      agreementStart: parsed.agreement_start || null,
      agreementEnd: parsed.agreement_end || null,
      agreementNotes: parsed.agreement_notes || null,
      ...(parsed.status ? { status: parsed.status } : {}),
    };

    const row = parsed.id
      ? await prisma.resident.update({ where: { id: parsed.id }, data })
      : await prisma.resident.create({
          data: {
            ...data,
            residentCode: generateCode('RES'),
            status: parsed.status ?? 'pending',
          },
        });

    res.status(parsed.id ? 200 : 201).json(mapResident(row));
  } catch (err) {
    next(err);
  }
});

// Verify Resident
residentRouter.post(
  '/residents/:id/verify',
  requireRoles(RESIDENT_MANAGE_ROLES),
  async (req, res, next) => {
    try {
      const residentId = String(req.params.id);
      const updated = await prisma.resident.update({
        where: { id: residentId },
        data: {
          status: 'verified',
          verifiedBy: req.auth!.userId,
          verifiedAt: new Date(),
        },
      });
      res.json(mapResident(updated));
    } catch (err) {
      next(err);
    }
  }
);

// Resident Documents & History
residentRouter.get(
  '/residents/:id/documents',
  requireRoles([...RESIDENT_MANAGE_ROLES, 'resident']),
  async (req, res, next) => {
    try {
      const residentId = String(req.params.id);
      if (req.auth!.roles.every((r) => r === 'resident') && req.auth!.residentId !== residentId) {
        throw new HttpError(403, 'Residents can only view their own documents.');
      }
      const docs = await prisma.residentDocument.findMany({
        where: { residentId },
        orderBy: { createdAt: 'desc' },
      });
      res.json(
        docs.map((d) => ({
          id: d.id,
          hostel_id: d.hostelId,
          resident_id: d.residentId,
          document_type: d.documentType,
          file_name: d.fileName,
          storage_path: d.storagePath,
          mime_type: d.mimeType,
          file_size_bytes: d.fileSizeBytes,
          verified: d.verified,
          uploaded_by: d.uploadedBy,
          created_at: d.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

residentRouter.get(
  '/residents/:id/history',
  requireRoles(RESIDENT_VIEW_ROLES),
  async (req, res, next) => {
    try {
      const residentId = String(req.params.id);
      const [allocs, logs] = await Promise.all([
        prisma.roomAllocation.findMany({
          where: { residentId },
          include: {
            room: { select: { id: true, roomNumber: true, roomType: true, buildingId: true, floorId: true } },
            bed: { select: { id: true, bedCode: true } },
          },
          orderBy: { startDate: 'desc' },
        }),
        prisma.auditLog.findMany({
          where: { entityId: residentId },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
      ]);

      res.json({
        allocations: allocs.map((a) => ({
          id: a.id,
          hostel_id: a.hostelId,
          resident_id: a.residentId,
          room_id: a.roomId,
          bed_id: a.bedId,
          start_date: a.startDate,
          end_date: a.endDate,
          expected_checkout_date: a.expectedCheckoutDate,
          monthly_rent: a.monthlyRent,
          is_primary: a.isPrimary,
          status: a.status,
          transfer_reason: a.transferReason,
          created_at: a.createdAt.toISOString(),
          updated_at: a.updatedAt.toISOString(),
          room: {
            id: a.room.id,
            room_number: a.room.roomNumber,
            room_type: a.room.roomType,
            building_id: a.room.buildingId,
            floor_id: a.room.floorId,
          },
          bed: { id: a.bed.id, bed_code: a.bed.bedCode },
        })),
        auditLogs: logs.map((l) => ({
          id: l.id,
          hostel_id: l.hostelId,
          actor_id: l.actorId,
          actor_role: l.actorRole,
          action: l.action,
          entity_type: l.entityType,
          entity_id: l.entityId,
          metadata: parseJsonObject(l.metadataJson),
          created_at: l.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Transaction-Safe Bed Allocation
residentRouter.post(
  '/allocations/allocate',
  requireRoles(RESIDENT_MANAGE_ROLES, 'body'),
  async (req, res, next) => {
    try {
      const parsed = allocateSchema.parse(req.body);
      const allocationId = await prisma.$transaction(async (tx) => {
        const resident = await tx.resident.findUnique({ where: { id: parsed.residentId } });
        if (!resident || resident.hostelId !== parsed.hostelId) {
          throw new HttpError(404, 'Resident not found in hostel.');
        }

        const bed = await tx.bed.findUnique({
          where: { id: parsed.bedId },
          include: { room: true },
        });
        if (!bed || bed.hostelId !== parsed.hostelId) {
          throw new HttpError(404, 'Bed not found in hostel.');
        }
        if (bed.operationalStatus !== 'operational' || bed.room.operationalStatus !== 'operational') {
          throw new HttpError(409, 'Selected bed or room is unavailable for allocation.');
        }

        const bedOccupied = await tx.roomAllocation.findFirst({
          where: { bedId: parsed.bedId, status: 'active' },
        });
        if (bedOccupied) {
          throw new HttpError(409, 'Selected bed already has an active allocation.');
        }

        const residentActive = await tx.roomAllocation.findFirst({
          where: { residentId: parsed.residentId, status: 'active', isPrimary: true },
        });
        if (residentActive) {
          throw new HttpError(409, 'Resident already holds an active primary bed allocation.');
        }

        const activeInRoom = await tx.roomAllocation.count({
          where: { roomId: bed.roomId, status: 'active' },
        });
        if (activeInRoom + 1 > bed.room.capacity) {
          throw new HttpError(409, `Room capacity (${bed.room.capacity}) exceeded.`);
        }

        const rent = parsed.monthlyRent ?? bed.monthlyRentOverride ?? bed.room.monthlyRent;

        const alloc = await tx.roomAllocation.create({
          data: {
            hostelId: parsed.hostelId,
            residentId: parsed.residentId,
            roomId: bed.roomId,
            bedId: parsed.bedId,
            startDate: parsed.startDate,
            expectedCheckoutDate: parsed.expectedCheckoutDate || null,
            monthlyRent: rent,
            isPrimary: true,
            status: 'active',
            allocatedBy: req.auth!.userId,
          },
        });

        await tx.resident.update({
          where: { id: parsed.residentId },
          data: {
            status: 'active',
            joiningDate: resident.joiningDate || parsed.startDate,
            monthlyRent: rent,
          },
        });

        await tx.booking.updateMany({
          where: { bedId: parsed.bedId, status: 'confirmed' },
          data: { status: 'checked_in', residentId: parsed.residentId },
        });

        await tx.auditLog.create({
          data: {
            hostelId: parsed.hostelId,
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'bed_allocated',
            entityType: 'room_allocation',
            entityId: alloc.id,
            metadataJson: JSON.stringify({
              resident_id: parsed.residentId,
              bed_id: parsed.bedId,
              room_id: bed.roomId,
            }),
          },
        });

        return alloc.id;
      });

      res.status(201).json({ id: allocationId });
    } catch (err) {
      next(err);
    }
  }
);

// Transaction-Safe Bed Transfer
residentRouter.post(
  '/allocations/transfer',
  requireRoles(RESIDENT_MANAGE_ROLES),
  async (req, res, next) => {
    try {
      const parsed = transferSchema.parse(req.body);
      const newAllocationId = await prisma.$transaction(async (tx) => {
        const current = await tx.roomAllocation.findFirst({
          where: { residentId: parsed.residentId, status: 'active', isPrimary: true },
        });
        if (!current) {
          throw new HttpError(400, 'Resident has no active primary allocation to transfer.');
        }

        const newBed = await tx.bed.findUnique({
          where: { id: parsed.newBedId },
          include: { room: true },
        });
        if (!newBed || newBed.hostelId !== current.hostelId) {
          throw new HttpError(404, 'Target bed not found in same hostel.');
        }
        if (newBed.operationalStatus !== 'operational' || newBed.room.operationalStatus !== 'operational') {
          throw new HttpError(409, 'Target bed or room is unavailable.');
        }

        const occupied = await tx.roomAllocation.findFirst({
          where: { bedId: parsed.newBedId, status: 'active' },
        });
        if (occupied) {
          throw new HttpError(409, 'Target bed is already occupied.');
        }

        const activeInTargetRoom = await tx.roomAllocation.count({
          where: { roomId: newBed.roomId, status: 'active' },
        });
        if (newBed.roomId !== current.roomId && activeInTargetRoom + 1 > newBed.room.capacity) {
          throw new HttpError(409, 'Target room capacity exceeded.');
        }

        await tx.roomAllocation.update({
          where: { id: current.id },
          data: {
            status: 'transferred',
            endDate: parsed.transferDate >= current.startDate ? parsed.transferDate : current.startDate,
            transferReason: parsed.reason || null,
          },
        });

        const nextAlloc = await tx.roomAllocation.create({
          data: {
            hostelId: current.hostelId,
            residentId: parsed.residentId,
            roomId: newBed.roomId,
            bedId: parsed.newBedId,
            startDate: parsed.transferDate,
            expectedCheckoutDate: current.expectedCheckoutDate,
            monthlyRent: newBed.monthlyRentOverride ?? newBed.room.monthlyRent,
            isPrimary: true,
            status: 'active',
            transferReason: parsed.reason || null,
            allocatedBy: req.auth!.userId,
          },
        });

        await tx.auditLog.create({
          data: {
            hostelId: current.hostelId,
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'resident_transferred',
            entityType: 'room_allocation',
            entityId: nextAlloc.id,
            metadataJson: JSON.stringify({
              from_bed_id: current.bedId,
              to_bed_id: parsed.newBedId,
              reason: parsed.reason,
            }),
          },
        });

        return nextAlloc.id;
      });

      res.json({ id: newAllocationId });
    } catch (err) {
      next(err);
    }
  }
);

// Transaction-Safe Checkout
residentRouter.post(
  '/allocations/checkout',
  requireRoles(RESIDENT_MANAGE_ROLES),
  async (req, res, next) => {
    try {
      const parsed = checkoutSchema.parse(req.body);
      await prisma.$transaction(async (tx) => {
        const resident = await tx.resident.findUnique({ where: { id: parsed.residentId } });
        if (!resident) throw new HttpError(404, 'Resident not found.');

        const activeAllocs = await tx.roomAllocation.findMany({
          where: { residentId: parsed.residentId, status: 'active' },
        });
        for (const alloc of activeAllocs) {
          await tx.roomAllocation.update({
            where: { id: alloc.id },
            data: {
              status: 'checked_out',
              endDate: parsed.checkoutDate >= alloc.startDate ? parsed.checkoutDate : alloc.startDate,
              checkedOutBy: req.auth!.userId,
            },
          });
        }

        await tx.resident.update({
          where: { id: parsed.residentId },
          data: { status: 'checked_out' },
        });

        await tx.booking.updateMany({
          where: { residentId: parsed.residentId, status: { in: ['pending', 'confirmed'] } },
          data: { status: 'cancelled' },
        });

        await tx.auditLog.create({
          data: {
            hostelId: resident.hostelId,
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'resident_checked_out',
            entityType: 'resident',
            entityId: parsed.residentId,
            metadataJson: JSON.stringify({ checkout_date: parsed.checkoutDate, notes: parsed.notes }),
          },
        });
      });

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Applications & Bookings
residentRouter.get('/applications', requireRoles(RESIDENT_MANAGE_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');
    const rows = await prisma.application.findMany({
      where: { hostelId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      rows.map((a) => ({
        id: a.id,
        hostel_id: a.hostelId,
        application_number: a.applicationNumber,
        applicant_name: a.applicantName,
        email: a.email,
        phone: a.phone,
        date_of_birth: a.dateOfBirth,
        address: a.address,
        guardian_name: a.guardianName,
        guardian_contact: a.guardianContact,
        emergency_contact: a.emergencyContact,
        organization_or_college: a.organizationOrCollege,
        preferred_room_type: a.preferredRoomType,
        preferred_bed_id: a.preferredBedId,
        expected_move_in_date: a.expectedMoveInDate,
        monthly_rent_agreed: a.monthlyRentAgreed,
        security_deposit_agreed: a.securityDepositAgreed,
        document_storage_path: a.documentStoragePath,
        status: a.status,
        rejection_reason: a.rejectionReason,
        reviewed_by: a.reviewedBy,
        reviewed_at: a.reviewedAt ? a.reviewedAt.toISOString() : null,
        created_at: a.createdAt.toISOString(),
        updated_at: a.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

residentRouter.post('/applications', requireRoles(RESIDENT_MANAGE_ROLES, 'body'), async (req, res, next) => {
  try {
    const parsed = applicationSchema.parse(req.body);
    const created = await prisma.application.create({
      data: {
        hostelId: parsed.hostel_id,
        applicationNumber: generateCode('APP'),
        applicantName: parsed.applicant_name,
        email: parsed.email.toLowerCase(),
        phone: parsed.phone,
        dateOfBirth: parsed.date_of_birth || null,
        address: parsed.address || null,
        guardianName: parsed.guardian_name || null,
        guardianContact: parsed.guardian_contact || null,
        emergencyContact: parsed.emergency_contact || null,
        organizationOrCollege: parsed.organization_or_college || null,
        preferredRoomType: parsed.preferred_room_type || null,
        preferredBedId: parsed.preferred_bed_id || null,
        expectedMoveInDate: parsed.expected_move_in_date,
        monthlyRentAgreed: parsed.monthly_rent_agreed,
        securityDepositAgreed: parsed.security_deposit_agreed,
        status: 'submitted',
      },
    });
    res.status(201).json({ id: created.id, application_number: created.applicationNumber });
  } catch (err) {
    next(err);
  }
});

residentRouter.patch(
  '/applications/:id/status',
  requireRoles(RESIDENT_MANAGE_ROLES),
  async (req, res, next) => {
    try {
      const schema = z.object({
        status: z.enum([
          'submitted',
          'verification',
          'approved',
          'rejected',
          'waitlisted',
          'booking_confirmed',
          'checked_in',
          'cancelled',
        ]),
        rejection_reason: z.string().nullable().optional(),
      });
      const parsed = schema.parse(req.body);
      if (parsed.status === 'approved' && !req.auth!.roles.some((r) => ['super_admin', 'hostel_admin'].includes(r))) {
        throw new HttpError(403, 'Only authorized administrators can approve admissions.');
      }

      await prisma.application.update({
        where: { id: String(req.params.id) },
        data: {
          status: parsed.status,
          rejectionReason: parsed.rejection_reason || null,
          reviewedBy: req.auth!.userId,
          reviewedAt: new Date(),
        },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

residentRouter.post(
  '/applications/:id/approve',
  requireRoles(['super_admin', 'hostel_admin']),
  async (req, res, next) => {
    try {
      const parsed = approveAppSchema.parse(req.body);
      const appId = String(req.params.id);

      const bookingId = await prisma.$transaction(async (tx) => {
        const app = await tx.application.findUnique({ where: { id: appId } });
        if (!app) throw new HttpError(404, 'Application not found.');
        if (!['submitted', 'verification', 'waitlisted', 'approved'].includes(app.status)) {
          throw new HttpError(409, `Application in status ${app.status} cannot be approved.`);
        }

        const bed = await tx.bed.findUnique({ where: { id: parsed.bedId } });
        if (!bed || bed.hostelId !== app.hostelId || bed.operationalStatus !== 'operational') {
          throw new HttpError(409, 'Selected bed is unavailable.');
        }

        const occupied = await tx.roomAllocation.findFirst({
          where: { bedId: parsed.bedId, status: 'active' },
        });
        if (occupied) throw new HttpError(409, 'Selected bed is already occupied.');

        const confirmedBooking = await tx.booking.findFirst({
          where: { bedId: parsed.bedId, status: 'confirmed' },
        });
        if (confirmedBooking) throw new HttpError(409, 'Selected bed already has a confirmed booking.');

        await tx.application.update({
          where: { id: app.id },
          data: {
            status: 'booking_confirmed',
            preferredBedId: parsed.bedId,
            reviewedBy: req.auth!.userId,
            reviewedAt: new Date(),
          },
        });

        const booking = await tx.booking.create({
          data: {
            hostelId: app.hostelId,
            applicationId: app.id,
            bedId: parsed.bedId,
            checkInScheduledDate: parsed.expectedMoveIn || app.expectedMoveInDate,
            bookingAmount: app.securityDepositAgreed,
            status: 'confirmed',
            createdBy: req.auth!.userId,
          },
        });

        await tx.auditLog.create({
          data: {
            hostelId: app.hostelId,
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'application_approved',
            entityType: 'application',
            entityId: app.id,
            metadataJson: JSON.stringify({ booking_id: booking.id, bed_id: parsed.bedId }),
          },
        });

        return booking.id;
      });

      res.status(201).json({ bookingId });
    } catch (err) {
      next(err);
    }
  }
);

residentRouter.get('/bookings', requireRoles(RESIDENT_MANAGE_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');
    const rows = await prisma.booking.findMany({
      where: { hostelId },
      include: {
        bed: { select: { id: true, bedCode: true, roomId: true } },
        resident: { select: { id: true, fullName: true, residentCode: true } },
      },
      orderBy: { checkInScheduledDate: 'asc' },
    });
    res.json(
      rows.map((b) => ({
        id: b.id,
        hostel_id: b.hostelId,
        application_id: b.applicationId,
        resident_id: b.residentId,
        bed_id: b.bedId,
        check_in_scheduled_date: b.checkInScheduledDate,
        check_out_expected_date: b.checkOutExpectedDate,
        booking_amount: b.bookingAmount,
        status: b.status,
        notes: b.notes,
        created_by: b.createdBy,
        created_at: b.createdAt.toISOString(),
        updated_at: b.updatedAt.toISOString(),
        bed: { id: b.bed.id, bed_code: b.bed.bedCode, room_id: b.bed.roomId },
        resident: b.resident
          ? { id: b.resident.id, full_name: b.resident.fullName, resident_code: b.resident.residentCode }
          : undefined,
      }))
    );
  } catch (err) {
    next(err);
  }
});

residentRouter.post(
  '/bookings/:id/cancel',
  requireRoles(RESIDENT_MANAGE_ROLES),
  async (req, res, next) => {
    try {
      await prisma.booking.update({
        where: { id: String(req.params.id) },
        data: { status: 'cancelled' },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);
