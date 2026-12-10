import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegisterInput } from '@tmp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { TextField } from '../../../components/ui/TextField';
import { ApiError } from '../../../lib/apiClient';
import { signUp } from '../api/authApi';
import { AuthCard } from '../components/AuthCard';
import { signUpErrorMessage } from '../lib/authErrors';

const LINK = 'font-medium text-accent underline underline-offset-4';

export function RegisterPage() {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signUp(values);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setError('email', {
          type: 'server',
          message: 'This email is already registered. Sign in instead.',
        });
        return;
      }
      setFormError(signUpErrorMessage(error));
      return;
    }
    await navigate('/login', { replace: true, state: { registered: true } });
  });

  return (
    <AuthCard
      title="Create account"
      description="Register to plan test cases, run them and track defects."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className={LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError ? <Alert variant="error">{formError}</Alert> : null}
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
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
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
