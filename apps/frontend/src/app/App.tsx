import { Route, Routes } from 'react-router';
import { AppShell } from '../AppShell';
import { AuthLayout } from '../features/auth/components/AuthLayout';
import { PublicOnly } from '../features/auth/components/PublicOnly';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { RegisterPage } from '../features/auth/pages/RegisterPage';
import { ProfilePage } from '../features/profile/pages/ProfilePage';
import { NotFoundPage } from '../features/system/pages/NotFoundPage';
import { StatusPage } from '../features/system/pages/StatusPage';

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<StatusPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
