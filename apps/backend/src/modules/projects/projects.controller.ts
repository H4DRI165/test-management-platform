import type { RequestHandler } from 'express';
import {
  listProjectsQuerySchema,
  type CreateProjectInput,
  type UpdateProjectInput,
} from '@tmp/shared';
import { getAuth } from '../../lib/auth-context';
import { getProject } from '../../lib/project-context';
import * as projectsService from './projects.service';

type BodyHandler<Body> = RequestHandler<Record<string, string>, unknown, Body>;

// Express 5 makes req.query read-only, so the query is parsed here, not in `validate`.
export const list: RequestHandler = async (req, res) => {
  const query = listProjectsQuerySchema.parse(req.query);
  const { items, meta } = await projectsService.listProjects(getAuth(req), query);
  res.json({ data: items, meta });
};

export const create: BodyHandler<CreateProjectInput> = async (req, res) => {
  const project = await projectsService.createProject(getAuth(req), req.body);
  res.status(201).json({ data: { project } });
};

export const getOne: RequestHandler = async (req, res) => {
  const project = await projectsService.getProject(getAuth(req), getProject(req).id);
  res.json({ data: { project } });
};

export const update: BodyHandler<UpdateProjectInput> = async (req, res) => {
  const project = await projectsService.updateProject(getAuth(req), getProject(req).id, req.body);
  res.json({ data: { project } });
};

export const archive: RequestHandler = async (req, res) => {
  const project = await projectsService.archiveProject(getAuth(req), getProject(req).id);
  res.json({ data: { project } });
};

export const unarchive: RequestHandler = async (req, res) => {
  const project = await projectsService.unarchiveProject(getAuth(req), getProject(req).id);
  res.json({ data: { project } });
};