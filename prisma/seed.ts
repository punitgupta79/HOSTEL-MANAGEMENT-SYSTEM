import 'dotenv/config';
import bcrypt from 'bcrypt';
import { prisma } from '../server/config/prisma.js';

interface SeedAccount {
  email: string;
  password: string;
  fullName: string;
  role:
    | 'super_admin'
    | 'hostel_admin'
    | 'warden'
    | 'accountant'
    | 'receptionist'
    | 'maintenance_staff'
    | 'resident';
  hostelScoped: boolean;
}

const SEED_ACCOUNTS: SeedAccount[] = [
  {
    email: process.env.SEED_ADMIN_EMAIL || 'admin@hostelos.local',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
    fullName: 'System Super Admin',
    role: 'super_admin',
    hostelScoped: false,
  },
  {
    email: 'hosteladmin@hostelos.local',
    password: 'HostelAdmin@123',
    fullName: 'Hostel Administrator',
    role: 'hostel_admin',
    hostelScoped: true,
  },
  {
    email: 'warden@hostelos.local',
    password: 'Warden@123',
    fullName: 'Chief Warden',
    role: 'warden',
    hostelScoped: true,
  },
  {
    email: 'accountant@hostelos.local',
    password: 'Accountant@123',
    fullName: 'Hostel Accountant',
    role: 'accountant',
    hostelScoped: true,
  },
  {
    email: 'reception@hostelos.local',
    password: 'Reception@123',
    fullName: 'Front Desk Receptionist',
    role: 'receptionist',
    hostelScoped: true,
  },
  {
    email: 'maintenance@hostelos.local',
    password: 'Maintenance@123',
    fullName: 'Maintenance Technician',
    role: 'maintenance_staff',
    hostelScoped: true,
  },
  {
    email: 'resident@hostelos.local',
    password: 'Resident@123',
    fullName: 'Sample Resident',
    role: 'resident',
    hostelScoped: true,
  },
];

async function main() {
  const existingHostel = await prisma.hostel.findUnique({ where: { code: 'MAIN' } });
  const hostel =
    existingHostel ??
    (await prisma.hostel.create({
      data: {
        name: 'HostelOS Main Campus',
        code: 'MAIN',
        address: 'Plot 12, Knowledge Park',
        city: 'Local City',
        state: 'State',
        postalCode: '100001',
        phone: '+91-00000-00000',
        email: 'admin@hostelos.local',
        totalCapacity: 0,
        isActive: true,
      },
    }));

  for (const account of SEED_ACCOUNTS) {
    const existing = await prisma.profile.findUnique({ where: { email: account.email } });
    let profileId: string;

    if (!existing) {
      const passwordHash = await bcrypt.hash(account.password, 12);
      const created = await prisma.profile.create({
        data: {
          fullName: account.fullName,
          email: account.email,
          passwordHash,
          isActive: true,
        },
      });
      profileId = created.id;

      await prisma.userRole.create({
        data: {
          userId: created.id,
          hostelId: account.hostelScoped ? hostel.id : null,
          role: account.role,
        },
      });
      console.log(`Seeded ${account.role}: ${account.email}`);
    } else {
      profileId = existing.id;
    }

    if (account.role === 'resident') {
      const existingResident = await prisma.resident.findUnique({
        where: { profileId },
      });
      if (!existingResident) {
        await prisma.resident.create({
          data: {
            hostelId: hostel.id,
            profileId,
            residentCode: 'RES-LOCAL-001',
            fullName: account.fullName,
            email: account.email,
            phone: '9000000001',
            status: 'verified',
          },
        });
      }
    }
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
