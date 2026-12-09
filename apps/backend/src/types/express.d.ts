import type { SystemRole } from '@tmp/shared';

// Set by the `authenticate` middleware. Undefined on public routes.
declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        systemRole: SystemRole;
      };
    }
  }
}
