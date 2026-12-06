import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import {
  HttpError,
  SESSION_COOKIE_NAME,
  hashSessionToken,
  requireAuth,
  requireRoles,
} from '../middleware/auth.js';
import { mapHostel } from '../utils/serializers.js';

export const authRouter = Router();

// Lightweight in-memory IP brute-force guard for local network deployments
const ipFailures = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(ip: string): void {
  const now = Date.now();
  const entry = ipFailures.get(ip);
  if (!entry || entry.resetAt < now) return;
  if (entry.count >= 25) {
    const secs = Math.ceil((entry.resetAt - now) / 1000);
    throw new HttpError(429, `Too many login attempts from this address. Try again in ${secs}s.`);
  }
}

function recordIpFailure(ip: string): void {
  const now = Date.now();
  const entry = ipFailures.get(ip);
  if (!entry || entry.resetAt < now) {
    ipFailures.set(ip, { count: 1, resetAt: now + 5 * 60_000 });
  } else {
    entry.count += 1;
  }
}

const loginBodySchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(false),
});

const setupSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8),
  hostel_name: z.string().trim().min(2).default('HostelOS Main Campus'),
  hostel_code: z.string().trim().min(2).max(12).default('MAIN'),
  city: z.string().trim().min(2).default('Local City'),
});

const activateResidentSchema = z.object({
  resident_code: z.string().trim().min(3),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6),
  password: z.string().min(8),
});

const recoverPasswordSchema = z.object({
  email: z.string().trim().email(),
  recoveryCode: z.string().trim().min(6),
  newPassword: z.string().min(8),
});

const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(24).nullable().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const createUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8),
  phone: z.string().trim().optional().nullable(),
  role: z.enum([
    'super_admin',
    'hostel_admin',
    'warden',
    'accountant',
    'receptionist',
    'maintenance_staff',
    'resident',
  ]),
  hostel_id: z.string().uuid().nullable().optional(),
  resident_id: z.string().uuid().optional(),
});

const adminResetPasswordSchema = z.object({
  newPassword: z.string().min(8),
});

const adminRoleSchema = z.object({
  role: z.enum([
    'super_admin',
    'hostel_admin',
    'warden',
    'accountant',
    'receptionist',
    'maintenance_staff',
    'resident',
  ]),
  hostel_id: z.string().uuid().nullable().optional(),
});

const adminStatusSchema = z.object({
  is_active: z.boolean(),
});

async function issueSessionCookie(
  res: import('express').Response,
  req: import('express').Request,
  userId: string,
  rememberMe = false
) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const ttlHours = rememberMe ? 24 * 14 : Math.max(1, env.sessionTtlHours);
  const expiresAt = new Date(Date.now() + ttlHours * 3600_000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      userAgent: req.get('user-agent') ?? null,
      ipAddress: req.ip ?? null,
    },
  });

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    expires: expiresAt,
    path: '/',
  });
}

async function buildAuthPayload(userId: string) {
  const [profile, roleRows, hostels] = await Promise.all([
    prisma.profile.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        isActive: true,
        recoveryCodeHash: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.userRole.findMany({ where: { userId } }),
    prisma.hostel.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
  ]);

  if (!profile) return null;

  return {
    profile: {
      id: profile.id,
      full_name: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      avatar_url: profile.avatarUrl,
      is_active: profile.isActive,
      has_recovery_code: Boolean(profile.recoveryCodeHash),
      last_login_at: profile.lastLoginAt ? profile.lastLoginAt.toISOString() : null,
      created_at: profile.createdAt.toISOString(),
      updated_at: profile.updatedAt.toISOString(),
    },
    roleRecords: roleRows.map((r) => ({
      id: r.id,
      user_id: r.userId,
      hostel_id: r.hostelId,
      role: r.role,
      created_at: r.createdAt.toISOString(),
    })),
    roles: Array.from(new Set(roleRows.map((r) => r.role))),
    hostels: hostels.map(mapHostel),
  };
}

