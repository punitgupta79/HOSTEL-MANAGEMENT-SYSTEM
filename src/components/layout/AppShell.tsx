import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  BedDouble,
  Users,
  ClipboardCheck,
  ReceiptIndianRupee,
  Wrench,
  MessageSquareWarning,
  UserCog,
  Megaphone,
  BarChart3,
  Settings,
  Bell,
  Menu,
  X,
  ChevronRight,
  LogOut,
  User,
  Home,
} from 'lucide-react';
import { useAuth } from '@/features/authentication/AuthContext';
import { DropdownMenu, Badge, Select } from '@/components/ui';
import { ROLE_LABELS, type AppPermission } from '@/lib/permissions';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  permission?: AppPermission;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} />, permission: 'dashboard:view' },
    ],
  },
  {
    label: 'Property & Occupancy',
    items: [
      { to: '/hostels', label: 'Hostels & Buildings', icon: <Building2 size={17} />, permission: 'buildings:manage' },
      { to: '/rooms', label: 'Rooms & Beds', icon: <BedDouble size={17} />, permission: 'rooms:view' },
      { to: '/admissions', label: 'Admissions & Bookings', icon: <ClipboardCheck size={17} />, permission: 'admissions:view' },
      { to: '/residents', label: 'Residents', icon: <Users size={17} />, permission: 'residents:view' },
    ],
  },
  {
    label: 'Operations & Finance',
    items: [
      { to: '/finance', label: 'Billing & Finance', icon: <ReceiptIndianRupee size={17} />, permission: 'finance:view' },
      { to: '/complaints', label: 'Complaints', icon: <MessageSquareWarning size={17} />, permission: 'complaints:view_all' },
      { to: '/maintenance', label: 'Maintenance', icon: <Wrench size={17} />, permission: 'maintenance:view' },
      { to: '/staff', label: 'Staff & Attendance', icon: <UserCog size={17} />, permission: 'staff:view' },
    ],
  },
  {
    label: 'Communication & Insights',
    items: [
      { to: '/announcements', label: 'Announcements', icon: <Megaphone size={17} />, permission: 'announcements:manage' },
      { to: '/reports', label: 'Reports & Export', icon: <BarChart3 size={17} />, permission: 'reports:view' },
      { to: '/settings', label: 'Settings', icon: <Settings size={17} />, permission: 'settings:manage' },
    ],
  },
];

const RESIDENT_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Resident Portal',
    items: [
      { to: '/portal', label: 'My Stay', icon: <Home size={17} />, permission: 'resident_portal:view' },
      { to: '/portal/finance', label: 'Invoices & Receipts', icon: <ReceiptIndianRupee size={17} />, permission: 'resident_portal:view' },
      { to: '/portal/complaints', label: 'My Complaints', icon: <MessageSquareWarning size={17} />, permission: 'resident_portal:view' },
      { to: '/portal/announcements', label: 'Notices', icon: <Megaphone size={17} />, permission: 'resident_portal:view' },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/hostels': 'Hostels & Buildings',
  '/rooms': 'Rooms & Beds',
  '/admissions': 'Admissions & Bookings',
  '/residents': 'Residents',
  '/finance': 'Billing & Finance',
  '/complaints': 'Complaints',
  '/maintenance': 'Maintenance',
  '/staff': 'Staff & Attendance',
  '/announcements': 'Announcements',
  '/notifications': 'Notifications',
  '/reports': 'Reports & Export',
  '/settings': 'Settings',
  '/profile': 'My Profile',
  '/portal': 'Resident Portal',
  '/portal/finance': 'My Invoices & Receipts',
  '/portal/complaints': 'My Complaints',
  '/portal/announcements': 'Hostel Notices',
};

export function AppShell() {
  const { profile, roles, hostels, activeHostelId, setActiveHostelId, signOut, can } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isOnlyResident = roles.length > 0 && roles.every((r) => r === 'resident');

  const navGroups = useMemo(() => {
    const base = isOnlyResident ? RESIDENT_NAV_GROUPS : ADMIN_NAV_GROUPS;
    return base
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.permission || can(item.permission)),
      }))
      .filter((group) => group.items.length > 0);
  }, [isOnlyResident, can]);

  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'HostelOS';
  const primaryRoleLabel = roles[0] ? ROLE_LABELS[roles[0]] : 'User';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'is-open' : ''}`.trim()}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`.trim()} aria-label="Main navigation">
        <div className="sidebar-brand">
          <NavLink
            to={isOnlyResident ? '/portal' : '/dashboard'}
            className="sidebar-brand-link"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-logo" aria-hidden="true">
              H
            </span>
            <span>
              <span className="sidebar-brand-name">HostelOS</span>
              <span className="sidebar-brand-tag">{primaryRoleLabel}</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-icon topbar-menu-btn"
            style={{ color: '#ffffff' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {!isOnlyResident && hostels.length > 1 ? (
          <div style={{ padding: '12px 12px 0' }}>
            <Select
              aria-label="Active hostel"
              value={activeHostelId ?? ''}
              onChange={(e) => setActiveHostelId(e.target.value)}
              options={hostels.map((h) => ({ value: h.id, label: `${h.name} (${h.code})` }))}
              style={{
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#ffffff',
                borderColor: 'rgba(255,255,255,0.14)',
              }}
            />
          </div>
        ) : null}

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="sidebar-group-label">{group.label}</div>
              <div className="sidebar-group-list">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/portal' || item.to === '/dashboard'}
                    className="sidebar-link"
                    onClick={() => setSidebarOpen(false)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#ffffff' }}>
            {profile?.full_name || 'Signed-in User'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'rgba(200,214,220,0.68)' }}>
            {profile?.email || ''}
          </div>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon topbar-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <span>HostelOS</span>
              <ChevronRight size={14} aria-hidden="true" />
              <span className="breadcrumbs-current">{currentTitle}</span>
            </nav>
          </div>

          <div className="topbar-right">
            <Badge tone="neutral">{primaryRoleLabel}</Badge>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => navigate('/notifications')}
              aria-label="Notifications"
            >
              <Bell size={18} />
            </button>
            <DropdownMenu
              trigger={({ onClick, ariaExpanded }) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onClick}
                  aria-expanded={ariaExpanded}
                >
                  <User size={15} />
                  <span>{profile?.full_name?.split(' ')[0] || 'Account'}</span>
                </button>
              )}
              items={[
                {
                  id: 'profile',
                  label: 'My Profile',
                  icon: <User size={15} />,
                  onSelect: () => navigate('/profile'),
                },
                {
                  id: 'notifications',
                  label: 'Notifications',
                  icon: <Bell size={15} />,
                  onSelect: () => navigate('/notifications'),
                },
                {
                  id: 'logout',
                  label: 'Sign out',
                  icon: <LogOut size={15} />,
                  danger: true,
                  onSelect: async () => {
                    await signOut();
                    navigate('/login', { replace: true });
                  },
                },
              ]}
            />
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
