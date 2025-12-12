import { FastifyRequest, FastifyReply } from "fastify";
import { projectRepository } from "../../database/repositories/project.repository.js";
import { Errors } from "../../utils/errors.js";
import { auditService } from "../../services/audit.service.js";
import type {
  ProjectResponse,
  ProjectListResponse,
  AdminProjectListResponse,
} from "./projects.schema.js";
import type { Project, ProjectWithOwner } from "../../database/models/project.model.js";

/**
 * Convert Project to API response
 */
function toProjectResponse(project: Project): ProjectResponse {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    owner_id: project.owner_id,
    is_default: project.is_default,
    created_at: project.created_at.toISOString(),
    updated_at: project.updated_at.toISOString(),
  };
}

/**
 * Convert ProjectWithOwner to API response
 */
function toProjectWithOwnerResponse(project: ProjectWithOwner) {
  return {
    ...toProjectResponse(project),
    owner_username: project.owner_username,
  };
}

/**
 * List projects for the current user
 * GET /v1/projects
 */
export async function listProjectsHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<ProjectListResponse> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const query = request.query as { limit?: number; offset?: number };
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;

  const { projects, total } = await projectRepository.findByOwner(request.user.userId, {
    limit,
    offset,
  });

  return {
    projects: projects.map(toProjectResponse),
    total,
    limit,
    offset,
  };
}

/**
 * List all projects (admin only)
 * GET /v1/admin/projects
 */
export async function listAllProjectsHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AdminProjectListResponse> {
  const query = request.query as { limit?: number; offset?: number; search?: string };
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;
  const search = query.search;

  const { projects, total } = await projectRepository.findAll({
    limit,
    offset,
    search,
  });

  return {
    projects: projects.map(toProjectWithOwnerResponse),
    total,
    limit,
    offset,
  };
}

/**
 * Create a new project
 * POST /v1/projects
 */
export async function createProjectHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<ProjectResponse> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const body = request.body as { name: string; description?: string };

  const project = await projectRepository.create({
    name: body.name,
    description: body.description,
    owner_id: request.user.userId,
  });

  // Log audit event
  await auditService.logProjectCreate(request.user.userId, project.id, project.name, request);

  reply.status(201);
  return toProjectResponse(project);
}

/**
 * Get project by ID
 * GET /v1/projects/:id
 */
export async function getProjectHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<ProjectResponse> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const params = request.params as { id: string };
  const project = await projectRepository.findById(params.id);

  if (!project) {
    throw Errors.projectNotFound(params.id);
  }

  // Check ownership (unless admin)
  if (project.owner_id !== request.user.userId && request.user.role !== "admin") {
    throw Errors.accessDenied("project");
  }

  return toProjectResponse(project);
}

/**
 * Update project
 * PATCH /v1/projects/:id
 */
export async function updateProjectHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<ProjectResponse> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const params = request.params as { id: string };
  const body = request.body as { name?: string; description?: string | null };

  // First check if project exists and user has access
  const existingProject = await projectRepository.findById(params.id);

  if (!existingProject) {
    throw Errors.projectNotFound(params.id);
  }

  // Check ownership (unless admin)
  if (existingProject.owner_id !== request.user.userId && request.user.role !== "admin") {
    throw Errors.accessDenied("project");
  }

  // Update will throw if it's a default project
  const updateInput: { name?: string; description?: string } = {};
  if (body.name !== undefined) {
    updateInput.name = body.name;
  }
  if (body.description !== undefined) {
    updateInput.description = body.description ?? undefined;
  }

  const project = await projectRepository.update(params.id, updateInput);

  if (!project) {
    throw Errors.projectNotFound(params.id);
  }

  // Log audit event
  await auditService.logProjectUpdate(
    request.user.userId,
    project.id,
    project.name,
    updateInput,
    request,
  );

  return toProjectResponse(project);
}

/**
 * Delete project
 * DELETE /v1/projects/:id
 */
export async function deleteProjectHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ message: string }> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const params = request.params as { id: string };

  // First check if project exists and user has access
  const existingProject = await projectRepository.findById(params.id);

  if (!existingProject) {
    throw Errors.projectNotFound(params.id);
  }

  // Check ownership (unless admin)
  if (existingProject.owner_id !== request.user.userId && request.user.role !== "admin") {
    throw Errors.accessDenied("project");
  }

  // Delete will throw if it's a default project
  const deleted = await projectRepository.delete(params.id);

  if (!deleted) {
    throw Errors.projectNotFound(params.id);
  }

  // Log audit event
  await auditService.logProjectDelete(
    request.user.userId,
    params.id,
    existingProject.name,
    request,
  );

  return { message: "Project deleted successfully" };
}
