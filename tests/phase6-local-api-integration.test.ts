// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const SOURCE_DB = path.join(ROOT_DIR, 'data', 'hostel.db');
const TEST_DB = path.join(ROOT_DIR, 'data', 'test-integration.db');

process.env.DATABASE_URL = `file:${TEST_DB}`;

let app: ReturnType<typeof import('../server/app.js').createApp>;
let prismaClient: typeof import('../server/config/prisma.js').prisma;

describe('Local-First Express + SQLite + Prisma Integration Suite', () => {
  beforeAll(async () => {
    fs.copyFileSync(SOURCE_DB, TEST_DB);
    const prismaMod = await import('../server/config/prisma.js');
    prismaClient = prismaMod.prisma;
    await prismaMod.configureSqlitePragmas();
    const appMod = await import('../server/app.js');
    app = appMod.createApp();
  });

  afterAll(async () => {
    await prismaClient?.$disconnect();
    for (const suffix of ['', '-wal', '-shm']) {
      const f = `${TEST_DB}${suffix}`;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  it('enforces auth, RBAC, path-traversal blocking, and full local E2E workflow on SQLite', async () => {
    // 1. Unauthenticated access rejected with 401
    const unauth = await request(app).get('/api/hostels');
    expect(unauth.status).toBe(401);

    // 2. Login as seeded Super Admin using bcrypt + HTTP-only cookie
    const adminAgent = request.agent(app);
    const loginRes = await adminAgent.post('/api/auth/login').send({
      email: 'admin@hostelos.local',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.roles).toContain('super_admin');
    expect(loginRes.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const hostelId = loginRes.body.hostels[0].id as string;

    // 3. Create Building -> Floor -> Room (2 beds)
    const bldgRes = await adminAgent.post('/api/buildings').send({
      hostel_id: hostelId,
      name: 'Block Alpha',
      code: 'BLK-A',
      gender_policy: 'co_ed',
      floors_count: 2,
    });
    expect(bldgRes.status).toBe(201);

    const floorRes = await adminAgent.post('/api/floors').send({
      hostel_id: hostelId,
      building_id: bldgRes.body.id,
      floor_number: 1,
      label: 'First Floor',
    });
    expect(floorRes.status).toBe(201);

    const roomRes = await adminAgent.post('/api/rooms').send({
      hostel_id: hostelId,
      building_id: bldgRes.body.id,
      floor_id: floorRes.body.id,
      room_number: '101',
      room_type: '2-Sharing AC',
      capacity: 2,
      monthly_rent: 8000,
      security_deposit: 10000,
      facilities: ['Wi-Fi', 'AC'],
    });
    expect(roomRes.status).toBe(201);

    const roomsRes = await adminAgent.get(`/api/rooms?hostelId=${hostelId}`);
    expect(roomsRes.status).toBe(200);
    const beds = roomsRes.body[0].beds as { id: string; bed_code: string }[];
    expect(beds).toHaveLength(2);

    // 4. Create Resident + Resident User Account, verify RBAC isolation
    const res1 = await adminAgent.post('/api/residents').send({
      hostel_id: hostelId,
      full_name: 'Aarav Mehta',
      email: 'aarav@hostelos.local',
      phone: '9876543210',
      monthly_rent: 8000,
      security_deposit: 10000,
    });
    expect(res1.status).toBe(201);

    const resUserCreate = await adminAgent.post('/api/auth/users').send({
      full_name: 'Aarav Mehta',
      email: 'aarav@hostelos.local',
      password: 'Resident@123',
      role: 'resident',
      hostel_id: hostelId,
      resident_id: res1.body.id,
    });
    expect(resUserCreate.status).toBe(201);

    // 5. Allocate Bed + Prevent duplicate bed allocation
    const allocRes = await adminAgent.post('/api/allocations/allocate').send({
      hostelId,
      residentId: res1.body.id,
      bedId: beds[0]!.id,
      startDate: '2026-12-03',
    });
    expect(allocRes.status).toBe(201);

    const res2 = await adminAgent.post('/api/residents').send({
      hostel_id: hostelId,
      full_name: 'Karan Singh',
      email: 'karan@hostelos.local',
      phone: '9876543219',
      monthly_rent: 8000,
    });
    const dupAlloc = await adminAgent.post('/api/allocations/allocate').send({
      hostelId,
      residentId: res2.body.id,
      bedId: beds[0]!.id,
      startDate: '2026-12-03',
    });
    expect(dupAlloc.status).toBe(409);

    // 6. Generate Invoice + Record Idempotent Partial Payment + Refund
    const invRes = await adminAgent.post('/api/finance/invoices').send({
      hostelId,
      residentId: res1.body.id,
      periodStart: '2026-12-01',
      periodEnd: '2026-12-31',
      dueDate: '2026-12-07',
      items: [{ description: 'December Rent', category: 'rent', quantity: 1, unit_price: 8000 }],
    });
    expect(invRes.status).toBe(201);

    const payRes = await adminAgent.post('/api/finance/payments').send({
      hostelId,
      residentId: res1.body.id,
      invoiceId: invRes.body.id,
      amount: 5000,
      method: 'upi',
      idempotencyKey: 'test-idem-key-101',
    });
    expect(payRes.status).toBe(201);

    // Duplicate retry returns same payment id without double-charging
    const payRetry = await adminAgent.post('/api/finance/payments').send({
      hostelId,
      residentId: res1.body.id,
      invoiceId: invRes.body.id,
      amount: 5000,
      method: 'upi',
      idempotencyKey: 'test-idem-key-101',
    });
    expect(payRetry.body.id).toBe(payRes.body.id);

    const refundRes = await adminAgent.post('/api/finance/refunds').send({
      paymentId: payRes.body.id,
      amount: 1000,
      reason: 'Adjustment',
      method: 'bank_transfer',
    });
    expect(refundRes.status).toBe(201);

    // 7. Resident logs in and verifies isolated portal + 403 on admin endpoints + path traversal block
    const residentAgent = request.agent(app);
    const resLogin = await residentAgent.post('/api/auth/login').send({
      email: 'aarav@hostelos.local',
      password: 'Resident@123',
    });
    expect(resLogin.status).toBe(200);

    const forbiddenAdmin = await residentAgent.get(`/api/residents?hostelId=${hostelId}`);
    expect(forbiddenAdmin.status).toBe(403);

    const portalRes = await residentAgent.get('/api/portal/me');
    expect(portalRes.status).toBe(200);
    expect(portalRes.body.resident.id).toBe(res1.body.id);
    expect(portalRes.body.invoices[0].balance_due).toBe(4000); // 8000 - (5000 - 1000)

    const traversalRes = await residentAgent.get('/api/files/documents/..%2F..%2Fdata%2Fhostel.db');
    expect([400, 403, 404]).toContain(traversalRes.status);

    // 8. Database Integrity Check & Hot Backup pass cleanly
    const integrityRes = await adminAgent.get('/api/system/integrity');
    expect(integrityRes.status).toBe(200);
    expect(integrityRes.body.sqliteIntegrity).toBe('ok');
    expect(integrityRes.body.foreignKeyViolations).toBe(0);
    expect(integrityRes.body.balanceMismatches).toBe(0);

    const backupRes = await adminAgent.post('/api/system/backups');
    expect(backupRes.status).toBe(201);
    expect(backupRes.body.filename).toContain('.db');
    const createdBackupPath = path.join(ROOT_DIR, 'backups', 'manual', backupRes.body.filename);
    expect(fs.existsSync(createdBackupPath)).toBe(true);
    fs.unlinkSync(createdBackupPath);

    // 9. Auth status, offline recovery code, resident self-activation & brute-force lockout
    const statusRes = await request(app).get('/api/auth/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.initialized).toBe(true);

    // Resident 2 activates their own portal account using resident_code + email + phone
    const activateRes = await request(app).post('/api/auth/activate-resident').send({
      resident_code: res2.body.resident_code,
      email: 'karan@hostelos.local',
      phone: '9876543219',
      password: 'KaranPass@123',
    });
    expect(activateRes.status).toBe(201);
    expect(activateRes.body.roles).toContain('resident');

    // Generate offline recovery code & recover password
    const karanAgent = request.agent(app);
    await karanAgent.post('/api/auth/login').send({
      email: 'karan@hostelos.local',
      password: 'KaranPass@123',
    });
    const recGen = await karanAgent.post('/api/auth/recovery-code');
    expect(recGen.status).toBe(200);
    expect(recGen.body.recoveryCode).toMatch(/^HOSTEL-/);

    const recReset = await request(app).post('/api/auth/recover-password').send({
      email: 'karan@hostelos.local',
      recoveryCode: recGen.body.recoveryCode,
      newPassword: 'KaranNewPass@456',
    });
    expect(recReset.status).toBe(200);

    // Brute-force lockout after 5 wrong passwords -> 429
    for (let i = 0; i < 4; i++) {
      const bad = await request(app).post('/api/auth/login').send({
        email: 'karan@hostelos.local',
        password: 'WrongPassword',
      });
      expect(bad.status).toBe(401);
    }
    const locked = await request(app).post('/api/auth/login').send({
      email: 'karan@hostelos.local',
      password: 'WrongPassword',
    });
    expect(locked.status).toBe(429);
  }, 15000);
});
