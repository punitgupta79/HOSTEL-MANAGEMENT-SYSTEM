import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input, ErrorAlert, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { sanitizeErrorMessage } from '@/utils/format';

const changePwdSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(8),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePwdSchema),
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await api.post('/api/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      pushToast({ title: 'Password updated', tone: 'success' });
      navigate('/profile', { replace: true });
    } catch (err) {
      setSubmitError(sanitizeErrorMessage(err));
    }
  });

  return (
    <div className="auth-shell">
      <div className="auth-card stack-md">
        <div>
          <h1 style={{ fontSize: '1.25rem' }}>Change Password</h1>
          <p className="field-hint">Choose a strong password of at least 8 characters.</p>
        </div>

        {submitError ? <ErrorAlert message={submitError} /> : null}

        <form onSubmit={onSubmit} className="stack-md" noValidate>
          <Input
            label="Current password"
            type="password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <Input
            label="New password"
            type="password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Input
            label="Confirm new password"
            type="password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" loading={isSubmitting} loadingText="Updating password...">
            Update password
          </Button>
        </form>

        <Link to="/login" style={{ fontSize: '0.875rem' }}>
          Return to sign in
        </Link>
      </div>
    </div>
  );
}
