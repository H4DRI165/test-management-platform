import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession, setSession } from '../../../lib/session';
import { errorResponse, jsonResponse, requestAt, TEST_USER } from '../../../test/http';
import { renderAuthFlow } from '../../../test/renderAuthFlow';
import { resetPasswordChanged } from '../../auth/lib/passwordNotice';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  resetPasswordChanged();
  setSession(TEST_USER, 'token-1');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function submitPasswords(current: string, next: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Current password'), current);
  await user.type(screen.getByLabelText('New password'), next);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
}

describe('ProfilePage: account', () => {
  it('shows a read-only email and the current name', () => {
    renderAuthFlow(['/profile']);

    expect(screen.getByLabelText('Email')).toHaveValue('qa@example.com');
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Name')).toHaveValue('Quinn');
    expect(screen.getByRole('button', { name: 'Save name' })).toBeDisabled();
  });

  it('saves the name and updates the session user', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: { user: { ...TEST_USER, name: 'New Name' } } }),
    );
    renderAuthFlow(['/profile']);

    const user = userEvent.setup();
    const input = screen.getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'New Name');
    await user.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Name saved.')).toBeInTheDocument();
    expect(getSession().user?.name).toBe('New Name');
    expect(getSession().accessToken).toBe('token-1');

    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/users/me');
    expect(call.method).toBe('PATCH');
    const sent: unknown = JSON.parse(String(call.body));
    expect(sent).toEqual({ name: 'New Name' });
  });

  it('blocks an empty name and does not call the API', async () => {
    renderAuthFlow(['/profile']);

    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('Name'));
    await user.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInvalid();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('ProfilePage: change password', () => {
  it('blocks a short new password and does not call the API', async () => {
    renderAuthFlow(['/profile']);

    await submitPasswords('correct-horse-battery', 'short');

    expect(await screen.findByText('Password must be at least 10 characters')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks a new password equal to the current one', async () => {
    renderAuthFlow(['/profile']);

    await submitPasswords('same-password-1', 'same-password-1');

    expect(
      await screen.findByText('New password must be different from the current password'),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a wrong current password as a field error and keeps the session', async () => {
    fetchMock.mockResolvedValue(errorResponse(400, 'INVALID_CURRENT_PASSWORD'));
    renderAuthFlow(['/profile']);

    await submitPasswords('not-the-password', 'brand-new-password');

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toBeInvalid();
    expect(getSession().status).toBe('authenticated');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('signs the user out and shows a notice on the sign in page', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    renderAuthFlow(['/profile']);

    await submitPasswords('correct-horse-battery', 'brand-new-password');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Password changed. Sign in again.')).toBeInTheDocument();
    expect(getSession().status).toBe('anonymous');

    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/users/me/password');
    expect(call.method).toBe('POST');
    expect(call.headers.get('Authorization')).toBe('Bearer token-1');
    const sent: unknown = JSON.parse(String(call.body));
    expect(sent).toEqual({
      currentPassword: 'correct-horse-battery',
      newPassword: 'brand-new-password',
    });
  });
});
