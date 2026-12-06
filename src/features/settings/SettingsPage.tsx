import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DatabaseBackup, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DataTable, Input, Modal, Select, useToast } from '@/components/ui';
import { useAuth } from '@/features/authentication/AuthContext';
import { api } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/permissions';
import { listHostelSettings, upsertHostelSetting } from '@/services/operationsService';
import { formatDateTime, sanitizeErrorMessage } from '@/utils/format';
import type { AppRole } from '@/types/domain';

interface LocalUserSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  roles: AppRole[];
}

interface BackupEntry {
  filename: string;
  mode: 'auto' | 'manual';
  sizeBytes: number;
  createdAt: string;
}

interface IntegrityReport {
  databaseEngine?: 'sqlite' | 'postgresql';
  sqliteIntegrity: string;
  foreignKeyViolations: number;
  balanceMismatches: number;
  dbSizeBytes: number;
  checkedAt: string;
}

export default function SettingsPage() {
  const { activeHostelId, user, hasRole } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [lateFeeGraceDays, setLateFeeGraceDays] = useState('5');
  const [defaultDueDay, setDefaultDueDay] = useState('7');
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);

  // Create local user modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AppRole>('warden');

  // Admin reset password / role modals
  const [resetTarget, setResetTarget] = useState<LocalUserSummary | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [roleTarget, setRoleTarget] = useState<LocalUserSummary | null>(null);
  const [updatedRole, setUpdatedRole] = useState<AppRole>('warden');

  const isAdmin = hasRole(['super_admin', 'hostel_admin']);

  const settingsQuery = useQuery({
    queryKey: ['settings', activeHostelId],
    queryFn: () => listHostelSettings(activeHostelId!),
    enabled: Boolean(activeHostelId),
  });

  const usersQuery = useQuery({
    queryKey: ['local-users'],
    queryFn: () => api.get<LocalUserSummary[]>('/api/auth/users'),
    enabled: isAdmin,
  });

  const backupsQuery = useQuery({
    queryKey: ['system-backups'],
    queryFn: () => api.get<BackupEntry[]>('/api/system/backups'),
    enabled: isAdmin,
  });

  useEffect(() => {
    const billing = settingsQuery.data?.find((s) => s.key === 'billing_policy')?.value as
      | Record<string, string>
      | undefined;
    if (billing) {
      if (billing.grace_days) setLateFeeGraceDays(String(billing.grace_days));
      if (billing.due_day) setDefaultDueDay(String(billing.due_day));
    }
  }, [settingsQuery.data]);

  return (
    <div className="stack-lg">
      <PageHeader
        title="Settings, Users & Database Operations"
        subtitle="Manage database backups, integrity checks, user accounts, and billing defaults."
      />

      <div className="grid-2">
        <Card title="Billing & Due Date Defaults">
          <div className="stack-md">
            <Input
              label="Monthly Invoice Due Day (1–28)"
              type="number"
              value={defaultDueDay}
              onChange={(e) => setDefaultDueDay(e.target.value)}
            />
            <Input
              label="Late Fee Grace Period (days)"
              type="number"
              value={lateFeeGraceDays}
              onChange={(e) => setLateFeeGraceDays(e.target.value)}
            />
            <div>
              <Button
                disabled={!activeHostelId}
                onClick={async () => {
                  if (!activeHostelId) return;
                  try {
                    await upsertHostelSetting(
                      activeHostelId,
                      'billing_policy',
                      { due_day: Number(defaultDueDay), grace_days: Number(lateFeeGraceDays) },
                      user?.id ?? null
                    );
                    await queryClient.invalidateQueries({ queryKey: ['settings', activeHostelId] });
                    pushToast({ title: 'Billing policy saved', tone: 'success' });
                  } catch (err) {
                    pushToast({ title: 'Save failed', description: sanitizeErrorMessage(err), tone: 'error' });
                  }
                }}
              >
                Save Billing Policy
              </Button>
            </div>
          </div>
        </Card>

        {isAdmin ? (
          <Card title="Database Backup & Integrity Check">
            <div className="stack-md">
              <div className="row-wrap">
                <Button
                  leftIcon={<DatabaseBackup size={16} />}
                  onClick={async () => {
                    try {
                      const entry = await api.post<BackupEntry>('/api/system/backups');
                      await queryClient.invalidateQueries({ queryKey: ['system-backups'] });
                      pushToast({ title: `Manual backup created: ${entry.filename}`, tone: 'success' });
                    } catch (err) {
                      pushToast({ title: 'Backup failed', description: sanitizeErrorMessage(err), tone: 'error' });
                    }
                  }}
                >
                  Create Manual Backup
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={<ShieldCheck size={16} />}
                  onClick={async () => {
                    try {
                      const report = await api.get<IntegrityReport>('/api/system/integrity');
                      setIntegrity(report);
                      pushToast({
                        title: `Integrity: ${report.sqliteIntegrity.toUpperCase()}`,
                        tone: report.sqliteIntegrity === 'ok' ? 'success' : 'error',
                      });
                    } catch (err) {
                      pushToast({ title: 'Check failed', description: sanitizeErrorMessage(err), tone: 'error' });
                    }
                  }}
                >
                  Run Integrity Check
                </Button>
              </div>

              {integrity ? (
                <div className="card-inner-box stack-sm">
                  <div className="row-between">
                    <span>
                      {integrity.databaseEngine === 'postgresql'
                        ? 'PostgreSQL Server Integrity'
                        : 'SQLite PRAGMA integrity_check'}
                    </span>
                    <Badge tone={integrity.sqliteIntegrity === 'ok' ? 'success' : 'danger'}>
                      {integrity.sqliteIntegrity}
                    </Badge>
                  </div>
                  <div className="row-between">
                    <span>Foreign Key Violations</span>
                    <strong>{integrity.foreignKeyViolations}</strong>
                  </div>
                  <div className="row-between">
                    <span>Invoice Balance Mismatches</span>
                    <strong>{integrity.balanceMismatches}</strong>
                  </div>
                  <div className="row-between">
                    <span>Database Size</span>
                    <span>{Math.round(integrity.dbSizeBytes / 1024)} KB</span>
                  </div>
                </div>
              ) : null}
            </div>
          </Card>
        ) : null}
      </div>

      {isAdmin ? (
        <>
          <Card
            title="Local User Accounts & Access Control"
            actions={
              <Button size="sm" leftIcon={<UserPlus size={15} />} onClick={() => setUserModalOpen(true)}>
                Create Local User
              </Button>
            }
          >
            <DataTable<LocalUserSummary>
              data={usersQuery.data ?? []}
              rowKey={(u) => u.id}
              isLoading={usersQuery.isLoading}
              emptyTitle="No users found"
              columns={[
                {
                  key: 'user',
                  header: 'User',
                  render: (u) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                      <div className="field-hint">{u.email}</div>
                    </div>
                  ),
                },
                {
                  key: 'roles',
                  header: 'Role',
                  render: (u) => (
                    <div className="row-wrap">
                      {u.roles.map((r) => (
                        <Badge key={r} tone="info">
                          {ROLE_LABELS[r] ?? r}
                        </Badge>
                      ))}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (u) => (
                    <Badge tone={u.is_active ? 'success' : 'danger'}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </Badge>
                  ),
                },
                {
                  key: 'lastLogin',
                  header: 'Last Login',
                  render: (u) => formatDateTime(u.last_login_at),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (u) => (
                    <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<KeyRound size={13} />}
                        onClick={() => {
                          setResetTarget(u);
                          setResetPwd('');
                        }}
                      >
                        Reset Password
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRoleTarget(u);
                          setUpdatedRole(u.roles[0] ?? 'warden');
                        }}
                      >
                        Role
                      </Button>
                      {u.id !== user?.id ? (
                        <Button
                          size="sm"
                          variant={u.is_active ? 'ghost' : 'secondary'}
                          onClick={async () => {
                            try {
                              await api.patch(`/api/auth/users/${encodeURIComponent(u.id)}/status`, {
                                is_active: !u.is_active,
                              });
                              await queryClient.invalidateQueries({ queryKey: ['local-users'] });
                              pushToast({
                                title: u.is_active ? 'User deactivated' : 'User activated',
                                tone: 'info',
                              });
                            } catch (err) {
                              pushToast({
                                title: 'Update failed',
                                description: sanitizeErrorMessage(err),
                                tone: 'error',
                              });
                            }
                          }}
                        >
                          {u.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      ) : null}
                    </div>
                  ),
                },
              ]}
            />
          </Card>

          <Card title="Recent Database Backups">
            <DataTable<BackupEntry>
              data={backupsQuery.data ?? []}
              rowKey={(b) => `${b.mode}-${b.filename}`}
              isLoading={backupsQuery.isLoading}
              emptyTitle="No backups created yet"
              columns={[
                { key: 'file', header: 'Backup File', render: (b) => <strong>{b.filename}</strong> },
                {
                  key: 'mode',
                  header: 'Type',
                  render: (b) => <Badge tone={b.mode === 'manual' ? 'info' : 'neutral'}>{b.mode}</Badge>,
                },
                { key: 'size', header: 'Size', render: (b) => `${Math.round(b.sizeBytes / 1024)} KB` },
                { key: 'date', header: 'Created At', render: (b) => formatDateTime(b.createdAt) },
              ]}
            />
          </Card>
        </>
      ) : null}

      {/* Create Local User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Create Local User Account"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUserModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newName.trim() || !newEmail.trim() || newPassword.length < 8}
              onClick={async () => {
                try {
                  await api.post('/api/auth/users', {
                    full_name: newName,
                    email: newEmail,
                    password: newPassword,
                    role: newRole,
                    hostel_id: newRole === 'super_admin' ? null : activeHostelId,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['local-users'] });
                  setUserModalOpen(false);
                  setNewName('');
                  setNewEmail('');
                  setNewPassword('');
                  pushToast({ title: 'Local user created', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'User creation failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Create Account
            </Button>
          </>
        }
      >
        <div className="stack-md">
          <Input label="Full Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Input label="Email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          <Input
            label="Initial Password (min 8 chars)"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Select
            label="Role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as AppRole)}
            options={[
              { value: 'hostel_admin', label: 'Hostel Admin' },
              { value: 'warden', label: 'Warden' },
              { value: 'accountant', label: 'Accountant' },
              { value: 'receptionist', label: 'Receptionist' },
              { value: 'maintenance_staff', label: 'Maintenance Staff' },
              { value: 'resident', label: 'Resident' },
            ]}
          />
        </div>
      </Modal>

      {/* Admin Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.full_name ?? ''}`}
        description="Immediately hashes the new password with bcrypt and revokes existing sessions."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={resetPwd.length < 8}
              onClick={async () => {
                if (!resetTarget) return;
                try {
                  await api.post(`/api/auth/users/${encodeURIComponent(resetTarget.id)}/reset-password`, {
                    newPassword: resetPwd,
                  });
                  setResetTarget(null);
                  pushToast({ title: 'Password reset successfully', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Reset failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Update Password
            </Button>
          </>
        }
      >
        <Input
          label="New Password (min 8 chars)"
          type="password"
          value={resetPwd}
          onChange={(e) => setResetPwd(e.target.value)}
        />
      </Modal>

      {/* Admin Change Role Modal */}
      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title={`Change Role — ${roleTarget?.full_name ?? ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoleTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!roleTarget) return;
                try {
                  await api.patch(`/api/auth/users/${encodeURIComponent(roleTarget.id)}/role`, {
                    role: updatedRole,
                    hostel_id: updatedRole === 'super_admin' ? null : activeHostelId,
                  });
                  await queryClient.invalidateQueries({ queryKey: ['local-users'] });
                  setRoleTarget(null);
                  pushToast({ title: 'Role updated', tone: 'success' });
                } catch (err) {
                  pushToast({ title: 'Role update failed', description: sanitizeErrorMessage(err), tone: 'error' });
                }
              }}
            >
              Save Role
            </Button>
          </>
        }
      >
        <Select
          label="Assigned Role"
          value={updatedRole}
          onChange={(e) => setUpdatedRole(e.target.value as AppRole)}
          options={[
            { value: 'hostel_admin', label: 'Hostel Admin' },
            { value: 'warden', label: 'Warden' },
            { value: 'accountant', label: 'Accountant' },
            { value: 'receptionist', label: 'Receptionist' },
            { value: 'maintenance_staff', label: 'Maintenance Staff' },
            { value: 'resident', label: 'Resident' },
          ]}
        />
      </Modal>
    </div>
  );
}
