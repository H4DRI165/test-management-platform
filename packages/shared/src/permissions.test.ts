import { describe, expect, it } from 'vitest';
import { PERMISSIONS, hasPermission, type Permission } from './permissions';

describe('permission map', () => {
  it('lets every project role read and comment', () => {
    for (const role of ['ADMIN', 'QA', 'DEVELOPER'] as const) {
      expect(hasPermission(role, 'project:read')).toBe(true);
      expect(hasPermission(role, 'defect:comment')).toBe(true);
    }
  });

  it.each<Permission>(['project:update', 'member:manage'])('%s is ADMIN only', (permission) => {
    expect(hasPermission('ADMIN', permission)).toBe(true);
    expect(hasPermission('QA', permission)).toBe(false);
    expect(hasPermission('DEVELOPER', permission)).toBe(false);
  });

  it.each<Permission>([
    'case:write',
    'run:write',
    'result:record',
    'defect:create',
    'defect:verify',
  ])('%s is allowed for ADMIN and QA but not DEVELOPER', (permission) => {
    expect(hasPermission('ADMIN', permission)).toBe(true);
    expect(hasPermission('QA', permission)).toBe(true);
    expect(hasPermission('DEVELOPER', permission)).toBe(false);
  });

  it('defines no permission with an empty role list', () => {
    for (const roles of Object.values(PERMISSIONS)) {
      expect(roles.length).toBeGreaterThan(0);
    }
  });
});
