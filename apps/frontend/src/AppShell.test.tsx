import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from './AppShell';
import { setSession } from './lib/session';
import { TEST_USER } from './test/http';

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<p>Overview page</p>} />
          <Route path="/profile" element={<p>Profile page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  setSession(TEST_USER, 'token-1');
});

describe('AppShell', () => {
  it('shows the signed-in user name', () => {
    renderShell();
    expect(screen.getByText('Quinn')).toBeInTheDocument();
  });

  it('has a Profile link that opens the profile route', async () => {
    renderShell();

    const link = screen.getByRole('link', { name: 'Profile' });
    expect(link).toHaveAttribute('href', '/profile');

    await userEvent.setup().click(link);
    expect(await screen.findByText('Profile page')).toBeInTheDocument();
  });
});
