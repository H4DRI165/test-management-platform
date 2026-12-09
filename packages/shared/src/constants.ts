// CSRF defence for cookie-authenticated endpoints (/auth/refresh, /auth/logout).
// A cross-site page cannot set a custom header without a CORS preflight, and CORS is off.
export const CSRF_HEADER = 'X-Requested-With';
export const CSRF_HEADER_VALUE = 'tmp-web';
