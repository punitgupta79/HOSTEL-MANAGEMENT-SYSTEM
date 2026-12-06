import { describe, expect, it } from 'vitest';
import { getDefaultRouteForRoles, hasAnyRole, hasPermission, isStaffRole } from '@/lib/permissions';
import { formatCurrency, sanitizeErrorMessage } from '@/utils/format';

describe('Phase 1: RBAC Permissions & Utilities', () => {
  it('enforces strict role permissions matrix', () => {
    expect(hasPermission(['super_admin'], 'hostels:manage')).toBe(true);
    expect(hasPermission(['hostel_admin'], 'hostels:manage')).toBe(false);
    expect(hasPermission(['accountant'], 'finance:manage')).toBe(true);
    expect(hasPermission(['accountant'], 'rooms:manage')).toBe(false);
    expect(hasPermission(['warden'], 'complaints:resolve')).toBe(true);
    expect(hasPermission(['warden'], 'finance:manage')).toBe(false);
    expect(hasPermission(['resident'], 'resident_portal:view')).toBe(true);
    expect(hasPermission(['resident'], 'dashboard:view')).toBe(false);
  });

  it('routes staff vs residents accurately', () => {
    expect(getDefaultRouteForRoles(['resident'])).toBe('/portal');
    expect(getDefaultRouteForRoles(['hostel_admin'])).toBe('/dashboard');
    expect(getDefaultRouteForRoles([])).toBe('/login');
    expect(isStaffRole(['resident'])).toBe(false);
    expect(isStaffRole(['receptionist'])).toBe(true);
    expect(hasAnyRole(['warden'], ['warden', 'hostel_admin'])).toBe(true);
  });

  it('sanitizes internal database errors safely', () => {
    expect(sanitizeErrorMessage(new Error('new row violates row-level security policy'))).toBe(
      'You do not have permission to perform this action.'
    );
    expect(sanitizeErrorMessage(new Error('duplicate key value violates unique constraint'))).toBe(
      'A record with this unique identifier already exists.'
    );
    expect(formatCurrency(12500)).toContain('12,500');
  });
});
