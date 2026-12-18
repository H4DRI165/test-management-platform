import { Router } from 'express';
import { createProjectSchema, updateProjectSchema } from '@tmp/shared';
import { authenticate } from '../../middleware/authenticate';
import { projectContext } from '../../middleware/project-context';
import { requireActiveProject } from '../../middleware/require-active-project';
import { requirePermission } from '../../middleware/require-permission';
import { validate } from '../../middleware/validate';
import * as projectsController from './projects.controller';

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get('/', projectsController.list);
projectsRouter.post('/', validate(createProjectSchema), projectsController.create);

projectsRouter.get(
  '/:projectId',
  projectContext,
  requirePermission('project:read'),
  projectsController.getOne,
);
projectsRouter.patch(
  '/:projectId',
  projectContext,
  requirePermission('project:update'),
  requireActiveProject,
  validate(updateProjectSchema),
  projectsController.update,
);
projectsRouter.post(
  '/:projectId/archive',
  projectContext,
  requirePermission('project:update'),
  requireActiveProject,
  projectsController.archive,
);
// No requireActiveProject here: unarchive is the one write allowed on an archived project.
projectsRouter.post(
  '/:projectId/unarchive',
  projectContext,
  requirePermission('project:update'),
  projectsController.unarchive,
);