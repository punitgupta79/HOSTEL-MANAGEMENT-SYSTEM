import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const SESSION_COOKIE_NAME = 'hostelos_sid';

export interface AuthContext {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
  roleRecords: { id: string; user_id: string; hostel_id: string | null; role: string; created_at: string }[];
  residentId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHmac('sha256', env.sessionSecret).update(token).digest('hex');
}

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function authenticateSession(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!token) {
    next();
    return;
  }

  try {
    const tokenHash = hashSessionToken(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: true,
            resident: { select: { id: true } },
          },
        },
      },
    });

    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      next();
      return;
    }

    req.auth = {
      sessionId: session.id,
      userId: session.userId,
      email: session.user.email,
      fullName: session.user.fullName,
      roles: Array.from(new Set(session.user.roles.map((r) => r.role))),
      roleRecords: session.user.roles.map((r) => ({
        id: r.id,
        user_id: r.userId,
        hostel_id: r.hostelId,
        role: r.role,
        created_at: r.createdAt.toISOString(),
      })),
      residentId: session.user.resident?.id ?? null,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new HttpError(401, 'Authentication required. Please sign in.'));
    return;
  }
  next();
}

export function requireRoles(allowedRoles: string[], hostelParam?: 'query' | 'body' | 'params') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new HttpError(401, 'Authentication required.'));
      return;
    }

    const targetHostelId =
      hostelParam === 'query'
        ? (req.query.hostelId as string | undefined)
        : hostelParam === 'body'
          ? ((req.body?.hostel_id || req.body?.hostelId) as string | undefined)
          : hostelParam === 'params'
            ? (req.params.hostelId as string | undefined)
            : undefined;

    const authorized = req.auth.roleRecords.some((r) => {
      if (!allowedRoles.includes(r.role)) return false;
      if (r.role === 'super_admin' || !targetHostelId || !r.hostel_id) return true;
      return r.hostel_id === targetHostelId;
    });

    if (!authorized) {
      next(new HttpError(403, 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export function isStaffAuth(auth: AuthContext): boolean {
  return auth.roles.some((r) => r !== 'resident');
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(400).json({
      error: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Validation error',
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: string }).code;
    if (code === 'P2002') {
      res.status(409).json({ error: 'A record with this unique identifier already exists.' });
      return;
    }
    if (code === 'P2025') {
      res.status(404).json({ error: 'Requested record was not found.' });
      return;
    }
    if (code === 'P2003') {
      res.status(400).json({ error: 'Referenced record does not exist or is in use.' });
      return;
    }
  }

  const msg = err instanceof Error ? err.message : 'Internal server error';
  logger.error(`${req.method} ${req.originalUrl} failed`, err);

  // Surface explicit domain abort messages from SQLite/PostgreSQL triggers & constraints safely
  if (
    msg.includes('UNIQUE constraint failed') ||
    msg.includes('duplicate key value violates unique constraint') ||
    msg.includes('cannot be deleted') ||
    msg.includes('immutable') ||
    msg.includes('capacity') ||
    msg.includes('occupied')
  ) {
    res.status(409).json({ error: msg });
    return;
  }

  res.status(500).json({ error: 'An unexpected server error occurred. Check logs/error.log for details.' });
}
