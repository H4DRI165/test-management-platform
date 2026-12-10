function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Where to go after sign in. Internal paths only: "//host" and "https://host" would be open redirects. */
export function readFrom(state: unknown): string {
  if (!isRecord(state)) return '/';
  const from = state.from;
  if (typeof from !== 'string') return '/';
  const internal = from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/\\');
  return internal ? from : '/';
}

/** True when the register page sent the user here after creating an account. */
export function wasJustRegistered(state: unknown): boolean {
  return isRecord(state) && state.registered === true;
}
