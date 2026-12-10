import type { ReactNode } from 'react';

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-panel border border-line bg-surface">
      <header className="border-b border-line px-6 py-5">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </header>
      <div className="px-6 py-5">{children}</div>
      <footer className="border-t border-line px-6 py-3 text-sm text-muted">{footer}</footer>
    </section>
  );
}
