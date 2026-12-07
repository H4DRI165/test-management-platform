import { NavLink, Outlet } from 'react-router';

const NAV_BASE = 'flex items-center justify-between rounded-control px-3 py-2 text-sm font-medium';

function BrandMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-7 shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="6" className="fill-accent-bright" />
      <path
        d="M7 12.5l3.2 3.2L17 8.8"
        fill="none"
        stroke="#14212b"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppShell() {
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
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${NAV_BASE} ${
                isActive
                  ? 'bg-white/10 text-white'
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`
            }
          >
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
        </nav>
      </aside>

      <main id="main" className="px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-3xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
