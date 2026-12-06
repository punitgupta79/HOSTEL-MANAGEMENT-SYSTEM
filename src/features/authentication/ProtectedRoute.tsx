import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { getDefaultRouteForRoles, type AppPermission } from '@/lib/permissions';
import type { AppRole } from '@/types/domain';
import { Card, SkeletonBlock } from '@/components/ui';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
  requiredPermission?: AppPermission;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
}: ProtectedRouteProps) {
  const { session, roles, isLoading, can, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="auth-shell">
        <div className="auth-card stack-md">
          <SkeletonBlock height={28} width="60%" />
          <SkeletonBlock height={16} width="90%" />
          <SkeletonBlock height={40} />
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles.length === 0) {
    return (
      <div className="auth-shell">
        <Card title="Access Pending" subtitle="No role has been assigned to your account yet.">
          <p className="field-hint">
            Ask a Hostel Admin or Super Admin to assign your role in Staff / User Roles before accessing HostelOS.
          </p>
        </Card>
      </div>
    );
  }

  const roleAllowed = allowedRoles ? hasRole(allowedRoles) : true;
  const permissionAllowed = requiredPermission ? can(requiredPermission) : true;

  if (!roleAllowed || !permissionAllowed) {
    return <Navigate to={getDefaultRouteForRoles(roles)} replace />;
  }

  return <>{children}</>;
}
