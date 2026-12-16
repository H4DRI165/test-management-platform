// One-shot flag: the password was just changed, so the user was signed out.
// Module state, not router state: the RequireAuth redirect to /login would race
// with a navigate() call from the profile page. Never persisted.
let passwordChanged = false;

export function markPasswordChanged(): void {
  passwordChanged = true;
}

export function wasPasswordChanged(): boolean {
  return passwordChanged;
}

export function resetPasswordChanged(): void {
  passwordChanged = false;
}
