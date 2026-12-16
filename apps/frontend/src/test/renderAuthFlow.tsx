import { render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthLayout } from '../features/auth/components/AuthLayout';
import { PublicOnly } from '../features/auth/components/PublicOnly';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { RegisterPage } from '../features/auth/pages/RegisterPage';
import { ProfilePage } from '../features/profile/pages/ProfilePage';

type Entries = ComponentProps<typeof MemoryRouter>['initialEntries'];

/** The real auth routes and guards, with tiny stand-ins for the protected screens. */
export function renderAuthFlow(initialEntries: Entries = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route element={<PublicOnly />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>
        <Route element={<RequireAuth />}>
          <Route index element={<p>Home screen</p>} />
          <Route path="/projects" element={<p>Projects screen</p>} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}
