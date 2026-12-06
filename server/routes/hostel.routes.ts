import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { HttpError, requireAuth, requireRoles } from '../middleware/auth.js';
import {
  mapBed,
  mapBuilding,
  mapFloor,
  mapHostel,
  mapRoom,
} from '../utils/serializers.js';

export const hostelRouter = Router();
hostelRouter.use(requireAuth);

const STAFF_ROLES = [
  'super_admin',
  'hostel_admin',
  'warden',
  'accountant',
  'receptionist',
  'maintenance_staff',
];

const hostelSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2),
  code: z.string().trim().min(2).max(12),
  address: z.string().trim().min(3),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  postal_code: z.string().trim().min(3),
  phone: z.string().trim().nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  total_capacity: z.coerce.number().int().min(0),
  is_active: z.boolean().optional().default(true),
});

const buildingSchema = z.object({
  id: z.string().uuid().optional(),
  hostel_id: z.string().uuid(),
  name: z.string().trim().min(2),
  code: z.string().trim().min(1).max(10),
  gender_policy: z.enum(['male', 'female', 'co_ed']),
  floors_count: z.coerce.number().int().min(1).max(40),
  is_active: z.boolean().optional().default(true),
});

const floorSchema = z.object({
  hostel_id: z.string().uuid(),
  building_id: z.string().uuid(),
  floor_number: z.coerce.number().int().min(0).max(50),
  label: z.string().trim().min(1),
  is_active: z.boolean().optional().default(true),
});

const roomSchema = z.object({
  id: z.string().uuid().optional(),
  hostel_id: z.string().uuid(),
  building_id: z.string().uuid(),
  floor_id: z.string().uuid(),
  room_number: z.string().trim().min(1),
  room_type: z.string().trim().min(1),
  capacity: z.coerce.number().int().min(1).max(24),
  monthly_rent: z.coerce.number().min(0),
  security_deposit: z.coerce.number().min(0),
  facilities: z.array(z.string()).default([]),
  operational_status: z.enum(['operational', 'maintenance', 'inactive']).default('operational'),
  notes: z.string().nullable().optional(),
  autoCreateBeds: z.boolean().optional().default(true),
});

const bedCreateSchema = z.object({
  hostel_id: z.string().uuid(),
  room_id: z.string().uuid(),
  bed_code: z.string().trim().min(1),
  monthly_rent_override: z.coerce.number().min(0).nullable().optional(),
});

const bedStatusSchema = z.object({
  operational_status: z.enum(['operational', 'maintenance', 'inactive']),
});

// Hostels
hostelRouter.get('/hostels', requireRoles(STAFF_ROLES), async (_req, res, next) => {
  try {
    const rows = await prisma.hostel.findMany({ orderBy: { name: 'asc' } });
    res.json(rows.map(mapHostel));
  } catch (err) {
    next(err);
  }
});

hostelRouter.post('/hostels', requireRoles(['super_admin']), async (req, res, next) => {
  try {
    const parsed = hostelSchema.parse(req.body);
    const data = {
      name: parsed.name,
      code: parsed.code.toUpperCase(),
      address: parsed.address,
      city: parsed.city,
      state: parsed.state,
      postalCode: parsed.postal_code,
      phone: parsed.phone || null,
      email: parsed.email || null,
      totalCapacity: parsed.total_capacity,
      isActive: parsed.is_active,
    };

    const row = parsed.id
      ? await prisma.hostel.update({ where: { id: parsed.id }, data })
      : await prisma.hostel.create({ data });

    res.status(parsed.id ? 200 : 201).json(mapHostel(row));
  } catch (err) {
    next(err);
  }
});

// Buildings
hostelRouter.get('/buildings', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');
    const rows = await prisma.building.findMany({
      where: { hostelId },
      orderBy: { name: 'asc' },
    });
    res.json(rows.map(mapBuilding));
  } catch (err) {
    next(err);
  }
});

