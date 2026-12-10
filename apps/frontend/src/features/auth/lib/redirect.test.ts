import { describe, expect, it } from 'vitest';
import { readFrom, wasJustRegistered } from './redirect';

describe('readFrom', () => {
  it('falls back to "/" without usable state', () => {
    expect(readFrom(undefined)).toBe('/');
    expect(readFrom(null)).toBe('/');
    expect(readFrom('/projects')).toBe('/');
    expect(readFrom({})).toBe('/');
  });

  it('returns an internal path with its query string', () => {
    expect(readFrom({ from: '/projects?tab=runs' })).toBe('/projects?tab=runs');
  });

  it('rejects external and malformed targets', () => {
    expect(readFrom({ from: '//evil.example' })).toBe('/');
    expect(readFrom({ from: 'https://evil.example' })).toBe('/');
    expect(readFrom({ from: '/\\evil.example' })).toBe('/');
    expect(readFrom({ from: 42 })).toBe('/');
  });
});

describe('wasJustRegistered', () => {
  it('is true only for { registered: true }', () => {
    expect(wasJustRegistered({ registered: true })).toBe(true);
    expect(wasJustRegistered({ registered: 'yes' })).toBe(false);
    expect(wasJustRegistered(undefined)).toBe(false);
  });
});