// Public initialization check (returns only boolean counts)
authRouter.get('/status', async (_req, res, next) => {
  try {
    const [userCount, hostelCount] = await Promise.all([
      prisma.profile.count(),
      prisma.hostel.count(),
    ]);
    res.json({ initialized: userCount > 0, hostelCount });
  } catch (err) {
    next(err);
  }
});

// First-Time Local Super Admin Setup (only when 0 users exist)
authRouter.post('/setup', async (req, res, next) => {
  try {
    const parsed = setupSchema.parse(req.body);
    const existingUsers = await prisma.profile.count();
    if (existingUsers > 0) {
      throw new HttpError(409, 'System is already initialized. Please sign in.');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const createdUser = await prisma.$transaction(async (tx) => {
      let hostel = await tx.hostel.findFirst();
      if (!hostel) {
        hostel = await tx.hostel.create({
          data: {
            name: parsed.hostel_name,
            code: parsed.hostel_code.toUpperCase(),
            address: 'Main Campus',
            city: parsed.city,
            state: 'State',
            postalCode: '000000',
            email: parsed.email.toLowerCase(),
            isActive: true,
          },
        });
      }

      const profile = await tx.profile.create({
        data: {
          fullName: parsed.full_name,
          email: parsed.email.toLowerCase(),
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      await tx.userRole.create({
        data: {
          userId: profile.id,
          hostelId: null,
          role: 'super_admin',
        },
      });

      await tx.auditLog.create({
        data: {
          hostelId: hostel.id,
          actorId: profile.id,
          actorRole: 'super_admin',
          action: 'system_initialized',
          entityType: 'profile',
          entityId: profile.id,
          metadataJson: JSON.stringify({ email: profile.email }),
        },
      });

      return profile;
    });

    await issueSessionCookie(res, req, createdUser.id, true);
    res.status(201).json(await buildAuthPayload(createdUser.id));
  } catch (err) {
    next(err);
  }
});

// Sign In with Rate Limit + Account Lockout + Audit Logging
authRouter.post('/login', async (req, res, next) => {
  try {
    const clientIp = req.ip || 'local';
    checkIpRateLimit(clientIp);

    const { email, password, rememberMe } = loginBodySchema.parse(req.body);
    const normalizedEmail = email.toLowerCase();
    const user = await prisma.profile.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      recordIpFailure(clientIp);
      throw new HttpError(401, 'Invalid email or password.');
    }

    if (!user.isActive) {
      throw new HttpError(403, 'This account has been deactivated. Contact your administrator.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const secs = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
      throw new HttpError(
        429,
        `Account temporarily locked after repeated failed attempts. Retry in ${secs}s.`
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      recordIpFailure(clientIp);
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= 5;
      await prisma.profile.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 60_000) : null,
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'login_failed',
          entityType: 'profile',
          entityId: user.id,
          metadataJson: JSON.stringify({ ip: clientIp, locked: shouldLock }),
        },
      });
      if (shouldLock) {
        throw new HttpError(429, 'Too many failed attempts. Account locked for 60 seconds.');
      }
      throw new HttpError(401, 'Invalid email or password.');
    }

    await prisma.profile.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    await issueSessionCookie(res, req, user.id, rememberMe);

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'login_success',
        entityType: 'profile',
        entityId: user.id,
        metadataJson: JSON.stringify({ ip: clientIp, rememberMe }),
      },
    });

    const payload = await buildAuthPayload(user.id);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Resident Portal Self-Activation (offline verification against resident_code + email + phone)
authRouter.post('/activate-resident', async (req, res, next) => {
  try {
    const parsed = activateResidentSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(parsed.password, 12);

    const profileId = await prisma.$transaction(async (tx) => {
      const resident = await tx.resident.findUnique({
        where: { residentCode: parsed.resident_code.trim() },
      });
      if (
        !resident ||
        resident.email.toLowerCase() !== parsed.email.toLowerCase() ||
        resident.phone.replace(/\s+/g, '') !== parsed.phone.replace(/\s+/g, '')
      ) {
        throw new HttpError(400, 'Resident code, email, and phone do not match our records.');
      }
      if (resident.status === 'checked_out' || resident.status === 'suspended') {
        throw new HttpError(403, 'Inactive or checked-out residents cannot activate portal access.');
      }
      if (resident.profileId) {
        throw new HttpError(409, 'Portal login is already activated for this resident. Sign in instead.');
      }

      const existingEmail = await tx.profile.findUnique({
        where: { email: parsed.email.toLowerCase() },
      });
      if (existingEmail) {
        throw new HttpError(409, 'An account with this email already exists.');
      }

      const profile = await tx.profile.create({
        data: {
          fullName: resident.fullName,
          email: resident.email.toLowerCase(),
          phone: resident.phone,
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      await tx.userRole.create({
        data: {
          userId: profile.id,
          hostelId: resident.hostelId,
          role: 'resident',
        },
      });

      await tx.resident.update({
        where: { id: resident.id },
        data: { profileId: profile.id },
      });

      await tx.auditLog.create({
        data: {
          hostelId: resident.hostelId,
          actorId: profile.id,
          actorRole: 'resident',
          action: 'resident_portal_activated',
          entityType: 'resident',
          entityId: resident.id,
          metadataJson: JSON.stringify({ resident_code: resident.residentCode }),
        },
      });

      return profile.id;
    });

    await issueSessionCookie(res, req, profileId, false);
    res.status(201).json(await buildAuthPayload(profileId));
  } catch (err) {
    next(err);
  }
});

// Offline Self-Service Password Recovery using Personal Recovery Code
authRouter.post('/recover-password', async (req, res, next) => {
  try {
    const parsed = recoverPasswordSchema.parse(req.body);
    const user = await prisma.profile.findUnique({
      where: { email: parsed.email.toLowerCase() },
    });

    if (!user || !user.recoveryCodeHash) {
      throw new HttpError(
        400,
        'No recovery code configured for this account. Ask a Hostel Admin to reset your password.'
      );
    }

    const validCode = await bcrypt.compare(parsed.recoveryCode.trim().toUpperCase(), user.recoveryCodeHash);
    if (!validCode) {
      throw new HttpError(401, 'Invalid recovery code.');
    }

    const passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    await prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'password_recovered',
          entityType: 'profile',
          entityId: user.id,
          metadataJson: '{}',
        },
      });
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (token) {
      await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    await prisma.session.deleteMany({ where: { userId: req.auth!.userId } });
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const payload = await buildAuthPayload(req.auth!.userId);
    if (!payload) throw new HttpError(401, 'Session user not found.');
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.session.findMany({
      where: { userId: req.auth!.userId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      rows.map((s) => ({
        id: s.id,
        user_agent: s.userAgent || 'Browser Session',
        ip_address: s.ipAddress || 'localhost',
        created_at: s.createdAt.toISOString(),
        expires_at: s.expiresAt.toISOString(),
        is_current: s.id === req.auth!.sessionId,
      }))
    );
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:id', requireAuth, async (req, res, next) => {
  try {
    await prisma.session.deleteMany({
      where: { id: String(req.params.id), userId: req.auth!.userId },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/recovery-code', requireAuth, async (req, res, next) => {
  try {
    const raw = `HOSTEL-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const recoveryCodeHash = await bcrypt.hash(raw, 10);
    await prisma.profile.update({
      where: { id: req.auth!.userId },
      data: { recoveryCodeHash },
    });
    res.json({ recoveryCode: raw });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.parse(req.body);
    await prisma.profile.update({
      where: { id: req.auth!.userId },
      data: {
        fullName: parsed.full_name,
        phone: parsed.phone || null,
      },
    });
    const payload = await buildAuthPayload(req.auth!.userId);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const user = await prisma.profile.findUnique({ where: { id: req.auth!.userId } });
    if (!user) throw new HttpError(404, 'User not found.');

    const matches = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
    if (!matches) throw new HttpError(400, 'Current password is incorrect.');

    const passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    await prisma.profile.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Admin User Lifecycle Management
authRouter.get('/users', requireRoles(['super_admin', 'hostel_admin']), async (_req, res, next) => {
  try {
    const users = await prisma.profile.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        roles: true,
      },
    });
    res.json(
      users.map((u) => ({
        id: u.id,
        full_name: u.fullName,
        email: u.email,
        phone: u.phone,
        is_active: u.isActive,
        last_login_at: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        created_at: u.createdAt.toISOString(),
        roles: u.roles.map((r) => r.role),
      }))
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/users', requireRoles(['super_admin', 'hostel_admin']), async (req, res, next) => {
  try {
    const parsed = createUserSchema.parse(req.body);
    if (parsed.role === 'super_admin' && !req.auth!.roles.includes('super_admin')) {
      throw new HttpError(403, 'Only Super Admin can create another Super Admin.');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const created = await prisma.$transaction(async (tx) => {
      const profile = await tx.profile.create({
        data: {
          fullName: parsed.full_name,
          email: parsed.email.toLowerCase(),
          passwordHash,
          phone: parsed.phone || null,
          isActive: true,
        },
      });

      await tx.userRole.create({
        data: {
          userId: profile.id,
          hostelId: parsed.hostel_id ?? null,
          role: parsed.role,
        },
      });

      if (parsed.resident_id) {
        await tx.resident.update({
          where: { id: parsed.resident_id },
          data: { profileId: profile.id },
        });
      }

      await tx.auditLog.create({
        data: {
          hostelId: parsed.hostel_id ?? null,
          actorId: req.auth!.userId,
          actorRole: req.auth!.roles[0],
          action: 'user_created',
          entityType: 'profile',
          entityId: profile.id,
          metadataJson: JSON.stringify({ email: profile.email, role: parsed.role }),
        },
      });

      return profile;
    });

    res.status(201).json({ id: created.id, email: created.email, full_name: created.fullName });
  } catch (err) {
    next(err);
  }
});

authRouter.patch(
  '/users/:id/status',
  requireRoles(['super_admin', 'hostel_admin']),
  async (req, res, next) => {
    try {
      const { is_active } = adminStatusSchema.parse(req.body);
      const userId = String(req.params.id);
      if (userId === req.auth!.userId && !is_active) {
        throw new HttpError(400, 'You cannot deactivate your own active account.');
      }

      await prisma.$transaction(async (tx) => {
        await tx.profile.update({
          where: { id: userId },
          data: { isActive: is_active },
        });
        if (!is_active) {
          await tx.session.deleteMany({ where: { userId } });
        }
        await tx.auditLog.create({
          data: {
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: is_active ? 'user_activated' : 'user_deactivated',
            entityType: 'profile',
            entityId: userId,
            metadataJson: '{}',
          },
        });
      });

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.patch(
  '/users/:id/role',
  requireRoles(['super_admin', 'hostel_admin']),
  async (req, res, next) => {
    try {
      const parsed = adminRoleSchema.parse(req.body);
      if (parsed.role === 'super_admin' && !req.auth!.roles.includes('super_admin')) {
        throw new HttpError(403, 'Only Super Admin can assign the Super Admin role.');
      }
      const userId = String(req.params.id);

      await prisma.$transaction(async (tx) => {
        await tx.userRole.deleteMany({ where: { userId } });
        await tx.userRole.create({
          data: {
            userId,
            hostelId: parsed.role === 'super_admin' ? null : (parsed.hostel_id ?? null),
            role: parsed.role,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'user_role_updated',
            entityType: 'profile',
            entityId: userId,
            metadataJson: JSON.stringify({ role: parsed.role }),
          },
        });
      });

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/users/:id/reset-password',
  requireRoles(['super_admin', 'hostel_admin']),
  async (req, res, next) => {
    try {
      const { newPassword } = adminResetPasswordSchema.parse(req.body);
      const userId = String(req.params.id);
      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.$transaction(async (tx) => {
        await tx.profile.update({
          where: { id: userId },
          data: {
            passwordHash,
            failedLoginAttempts: 0,
            lockedUntil: null,
          },
        });
        await tx.session.deleteMany({ where: { userId } });
        await tx.auditLog.create({
          data: {
            actorId: req.auth!.userId,
            actorRole: req.auth!.roles[0],
            action: 'admin_password_reset',
            entityType: 'profile',
            entityId: userId,
            metadataJson: '{}',
          },
        });
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);
