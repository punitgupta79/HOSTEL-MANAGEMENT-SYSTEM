import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, Card, SkeletonBlock } from '@/components/ui';
import { AuthProvider, useAuth } from '@/features/authentication/AuthContext';
import { ProtectedRoute } from '@/features/authentication/ProtectedRoute';
import { LoginPage } from '@/features/authentication/LoginPage';
import { ForgotPasswordPage } from '@/features/authentication/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/authentication/ResetPasswordPage';
import { ProfilePage } from '@/features/authentication/ProfilePage';
import { AppShell } from '@/components/layout/AppShell';
import { getDefaultRouteForRoles } from '@/lib/permissions';

// Lazy-loaded feature modules for low-end device startup performance
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const HostelsPage = lazy(() => import('@/features/hostels/HostelsPage'));
const RoomsPage = lazy(() => import('@/features/rooms/RoomsPage'));
const AdmissionsPage = lazy(() => import('@/features/admissions/AdmissionsPage'));
const ResidentsPage = lazy(() => import('@/features/residents/ResidentsPage'));
const FinancePage = lazy(() => import('@/features/finance/FinancePage'));
const ComplaintsPage = lazy(() => import('@/features/complaints/ComplaintsPage'));
const MaintenancePage = lazy(() => import('@/features/maintenance/MaintenancePage'));
const StaffPage = lazy(() => import('@/features/staff/StaffPage'));
const AnnouncementsPage = lazy(() => import('@/features/announcements/AnnouncementsPage'));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage'));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const ResidentPortalPage = lazy(() => import('@/features/residents/ResidentPortalPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <Card>
      <div className="stack-md">
        <SkeletonBlock height={28} width="35%" />
        <SkeletonBlock height={160} />
      </div>
    </Card>
  );
}

function RootRedirect() {
  const { session, roles, isLoading } = useAuth();
  if (isLoading) return <RouteFallback />;
  if (!session) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRoles(roles)} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<RootRedirect />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute requiredPermission="dashboard:view">
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/hostels"
                    element={
                      <ProtectedRoute requiredPermission="buildings:manage">
                        <HostelsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/rooms"
                    element={
                      <ProtectedRoute requiredPermission="rooms:view">
                        <RoomsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admissions"
                    element={
                      <ProtectedRoute requiredPermission="admissions:view">
                        <AdmissionsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/residents"
                    element={
                      <ProtectedRoute requiredPermission="residents:view">
                        <ResidentsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/finance"
                    element={
                      <ProtectedRoute requiredPermission="finance:view">
                        <FinancePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/complaints"
                    element={
                      <ProtectedRoute requiredPermission="complaints:view_all">
                        <ComplaintsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/maintenance"
                    element={
                      <ProtectedRoute requiredPermission="maintenance:view">
                        <MaintenancePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/staff"
                    element={
                      <ProtectedRoute requiredPermission="staff:view">
                        <StaffPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/announcements"
                    element={
                      <ProtectedRoute requiredPermission="announcements:manage">
                        <AnnouncementsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <ProtectedRoute requiredPermission="reports:view">
                        <ReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute requiredPermission="settings:manage">
                        <SettingsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />

                  {/* Resident Portal */}
                  <Route
                    path="/portal"
                    element={
                      <ProtectedRoute requiredPermission="resident_portal:view">
                        <ResidentPortalPage tab="overview" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/finance"
                    element={
                      <ProtectedRoute requiredPermission="resident_portal:view">
                        <ResidentPortalPage tab="finance" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/complaints"
                    element={
                      <ProtectedRoute requiredPermission="resident_portal:view">
                        <ResidentPortalPage tab="complaints" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/announcements"
                    element={
                      <ProtectedRoute requiredPermission="resident_portal:view">
                        <ResidentPortalPage tab="announcements" />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<RootRedirect />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
