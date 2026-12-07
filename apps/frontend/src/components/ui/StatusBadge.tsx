import type { ExecutionStatus } from '@tmp/shared';

// Full class names are written out so Tailwind can detect them.
const STATUS_STYLES: Record<ExecutionStatus, { label: string; badge: string; stripe: string }> = {
  NOT_RUN: { label: 'Not run', badge: 'bg-notrun-soft text-notrun', stripe: 'border-l-notrun' },
  PASSED: { label: 'Passed', badge: 'bg-pass-soft text-pass', stripe: 'border-l-pass' },
  FAILED: { label: 'Failed', badge: 'bg-fail-soft text-fail', stripe: 'border-l-fail' },
  BLOCKED: { label: 'Blocked', badge: 'bg-blocked-soft text-blocked', stripe: 'border-l-blocked' },
};

/** Left-edge ledger stripe for rows that represent a result. Combine with `border-l-4`. */
export function statusStripe(status: ExecutionStatus): string {
  return STATUS_STYLES[status].stripe;
}

export function StatusBadge({ status, label }: { status: ExecutionStatus; label?: string }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-control px-2 py-0.5 text-sm font-semibold ${style.badge}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label ?? style.label}
    </span>
  );
}
