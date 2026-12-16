import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '@tmp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Panel } from '../../../components/ui/Panel';
import { TextField } from '../../../components/ui/TextField';
import { ApiError } from '../../../lib/apiClient';
import type { SessionUser } from '../../../lib/session';
import { useSession } from '../../../lib/useSession';
import { changePassword, updateProfile } from '../api/profileApi';
import { profileErrorMessage } from '../lib/profileErrors';

function AccountForm({ user }: { user: SessionUser }) {
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: user.name },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSaved(false);
    setFormError(null);
    try {
      await updateProfile(values);
    } catch (error) {
      setFormError(profileErrorMessage(error));
      return;
    }
    reset(values); // values are the trimmed, parsed name
    setSaved(true);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4 px-5 py-5">
      {saved ? <Alert variant="success">Name saved.</Alert> : null}
      {formError ? <Alert variant="error">{formError}</Alert> : null}
      <TextField
        label="Email"
        type="email"
        value={user.email}
        readOnly
        hint="The email cannot be changed."
      />
      <TextField
        label="Name"
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
      <Button type="submit" disabled={isSubmitting || !isDirty}>
        Save name
      </Button>
    </form>
  );
}

function PasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  // On success the session ends and RequireAuth redirects, so nothing else to do here.
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await changePassword(values);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_CURRENT_PASSWORD') {
        setError('currentPassword', { type: 'server', message: 'Current password is incorrect.' });
        return;
      }
      setFormError(profileErrorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4 px-5 py-5">
      {formError ? <Alert variant="error">{formError}</Alert> : null}
      <TextField
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters."
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <Button type="submit" disabled={isSubmitting}>
        Change password
      </Button>
    </form>
  );
}

export function ProfilePage() {
  const { user } = useSession();
  // Unreachable behind RequireAuth; narrows the type for the forms below.
  if (!user) return null;

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold">Profile</h1>

      <Panel title="Account" description="How your name appears to other project members.">
        <AccountForm user={user} />
      </Panel>

      <Panel
        title="Change password"
        description="You are signed out on every device and sign in again with the new password."
      >
        <PasswordForm />
      </Panel>
    </div>
  );
}