hostelRouter.post(
  '/buildings',
  requireRoles(['super_admin', 'hostel_admin'], 'body'),
  async (req, res, next) => {
    try {
      const parsed = buildingSchema.parse(req.body);
      const data = {
        hostelId: parsed.hostel_id,
        name: parsed.name,
        code: parsed.code.toUpperCase(),
        genderPolicy: parsed.gender_policy,
        floorsCount: parsed.floors_count,
        isActive: parsed.is_active,
      };
      const row = parsed.id
        ? await prisma.building.update({ where: { id: parsed.id }, data })
        : await prisma.building.create({ data });
      res.status(parsed.id ? 200 : 201).json(mapBuilding(row));
    } catch (err) {
      next(err);
    }
  }
);

// Floors
hostelRouter.get('/floors', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    const buildingId = req.query.buildingId ? String(req.query.buildingId) : undefined;
    if (!hostelId) throw new HttpError(400, 'hostelId is required');
    const rows = await prisma.floor.findMany({
      where: { hostelId, ...(buildingId ? { buildingId } : {}) },
      orderBy: { floorNumber: 'asc' },
    });
    res.json(rows.map(mapFloor));
  } catch (err) {
    next(err);
  }
});

hostelRouter.post(
  '/floors',
  requireRoles(['super_admin', 'hostel_admin'], 'body'),
  async (req, res, next) => {
    try {
      const parsed = floorSchema.parse(req.body);
      const row = await prisma.floor.create({
        data: {
          hostelId: parsed.hostel_id,
          buildingId: parsed.building_id,
          floorNumber: parsed.floor_number,
          label: parsed.label,
          isActive: parsed.is_active,
        },
      });
      res.status(201).json(mapFloor(row));
    } catch (err) {
      next(err);
    }
  }
);

