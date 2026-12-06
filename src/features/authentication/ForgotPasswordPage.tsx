import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Card, ErrorAlert, Input, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { sanitizeErrorMessage } from '@/utils/format';

const recoverSchema = z
  .object({
    email: z.string().trim().email('Valid email is required'),
    recoveryCode: z.string().trim().min(6, 'Enter your offline recovery code'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(recoverSchema),
    defaultValues: { email: '', recoveryCode: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await api.post('/api/auth/recover-password', {
        email: values.email,
        recoveryCode: values.recoveryCode,
        newPassword: values.newPassword,
      });
      pushToast({
        title: 'Password reset complete',
        description: 'Sign in with your new password.',
        tone: 'success',
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setSubmitError(sanitizeErrorMessage(err));
    }
  });

  return (
    <div className="auth-shell">
      <div className="auth-card stack-md">
        <div>
          <h1 style={{ fontSize: '1.25rem' }}>Offline Password Recovery</h1>
          <p className="field-hint">
            Reset your password offline using the Recovery Code saved in your profile, or ask a Hostel Admin to reset it in Settings.
          </p>
        </div>

        {submitError ? <ErrorAlert message={submitError} /> : null}

        <form onSubmit={onSubmit} className="stack-md" noValidate>
          <Input
            label="Account Email"
            type="email"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <Input
            label="Personal Recovery Code"
            placeholder="HOSTEL-XXXX-XXXX"
            error={form.formState.errors.recoveryCode?.message}
            {...form.register('recoveryCode')}
          />
          <Input
            label="New Password"
            type="password"
            error={form.formState.errors.newPassword?.message}
            {...form.register('newPassword')}
          />
          <Input
            label="Confirm New Password"
            type="password"
            error={form.formState.errors.confirmPassword?.message}
            {...form.register('confirmPassword')}
          />
          <Button type="submit" loading={form.formState.isSubmitting} loadingText="Resetting...">
            Reset Password
          </Button>
        </form>

        <Card compact>
          <p className="field-hint">
            Do not have a recovery code? Ask a Super Admin or Hostel Admin to issue a password reset under <strong>Settings → Local Users</strong>.
          </p>
        </Card>

        <Link to="/login" style={{ fontSize: '0.875rem' }}>
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
