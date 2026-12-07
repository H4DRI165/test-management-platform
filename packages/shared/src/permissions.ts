import type { ProjectRole } from './enums';

/**
 * Single source of truth for role-based permissions.
 * Matches the matrix in docs/requirements.md section 2.2.
 * Assignee-dependent rules (start/resolve/self-assign a defect) live in the services.
 * Keys for suites, defect edit/assign and run completion are added in M2 and M5.
 */
export const PERMISSIONS = {
  'project:read': ['ADMIN', 'QA', 'DEVELOPER'],
  'project:update': ['ADMIN'],
  'member:manage': ['ADMIN'],
  'case:write': ['ADMIN', 'QA'],
  'run:write': ['ADMIN', 'QA'],
  'result:record': ['ADMIN', 'QA'],
  'defect:create': ['ADMIN', 'QA'],
  'defect:verify': ['ADMIN', 'QA'],
  'defect:comment': ['ADMIN', 'QA', 'DEVELOPER'],
} as const satisfies Record<string, readonly ProjectRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: ProjectRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly ProjectRole[]).includes(role);
}
