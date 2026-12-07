import type { UseQueryResult } from '@tanstack/react-query';
import { PROJECT_ROLES, type ExecutionStatus, type ProjectRole } from '@tmp/shared';
import { Button } from '../../../components/ui/Button';
import { Panel } from '../../../components/ui/Panel';
import { StatusBadge, statusStripe } from '../../../components/ui/StatusBadge';
import { useLiveness, useReadiness } from '../api/useHealth';

const RESULT_STATUSES: { status: ExecutionStatus; meaning: string }[] = [
  { status: 'PASSED', meaning: 'The latest result matched the expected result.' },
  { status: 'FAILED', meaning: 'The latest result did not match. A defect can be linked to it.' },
  { status: 'BLOCKED', meaning: 'The test could not be completed.' },
  { status: 'NOT_RUN', meaning: 'No result has been recorded yet.' },
];

const ROLES: Record<ProjectRole, { label: string; meaning: string }> = {
  ADMIN: { label: 'Admin', meaning: 'Manages the project, its members and its settings.' },
  QA: { label: 'QA', meaning: 'Writes test cases, runs them and reports defects.' },
  DEVELOPER: {
    label: 'Developer',
    meaning: 'Follows defects and fixes the ones assigned to them.',
  },
};

function ConnectionRow({
  title,
  detail,
  query,
}: {
  title: string;
  detail: string;
  query: UseQueryResult<unknown, Error>;
}) {
  const status: ExecutionStatus = query.isPending ? 'NOT_RUN' : query.isError ? 'FAILED' : 'PASSED';
  const label = query.isPending ? 'Checking' : query.isError ? 'Unreachable' : 'Connected';

  return (
    <li
      className={`flex items-center justify-between gap-4 border-l-4 px-5 py-4 ${statusStripe(status)}`}
    >
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{query.isError ? query.error.message : detail}</p>
      </div>
      <StatusBadge status={status} label={label} />
    </li>
  );
}

export function StatusPage() {
  const liveness = useLiveness();
  const readiness = useReadiness();

  function checkAgain() {
    void Promise.all([liveness.refetch(), readiness.refetch()]);
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold">Test management platform</h1>
        <p className="mt-2 max-w-prose text-muted">
          Plan test cases, run them and track defects in one place. Every result stays tied to the
          exact version of the test case that was executed.
        </p>
      </header>

      <Panel title="Connection" description="Checks the API and the database through /api/v1.">
        <ul className="divide-y divide-line">
          <ConnectionRow title="API" detail="Responding to requests." query={liveness} />
          <ConnectionRow title="Database" detail="Ready to store results." query={readiness} />
        </ul>
        <div className="border-t border-line px-5 py-3">
          <Button variant="secondary" onClick={checkAgain}>
            Check again
          </Button>
        </div>
      </Panel>

      <Panel
        title="Result statuses"
        description="The same colours and names appear on every screen."
      >
        <ul className="divide-y divide-line">
          {RESULT_STATUSES.map(({ status, meaning }) => (
            <li
              key={status}
              className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-l-4 px-5 py-3 ${statusStripe(status)}`}
            >
              <span className="w-24 shrink-0">
                <StatusBadge status={status} />
              </span>
              <span className="text-sm text-muted">{meaning}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Project roles">
        <dl className="divide-y divide-line">
          {PROJECT_ROLES.map((role) => (
            <div key={role} className="flex flex-wrap gap-x-4 gap-y-1 px-5 py-3">
              <dt className="w-24 shrink-0 font-medium">{ROLES[role].label}</dt>
              <dd className="text-sm text-muted">{ROLES[role].meaning}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
