import { Outlet } from 'react-router';
import { BrandMark } from '../../../components/ui/BrandMark';

export function AuthLayout() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="font-semibold tracking-tight">Test Management</span>
        </div>
        <Outlet />
      </div>
    </main>
  );
}
