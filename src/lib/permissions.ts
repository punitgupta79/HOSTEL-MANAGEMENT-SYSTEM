import type { AppRole } from '@/types/domain';

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  hostel_admin: 'Hostel Admin',
  warden: 'Warden',
  accountant: 'Accountant',
  receptionist: 'Receptionist',
  maintenance_staff: 'Maintenance Staff',
  resident: 'Resident',
};

export type AppPermission =
  | 'dashboard:view'
  | 'hostels:manage'
  | 'buildings:manage'
  | 'rooms:view'
  | 'rooms:manage'
  | 'residents:view'
  | 'residents:manage'
  | 'admissions:view'
  | 'admissions:approve'
  | 'allocations:manage'
  | 'finance:view'
  | 'finance:manage'
  | 'complaints:view_all'
  | 'complaints:resolve'
  | 'maintenance:view'
  | 'maintenance:manage'
  | 'staff:view'
  | 'staff:manage'
  | 'announcements:manage'
  | 'reports:view'
  | 'settings:manage'
  | 'resident_portal:view';

const ROLE_PERMISSIONS: Record<AppRole, AppPermission[]> = {
  super_admin: [
    'dashboard:view',
    'hostels:manage',
    'buildings:manage',
    'rooms:view',
    'rooms:manage',
    'residents:view',
    'residents:manage',
    'admissions:view',
    'admissions:approve',
    'allocations:manage',
    'finance:view',
    'finance:manage',
    'complaints:view_all',
    'complaints:resolve',
    'maintenance:view',
    'maintenance:manage',
    'staff:view',
    'staff:manage',
    'announcements:manage',
    'reports:view',
    'settings:manage',
  ],
  hostel_admin: [
    'dashboard:view',
    'buildings:manage',
    'rooms:view',
    'rooms:manage',
    'residents:view',
    'residents:manage',
    'admissions:view',
    'admissions:approve',
    'allocations:manage',
    'finance:view',
    'finance:manage',
    'complaints:view_all',
    'complaints:resolve',
    'maintenance:view',
    'maintenance:manage',
    'staff:view',
    'staff:manage',
    'announcements:manage',
    'reports:view',
    'settings:manage',
  ],
  warden: [
    'dashboard:view',
    'rooms:view',
    'rooms:manage',
    'residents:view',
    'residents:manage',
    'admissions:view',
    'allocations:manage',
    'complaints:view_all',
    'complaints:resolve',
    'maintenance:view',
    'maintenance:manage',
    'staff:view',
    'announcements:manage',
    'reports:view',
  ],
  accountant: [
    'dashboard:view',
    'residents:view',
    'finance:view',
    'finance:manage',
    'reports:view',
  ],
  receptionist: [
    'dashboard:view',
    'rooms:view',
    'residents:view',
    'residents:manage',
    'admissions:view',
    'allocations:manage',
    'complaints:view_all',
    'announcements:manage',
  ],
  maintenance_staff: [
    'dashboard:view',
    'rooms:view',
    'complaints:view_all',
    'complaints:resolve',
    'maintenance:view',
    'maintenance:manage',
  ],
  resident: ['resident_portal:view'],
};

export function hasAnyRole(userRoles: AppRole[], allowedRoles: AppRole[]): boolean {
  return userRoles.some((role) => allowedRoles.includes(role));
}

export function hasPermission(userRoles: AppRole[], permission: AppPermission): boolean {
  return userRoles.some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

export function isStaffRole(userRoles: AppRole[]): boolean {
  return userRoles.some((role) => role !== 'resident');
}

export function getDefaultRouteForRoles(userRoles: AppRole[]): string {
  if (userRoles.length === 0) return '/login';
  if (userRoles.every((r) => r === 'resident')) return '/portal';
  return '/dashboard';
}
