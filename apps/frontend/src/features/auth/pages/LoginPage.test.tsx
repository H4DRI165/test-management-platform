import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getSession } from '../../../lib/session';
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

async function submitCredentials(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage', () => {
  it('shows field errors and does not call the API on an empty form', async () => {
    renderAuthFlow();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs in and opens the home screen', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: { user: TEST_USER, accessToken: 'token-1' } }),
    );
    renderAuthFlow();

    await submitCredentials('QA@Example.com', 'correct-horse-battery');

    expect(await screen.findByText('Home screen')).toBeInTheDocument();
    expect(getSession().status).toBe('authenticated');
    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/auth/login');
    const sent: unknown = JSON.parse(String(call.body));
    expect(sent).toEqual({ email: 'qa@example.com', password: 'correct-horse-battery' });
  });

  it('returns to the page that required sign in', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: { user: TEST_USER, accessToken: 'token-1' } }),
    );
    renderAuthFlow(['/projects']);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    await submitCredentials('qa@example.com', 'correct-horse-battery');

    expect(await screen.findByText('Projects screen')).toBeInTheDocument();
  });

  it('shows one message for a wrong password and stays anonymous', async () => {
    fetchMock.mockResolvedValue(errorResponse(401, 'INVALID_CREDENTIALS'));
    renderAuthFlow();

    await submitCredentials('qa@example.com', 'wrong-password-1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(getSession().status).toBe('anonymous');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a connection message when the server is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderAuthFlow();

    await submitCredentials('qa@example.com', 'correct-horse-battery');

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });

  it('shows a notice after registration', () => {
    renderAuthFlow([{ pathname: '/login', state: { registered: true } }]);
    expect(screen.getByText('Account created. Sign in to continue.')).toBeInTheDocument();
  });
});