// Rooms & Derived Bed Occupancy
hostelRouter.get('/rooms', requireRoles(STAFF_ROLES, 'query'), async (req, res, next) => {
  try {
    const hostelId = String(req.query.hostelId || '');
    if (!hostelId) throw new HttpError(400, 'hostelId is required');

    const [rooms, beds, activeAllocs] = await Promise.all([
      prisma.room.findMany({
        where: { hostelId },
        include: {
          building: { select: { id: true, name: true, code: true } },
          floor: { select: { id: true, floorNumber: true, label: true } },
        },
        orderBy: { roomNumber: 'asc' },
      }),
      prisma.bed.findMany({ where: { hostelId }, orderBy: { bedCode: 'asc' } }),
      prisma.roomAllocation.findMany({
        where: { hostelId, status: 'active' },
        include: { resident: { select: { id: true, fullName: true } } },
      }),
    ]);

    const allocByBed = new Map(activeAllocs.map((a) => [a.bedId, a]));
    const bedsByRoom = new Map<string, ReturnType<typeof mapBed>[]>();

    for (const r of rooms) bedsByRoom.set(r.id, []);

    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    for (const rawBed of beds) {
      const parent = roomMap.get(rawBed.roomId);
      if (!parent) continue;
      const activeAlloc = allocByBed.get(rawBed.id);
      let derived_status = 'available';
      if (rawBed.operationalStatus === 'inactive' || parent.operationalStatus === 'inactive') {
        derived_status = 'inactive';
      } else if (rawBed.operationalStatus === 'maintenance' || parent.operationalStatus === 'maintenance') {
        derived_status = 'maintenance';
      } else if (activeAlloc) {
        derived_status = 'occupied';
      }

      bedsByRoom.get(rawBed.roomId)?.push({
        ...mapBed(rawBed),
        derived_status,
        active_resident_id: activeAlloc?.residentId ?? null,
        active_resident_name: activeAlloc?.resident.fullName ?? null,
      } as ReturnType<typeof mapBed>);
    }

    const result = rooms.map((r) => {
      const roomBeds = (bedsByRoom.get(r.id) ?? []) as (ReturnType<typeof mapBed> & {
        derived_status?: string;
      })[];
      const opBeds = roomBeds.filter((b) => b.derived_status !== 'inactive' && b.derived_status !== 'maintenance');
      const occupied = opBeds.filter((b) => b.derived_status === 'occupied').length;
      const available = opBeds.filter((b) => b.derived_status === 'available').length;

      let derived_status = 'available';
      if (r.operationalStatus === 'inactive') derived_status = 'inactive';
      else if (r.operationalStatus === 'maintenance') derived_status = 'maintenance';
      else if (occupied > 0 && available > 0) derived_status = 'partially_occupied';
      else if (occupied > 0 && available === 0) derived_status = 'full';
      else if (opBeds.length === 0 && roomBeds.length > 0) derived_status = 'maintenance';

      return {
        ...mapRoom(r),
        building: r.building,
        floor: { id: r.floor.id, floor_number: r.floor.floorNumber, label: r.floor.label },
        beds: roomBeds,
        occupied_beds: r.operationalStatus === 'operational' ? occupied : 0,
        available_beds: r.operationalStatus === 'operational' ? available : 0,
        derived_status,
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

hostelRouter.post(
  '/rooms',
  requireRoles(['super_admin', 'hostel_admin', 'warden'], 'body'),
  async (req, res, next) => {
    try {
      const parsed = roomSchema.parse(req.body);
      const saved = await prisma.$transaction(async (tx) => {
        const data = {
          hostelId: parsed.hostel_id,
          buildingId: parsed.building_id,
          floorId: parsed.floor_id,
          roomNumber: parsed.room_number,
          roomType: parsed.room_type,
          capacity: parsed.capacity,
          monthlyRent: parsed.monthly_rent,
          securityDeposit: parsed.security_deposit,
          facilitiesJson: JSON.stringify(parsed.facilities),
          operationalStatus: parsed.operational_status,
          notes: parsed.notes || null,
        };

        if (parsed.id) {
          const activeBeds = await tx.bed.count({
            where: { roomId: parsed.id, operationalStatus: { not: 'inactive' } },
          });
          if (parsed.capacity < activeBeds) {
            throw new HttpError(409, `Capacity cannot be less than active bed slots (${activeBeds}).`);
          }
          return tx.room.update({ where: { id: parsed.id }, data });
        }

        const room = await tx.room.create({ data });
        if (parsed.autoCreateBeds) {
          for (let idx = 1; idx <= parsed.capacity; idx++) {
            await tx.bed.create({
              data: {
                hostelId: parsed.hostel_id,
                roomId: room.id,
                bedCode: `${parsed.room_number}-B${idx}`,
                operationalStatus: 'operational',
              },
            });
          }
        }
        return room;
      });

      res.status(parsed.id ? 200 : 201).json(mapRoom(saved));
    } catch (err) {
      next(err);
    }
  }
);

hostelRouter.post(
  '/beds',
  requireRoles(['super_admin', 'hostel_admin', 'warden'], 'body'),
  async (req, res, next) => {
    try {
      const parsed = bedCreateSchema.parse(req.body);
      const created = await prisma.$transaction(async (tx) => {
        const room = await tx.room.findUnique({ where: { id: parsed.room_id } });
        if (!room) throw new HttpError(404, 'Room not found.');

        const currentBeds = await tx.bed.count({
          where: { roomId: parsed.room_id, operationalStatus: { not: 'inactive' } },
        });
        if (currentBeds + 1 > room.capacity) {
          throw new HttpError(409, `Cannot exceed room capacity (${room.capacity} beds).`);
        }

        return tx.bed.create({
          data: {
            hostelId: parsed.hostel_id,
            roomId: parsed.room_id,
            bedCode: parsed.bed_code,
            monthlyRentOverride: parsed.monthly_rent_override ?? null,
            operationalStatus: 'operational',
          },
        });
      });

      res.status(201).json(mapBed(created));
    } catch (err) {
      next(err);
    }
  }
);

hostelRouter.patch(
  '/beds/:id/status',
  requireRoles(['super_admin', 'hostel_admin', 'warden']),
  async (req, res, next) => {
    try {
      const { operational_status } = bedStatusSchema.parse(req.body);
      const bedId = String(req.params.id);

      if (operational_status !== 'operational') {
        const occupied = await prisma.roomAllocation.findFirst({
          where: { bedId, status: 'active' },
        });
        if (occupied) {
          throw new HttpError(409, 'Cannot place an occupied bed on maintenance hold.');
        }
      }

      const updated = await prisma.bed.update({
        where: { id: bedId },
        data: { operationalStatus: operational_status },
      });
      res.json(mapBed(updated));
    } catch (err) {
      next(err);
    }
  }
);
