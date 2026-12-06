import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { clearPersistentCache } from '@/lib/cache';
import { hasAnyRole, hasPermission, type AppPermission } from '@/lib/permissions';
import type { AppRole, Hostel, Profile, UserRoleRecord } from '@/types/domain';

export interface AuthPayload {
  profile: Profile & { has_recovery_code?: boolean; last_login_at?: string | null };
  roleRecords: UserRoleRecord[];
  roles: AppRole[];
  hostels: Hostel[];
}

interface AuthContextValue {
  session: { userId: string } | null;
  user: { id: string; email: string } | null;
  profile: AuthPayload['profile'] | null;
  roleRecords: UserRoleRecord[];
  roles: AppRole[];
  hostels: Hostel[];
  activeHostelId: string | null;
  setActiveHostelId: (hostelId: string) => void;
  isLoading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  applyAuthPayload: (payload: AuthPayload) => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (allowed: AppRole[]) => boolean;
  can: (permission: AppPermission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<AuthPayload['profile'] | null>(null);
  const [roleRecords, setRoleRecords] = useState<UserRoleRecord[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [activeHostelId, setActiveHostelIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem('hostelos.active_hostel_id');
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  const applyAuthPayload = useCallback((payload: AuthPayload) => {
    setProfile(payload.profile);
    setRoleRecords(payload.roleRecords);
    setHostels(payload.hostels);
    setActiveHostelIdState((current) => {
      if (current && payload.hostels.some((h) => h.id === current)) return current;
      const roleHostel = payload.roleRecords.find((r) => r.hostel_id)?.hostel_id ?? null;
      const fallback = roleHostel || payload.hostels[0]?.id || null;
      if (fallback) {
        try {
          localStorage.setItem('hostelos.active_hostel_id', fallback);
        } catch {
          // Ignore storage quota errors
        }
      }
      return fallback;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const payload = await api.get<AuthPayload>('/api/auth/me');
      applyAuthPayload(payload);
    } catch {
      setProfile(null);
      setRoleRecords([]);
      setHostels([]);
    }
  }, [applyAuthPayload]);

  useEffect(() => {
    let mounted = true;
    refreshProfile().finally(() => {
      if (mounted) setIsLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [refreshProfile]);

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = false) => {
      const payload = await api.post<AuthPayload>('/api/auth/login', {
        email,
        password,
        rememberMe,
      });
      applyAuthPayload(payload);
    },
    [applyAuthPayload]
  );

  const signOut = useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => {});
    await clearPersistentCache();
    setProfile(null);
    setRoleRecords([]);
    setHostels([]);
  }, []);

  const setActiveHostelId = useCallback((hostelId: string) => {
    setActiveHostelIdState(hostelId);
    try {
      localStorage.setItem('hostelos.active_hostel_id', hostelId);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const roles = useMemo<AppRole[]>(
    () => Array.from(new Set(roleRecords.map((r) => r.role))),
    [roleRecords]
  );

  const hasRole = useCallback((allowed: AppRole[]) => hasAnyRole(roles, allowed), [roles]);
  const can = useCallback((permission: AppPermission) => hasPermission(roles, permission), [roles]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session: profile ? { userId: profile.id } : null,
      user: profile ? { id: profile.id, email: profile.email } : null,
      profile,
      roleRecords,
      roles,
      hostels,
      activeHostelId,
      setActiveHostelId,
      isLoading,
      isConfigured: true,
      signIn,
      applyAuthPayload,
      signOut,
      refreshProfile,
      hasRole,
      can,
    }),
    [
      profile,
      roleRecords,
      roles,
      hostels,
      activeHostelId,
      setActiveHostelId,
      isLoading,
      signIn,
      applyAuthPayload,
      signOut,
      refreshProfile,
      hasRole,
      can,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
