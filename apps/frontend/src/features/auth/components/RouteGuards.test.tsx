import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, resetSession, setSession } from '../../../lib/session';
import { TEST_USER } from '../../../test/http';
import { renderAuthFlow } from '../../../test/renderAuthFlow';

beforeEach(() => {
  resetSession();
});

describe('route guards', () => {
  it('show a loading screen until the session is known', () => {
    renderAuthFlow(['/']);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it('send an anonymous user to the sign in page', () => {
    clearSession();
    renderAuthFlow(['/projects']);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('let a signed-in user open a protected screen', () => {
    setSession(TEST_USER, 'token-1');
    renderAuthFlow(['/projects']);
    expect(screen.getByText('Projects screen')).toBeInTheDocument();
  });

  it('send a signed-in user away from sign in, to the page in "from"', () => {
    setSession(TEST_USER, 'token-1');
    renderAuthFlow([{ pathname: '/login', state: { from: '/projects' } }]);
    expect(screen.getByText('Projects screen')).toBeInTheDocument();
  });
});
