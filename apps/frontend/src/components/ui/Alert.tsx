import type { ReactNode } from 'react';

// Full class names are written out so Tailwind can detect them.
const VARIANTS = {
  error: { box: 'border-l-fail bg-fail-soft', role: 'alert' },
  success: { box: 'border-l-pass bg-pass-soft', role: 'status' },
} as const;

export function Alert({
  variant,
  children,
}: {
  variant: keyof typeof VARIANTS;
  children: ReactNode;
}) {
  const style = VARIANTS[variant];
  return (
    <div role={style.role} className={`rounded-control border-l-4 px-4 py-3 text-sm ${style.box}`}>
      {children}
    </div>
  );
}
