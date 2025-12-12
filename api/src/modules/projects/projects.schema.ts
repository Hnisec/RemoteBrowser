import { z } from "zod";

// Project response schema
export const projectSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  owner_id: z.string().uuid(),
  is_default: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const projectWithOwnerSchema = projectSchema.extend({
  owner_username: z.string(),
});

// Create project input
export const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(100, "Project name is too long"),
  description: z.string().max(500, "Description is too long").optional(),
});

// Update project input
export const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
});

// List projects query params
export const listProjectsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

// Project list response
export const projectListResponseSchema = z.object({
  projects: z.array(projectSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

// Admin project list response (with owner info)
export const adminProjectListResponseSchema = z.object({
  projects: z.array(projectWithOwnerSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

// Types
export type ProjectResponse = z.infer<typeof projectSchema>;
export type ProjectWithOwnerResponse = z.infer<typeof projectWithOwnerSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;
export type AdminProjectListResponse = z.infer<typeof adminProjectListResponseSchema>;

// Schema for OpenAPI docs
const Project = projectSchema;
const ProjectWithOwner = projectWithOwnerSchema;
const CreateProject = createProjectSchema;
const UpdateProject = updateProjectSchema;
const ListProjectsQuery = listProjectsQuerySchema;
const ProjectListResponse = projectListResponseSchema;
const AdminProjectListResponse = adminProjectListResponseSchema;

export const projectsSchemas = {
  Project,
  ProjectWithOwner,
  CreateProject,
  UpdateProject,
  ListProjectsQuery,
  ProjectListResponse,
  AdminProjectListResponse,
};

export default projectsSchemas;
