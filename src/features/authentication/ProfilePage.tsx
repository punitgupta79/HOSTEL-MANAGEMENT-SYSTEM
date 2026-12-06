import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DataTable, ErrorAlert, Input, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/permissions';
import { formatDateTime, sanitizeErrorMessage } from '@/utils/format';
import { useAuth } from './AuthContext';
import { profileSchema, type ProfileFormValues } from './authSchemas';

interface SessionRow {
  id: string;
  user_agent: string;
  ip_address: string;
  created_at: string;
  expires_at: string;
  is_current: boolean;
}

export function ProfilePage() {
  const { user, profile, roles, refreshProfile, signOut } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [error, setError] = useState<string | null>(null);
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['my-sessions', user?.id],
    queryFn: () => api.get<SessionRow[]>('/api/auth/sessions'),
    enabled: Boolean(user),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user) return;
    setError(null);
    try {
      await api.patch('/api/auth/profile', {
        full_name: values.full_name,
        phone: values.phone || null,
      });
      await refreshProfile();
      pushToast({ title: 'Profile updated', tone: 'success' });
    } catch (err) {
      setError(sanitizeErrorMessage(err));
    }
  };

  return (
    <div className="stack-lg">
      <PageHeader title="My Profile & Security" subtitle="Manage your local account, recovery key, and active browser sessions." />

      <div className="grid-2">
        <Card title="Account Details">
          <form onSubmit={handleSubmit(onSubmit)} className="stack-md" noValidate>
            {error ? <ErrorAlert message={error} /> : null}
            <Input label="Email" value={profile?.email || user?.email || ''} disabled />
            <Input label="Full name" error={errors.full_name?.message} {...register('full_name')} />
            <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
            <div className="row-wrap">
              <Button type="submit" loading={isSubmitting} loadingText="Saving...">
                Save changes
              </Button>
              <Link to="/reset-password" className="btn btn-secondary">
                Change Password
              </Link>
            </div>
          </form>
        </Card>

        <Card title="Role Access & Offline Recovery">
          <div className="stack-md">
            <div>
              <div className="field-label">Assigned Roles</div>
              <div className="row-wrap" style={{ marginTop: 8 }}>
                {roles.map((role) => (
                  <Badge key={role} tone="info">
                    {ROLE_LABELS[role]}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="card-inner-box stack-sm">
              <div className="row-between">
                <strong style={{ fontSize: '0.875rem' }}>Offline Recovery Code</strong>
                <Badge tone={profile?.has_recovery_code ? 'success' : 'warning'}>
                  {profile?.has_recovery_code ? 'Configured' : 'Not Set'}
                </Badge>
              </div>
              <p className="field-hint">
                Generate a personal recovery code to reset your password offline without needing an administrator.
              </p>
              {generatedRecoveryCode ? (
                <div className="alert alert-info">
                  <div>
                    <strong>Save this recovery code now (shown once):</strong>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1rem', marginTop: 4 }}>
                      {generatedRecoveryCode}
                    </div>
                  </div>
                </div>
              ) : null}
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<KeyRound size={14} />}
                  onClick={async () => {
                    try {
                      const res = await api.post<{ recoveryCode: string }>('/api/auth/recovery-code');
                      setGeneratedRecoveryCode(res.recoveryCode);
                      await refreshProfile();
                      pushToast({ title: 'Recovery code generated', tone: 'success' });
                    } catch (err) {
                      pushToast({ title: 'Generation failed', description: sanitizeErrorMessage(err), tone: 'error' });
                    }
                  }}
                >
                  {profile?.has_recovery_code ? 'Rotate Recovery Code' : 'Generate Recovery Code'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Active Sessions"
        subtitle="HTTP-only cookie sessions persisted in the active database."
        actions={
          <Button
            size="sm"
            variant="danger"
            leftIcon={<ShieldAlert size={14} />}
            onClick={async () => {
              await api.post('/api/auth/logout-all');
              await signOut();
              navigate('/login', { replace: true });
            }}
          >
            Sign Out All Devices
          </Button>
        }
      >
        <DataTable<SessionRow>
          data={sessionsQuery.data ?? []}
          rowKey={(s) => s.id}
          isLoading={sessionsQuery.isLoading}
          emptyTitle="No active sessions"
          columns={[
            {
              key: 'agent',
              header: 'Device / Client',
              render: (s) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{s.user_agent.slice(0, 64)}</div>
                  <div className="field-hint">{s.ip_address}</div>
                </div>
              ),
            },
            { key: 'created', header: 'Signed In', render: (s) => formatDateTime(s.created_at) },
            { key: 'expires', header: 'Expires', render: (s) => formatDateTime(s.expires_at) },
            {
              key: 'status',
              header: 'Session',
              render: (s) =>
                s.is_current ? <Badge tone="success">Current</Badge> : <Badge tone="neutral">Active</Badge>,
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (s) =>
                !s.is_current ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<LogOut size={14} />}
                    onClick={async () => {
                      await api.post('/api/auth/logout').catch(() => {});
                      await fetch(`/api/auth/sessions/${encodeURIComponent(s.id)}`, {
                        method: 'DELETE',
                        credentials: 'include',
                      });
                      await queryClient.invalidateQueries({ queryKey: ['my-sessions', user?.id] });
                      pushToast({ title: 'Session revoked', tone: 'info' });
                    }}
                  >
                    Revoke
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>
    </div>
  );
}
