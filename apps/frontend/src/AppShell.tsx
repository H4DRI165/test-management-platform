import { NavLink, Outlet } from 'react-router';
import { BrandMark } from './components/ui/BrandMark';
import { signOut } from './features/auth/api/authApi';
import { useSession } from './lib/useSession';

const NAV_BASE = 'flex items-center justify-between rounded-control px-3 py-2 text-sm font-medium';

function navClass({ isActive }: { isActive: boolean }): string {
  return `${NAV_BASE} ${
    isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
  }`;
}

export function AppShell() {
  const session = useSession();

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[14.5rem_1fr]">
      <a
        href="#main"
        className="sr-only rounded-control bg-surface px-3 py-2 focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10"
      >
        Skip to content
      </a>

      <aside className="flex items-center gap-6 bg-ink px-4 py-3 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:gap-8 md:py-6">
        <div className="flex items-center gap-2.5 text-white">
          <BrandMark />
          <span className="font-semibold tracking-tight">Test Management</span>
        </div>

        <nav aria-label="Main" className="flex gap-1 md:flex-col">
          <NavLink to="/" end className={navClass}>
            Overview
          </NavLink>
          <span
            aria-disabled="true"
            title="Available soon"
            className={`${NAV_BASE} cursor-not-allowed gap-3 text-white/35`}
          >
            Projects
            <span className="text-xs">Soon</span>
          </span>
          <NavLink to="/profile" className={navClass}>
            Profile
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm md:ml-0 md:mt-auto md:flex-col md:items-stretch md:gap-1">
          {session.user ? (
            <p className="truncate font-medium text-white md:px-3" title={session.user.email}>
              {session.user.name}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            className={`${NAV_BASE} text-white/70 hover:bg-white/5 hover:text-white`}
          >
            Sign out
          </button>
        </div>
      </aside>

      <main id="main" className="px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-3xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
