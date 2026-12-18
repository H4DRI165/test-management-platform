import { describe, expect, it } from 'vitest';
import {
  createProjectSchema,
  listProjectsQuerySchema,
  projectIdParamSchema,
  updateProjectSchema,
} from './projects';

describe('createProjectSchema', () => {
  it('trims name and description', () => {
    const result = createProjectSchema.parse({ name: '  Shop  ', description: '  Web shop ' });
    expect(result).toEqual({ name: 'Shop', description: 'Web shop' });
  });

  it('requires a name', () => {
    expect(createProjectSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(createProjectSchema.safeParse({}).success).toBe(false);
  });

  it('rejects unknown fields such as createdById', () => {
    expect(createProjectSchema.safeParse({ name: 'X', createdById: 'abc' }).success).toBe(false);
  });
});

describe('updateProjectSchema', () => {
  it('accepts name only, and a null description', () => {
    expect(updateProjectSchema.safeParse({ name: 'New' }).success).toBe(true);
    expect(updateProjectSchema.safeParse({ description: null }).success).toBe(true);
  });

  it('rejects an empty object and unknown fields', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
    expect(updateProjectSchema.safeParse({ name: 'X', archivedAt: null }).success).toBe(false);
  });
});

describe('listProjectsQuerySchema', () => {
  it('applies defaults', () => {
    expect(listProjectsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20, archived: false });
  });

  it('turns archived "true" into a boolean and rejects other values', () => {
    expect(listProjectsQuerySchema.parse({ archived: 'true' }).archived).toBe(true);
    expect(listProjectsQuerySchema.safeParse({ archived: 'yes' }).success).toBe(false);
  });

  it('rejects unknown query parameters', () => {
    expect(listProjectsQuerySchema.safeParse({ sort: 'name' }).success).toBe(false);
  });
});

describe('projectIdParamSchema', () => {
  it('requires a UUID', () => {
    expect(projectIdParamSchema.safeParse({ projectId: 'nope' }).success).toBe(false);
  });
});