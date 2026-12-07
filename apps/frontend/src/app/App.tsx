import { Route, Routes } from 'react-router';
import { NotFoundPage } from '../features/system/pages/NotFoundPage';

import { StatusPage } from '../features/system/pages/StatusPage';
import { AppShell } from '../AppShell';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<StatusPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
