import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button, Input, ErrorAlert, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { getDefaultRouteForRoles } from '@/lib/permissions';
import { sanitizeErrorMessage } from '@/utils/format';
import { useAuth, type AuthPayload } from './AuthContext';
import { loginSchema, type LoginFormValues } from './authSchemas';

const setupSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  hostel_name: z.string().trim().min(2, 'Hostel name is required'),
  hostel_code: z.string().trim().min(2, 'Code is required').max(12),
  city: z.string().trim().min(2, 'City is required'),
});

const residentActivateSchema = z.object({
  resident_code: z.string().trim().min(3, 'Resident code is required (e.g. RES-...)'),
  email: z.string().trim().email('Registered email is required'),
  phone: z.string().trim().min(6, 'Registered phone is required'),
  password: z.string().min(8, 'Choose a password (min 8 characters)'),
});

export function LoginPage() {
  const { session, roles, signIn, applyAuthPayload } = useAuth();
  const { pushToast } = useToast();
  const location = useLocation();

  const [initialized, setInitialized] = useState<boolean>(true);
  const [mode, setMode] = useState<'signin' | 'activate'>('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ initialized: boolean }>('/api/auth/status')
      .then((res) => setInitialized(res.initialized))
      .catch(() => setInitialized(true));
  }, []);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const setupForm = useForm({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      hostel_name: 'HostelOS Main Campus',
      hostel_code: 'MAIN',
      city: 'Local City',
    },
  });

  const activateForm = useForm({
    resolver: zodResolver(residentActivateSchema),
    defaultValues: { resident_code: '', email: '', phone: '', password: '' },
  });

  if (session && roles.length > 0) {
    const target = (location.state as { from?: string } | null)?.from || getDefaultRouteForRoles(roles);
    return <Navigate to={target} replace />;
  }

  const handleLogin = loginForm.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await signIn(values.email, values.password, rememberMe);
    } catch (err) {
      setSubmitError(sanitizeErrorMessage(err, 'Invalid email or password.'));
    }
  });

  const handleSetup = setupForm.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = await api.post<AuthPayload>('/api/auth/setup', values);
      applyAuthPayload(payload);
      pushToast({ title: 'HostelOS initialized', description: 'Super Admin account ready.', tone: 'success' });
    } catch (err) {
      setSubmitError(sanitizeErrorMessage(err));
    }
  });

  const handleResidentActivate = activateForm.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = await api.post<AuthPayload>('/api/auth/activate-resident', values);
      applyAuthPayload(payload);
      pushToast({ title: 'Resident portal activated', tone: 'success' });
    } catch (err) {
      setSubmitError(sanitizeErrorMessage(err));
    }
  });

  return (
    <div className="auth-shell">
      <div className="auth-card stack-lg">
        <div className="row-wrap" style={{ gap: 'var(--space-3)' }}>
          <div className="sidebar-logo" aria-hidden="true">
            <Building2 size={18} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem' }}>HostelOS</h1>
            <p className="field-hint">
              {!initialized
                ? 'First-Time Local System Setup'
                : 'Local-First Operations & Resident Platform'}
            </p>
          </div>
        </div>

        {submitError ? <ErrorAlert message={submitError} /> : null}

        {!initialized ? (
          <form onSubmit={handleSetup} className="stack-md" noValidate>
            <div className="alert alert-info">
              <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Create the initial Super Admin account and hostel workspace to get started.</span>
            </div>
            <Input
              label="Administrator Full Name"
              error={setupForm.formState.errors.full_name?.message}
              {...setupForm.register('full_name')}
            />
            <Input
              label="Administrator Email"
              type="email"
              error={setupForm.formState.errors.email?.message}
              {...setupForm.register('email')}
            />
            <Input
              label="Password (min 8 chars)"
              type="password"
              error={setupForm.formState.errors.password?.message}
              {...setupForm.register('password')}
            />
            <div className="grid-2">
              <Input
                label="Hostel Name"
                error={setupForm.formState.errors.hostel_name?.message}
                {...setupForm.register('hostel_name')}
              />
              <Input
                label="Code"
                error={setupForm.formState.errors.hostel_code?.message}
                {...setupForm.register('hostel_code')}
              />
            </div>
            <Input
              label="City"
              error={setupForm.formState.errors.city?.message}
              {...setupForm.register('city')}
            />
            <Button
              type="submit"
              size="lg"
              loading={setupForm.formState.isSubmitting}
              loadingText="Initializing..."
            >
              Initialize HostelOS
            </Button>
          </form>
        ) : (
          <>
            <div className="tabs-bar" role="tablist" style={{ width: '100%' }}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`tab-btn ${mode === 'signin' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setMode('signin');
                  setSubmitError(null);
                }}
              >
                Staff &amp; Resident Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'activate'}
                className={`tab-btn ${mode === 'activate' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => {
                  setMode('activate');
                  setSubmitError(null);
                }}
              >
                Resident Activation
              </button>
            </div>

            {mode === 'signin' ? (
              <form onSubmit={handleLogin} className="stack-md" noValidate>
                <Input
                  label="Email Address"
                  type="email"
                  autoComplete="email"
                  placeholder="name@hostelos.local"
                  error={loginForm.formState.errors.email?.message}
                  {...loginForm.register('email')}
                />

                <div className="field">
                  <label className="field-label" htmlFor="login-password">
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter password"
                      className="input"
                      style={{ paddingRight: 40 }}
                      aria-invalid={loginForm.formState.errors.password ? 'true' : undefined}
                      {...loginForm.register('password')}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: 2,
                        top: 1,
                        height: 36,
                        width: 36,
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {loginForm.formState.errors.password?.message ? (
                    <span className="field-error">{loginForm.formState.errors.password.message}</span>
                  ) : null}
                </div>

                <div className="row-between" style={{ fontSize: '0.8125rem' }}>
                  <label className="row-wrap" style={{ cursor: 'pointer', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Keep me signed in (14 days)</span>
                  </label>
                  <Link to="/forgot-password">Recover password</Link>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loginForm.formState.isSubmitting}
                  loadingText="Signing in..."
                >
                  Sign in to HostelOS
                </Button>
              </form>
            ) : (
              <form onSubmit={handleResidentActivate} className="stack-md" noValidate>
                <p className="field-hint">
                  Already registered as a resident by hostel reception? Activate your portal login using your Resident Code, email, and phone.
                </p>
                <Input
                  label="Resident Code"
                  placeholder="RES-261203-XXXX"
                  error={activateForm.formState.errors.resident_code?.message}
                  {...activateForm.register('resident_code')}
                />
                <div className="grid-2">
                  <Input
                    label="Registered Email"
                    type="email"
                    error={activateForm.formState.errors.email?.message}
                    {...activateForm.register('email')}
                  />
                  <Input
                    label="Registered Phone"
                    error={activateForm.formState.errors.phone?.message}
                    {...activateForm.register('phone')}
                  />
                </div>
                <Input
                  label="Create Password (min 8 chars)"
                  type="password"
                  error={activateForm.formState.errors.password?.message}
                  {...activateForm.register('password')}
                />
                <Button
                  type="submit"
                  size="lg"
                  loading={activateForm.formState.isSubmitting}
                  loadingText="Activating..."
                >
                  Activate Resident Login
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
