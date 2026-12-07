export const SYSTEM_ROLES = ['ADMIN', 'USER'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PROJECT_ROLES = ['ADMIN', 'QA', 'DEVELOPER'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const TEST_TYPES = [
  'FUNCTIONAL',
  'REGRESSION',
  'SMOKE',
  'INTEGRATION',
  'SECURITY',
  'PERFORMANCE',
  'OTHER',
] as const;
export type TestType = (typeof TEST_TYPES)[number];

export const RUN_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const EXECUTION_STATUSES = ['NOT_RUN', 'PASSED', 'FAILED', 'BLOCKED'] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

export const RESULT_STATUSES = ['PASSED', 'FAILED', 'BLOCKED'] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const SEVERITIES = ['MINOR', 'MAJOR', 'CRITICAL', 'BLOCKER'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const DEFECT_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REOPENED'] as const;
export type DefectStatus = (typeof DEFECT_STATUSES)[number];

export const DEFECT_RESOLUTIONS = [
  'FIXED',
  'DUPLICATE',
  'WONT_FIX',
  'CANNOT_REPRODUCE',
  'BY_DESIGN',
] as const;
export type DefectResolution = (typeof DEFECT_RESOLUTIONS)[number];

export const DEFECT_EVENT_TYPES = [
  'CREATED',
  'STATUS_CHANGED',
  'ASSIGNED',
  'FIELD_UPDATED',
  'RESULT_LINKED',
  'RESULT_UNLINKED',
] as const;
export type DefectEventType = (typeof DEFECT_EVENT_TYPES)[number];
