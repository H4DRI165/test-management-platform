import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession } from '../../../lib/session';
import { errorResponse, jsonResponse, requestAt, TEST_USER } from '../../../test/http';
import { renderAuthFlow } from '../../../test/renderAuthFlow';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  clearSession();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function submitAccount(password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), 'Quinn');
  await user.type(screen.getByLabelText('Email'), 'qa@example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage', () => {
  it('blocks a short password and does not call the API', async () => {
    renderAuthFlow(['/register']);

    await submitAccount('123456789');

    expect(await screen.findByText('Password must be at least 10 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInvalid();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates the account and sends the user to sign in', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { user: TEST_USER } }));
    renderAuthFlow(['/register']);

    await submitAccount('long-enough-pass');

    expect(await screen.findByText('Account created. Sign in to continue.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/auth/register');
    const sent: unknown = JSON.parse(String(call.body));
    expect(sent).toEqual({ name: 'Quinn', email: 'qa@example.com', password: 'long-enough-pass' });
  });

  it('shows a duplicate email as a field error and stays on the page', async () => {
    fetchMock.mockResolvedValue(errorResponse(409, 'EMAIL_TAKEN'));
    renderAuthFlow(['/register']);

    await submitAccount('long-enough-pass');

    expect(
      await screen.findByText('This email is already registered. Sign in instead.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument();
  });
});
