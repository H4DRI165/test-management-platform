import type { ProjectRole, SystemRole } from '@tmp/shared';

declare global {
  namespace Express {
    interface Request {
      // Set by the `authenticate` middleware. Undefined on public routes.
      auth?: {
        userId: string;
        systemRole: SystemRole;
      };
      // Set by the `projectContext` middleware. Undefined outside project routes.
      project?: {
        id: string;
        archivedAt: Date | null;
        role: ProjectRole;
      };
    }
  }
}