import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@tmp/shared';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { TextField } from '../../../components/ui/TextField';
import { signIn } from '../api/authApi';
import { AuthCard } from '../components/AuthCard';
import { signInErrorMessage } from '../lib/authErrors';
import { resetPasswordChanged, wasPasswordChanged } from '../lib/passwordNotice';
import { wasJustRegistered } from '../lib/redirect';

const LINK = 'font-medium text-accent underline underline-offset-4';

export function LoginPage() {
  const location = useLocation();
  const registered = wasJustRegistered(location.state);
  // Read once, then forget: the notice must not come back on a later visit.
  const [passwordChanged] = useState(wasPasswordChanged);
  useEffect(() => resetPasswordChanged, []);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // On success the session changes and PublicOnly redirects, so nothing else to do here.
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn(values);
    } catch (error) {
      setFormError(signInErrorMessage(error));
    }
  });

  return (
    <AuthCard
      title="Sign in"
      description="Use the email and password of your account."
      footer={
        <>
          No account yet?{' '}
          <Link to="/register" className={LINK}>
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {registered && !formError ? (
          <Alert variant="success">Account created. Sign in to continue.</Alert>
        ) : null}
        {passwordChanged && !formError ? (
          <Alert variant="success">Password changed. Sign in again.</Alert>
        ) : null}
        {formError ? <Alert variant="error">{formError}</Alert> : null}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
