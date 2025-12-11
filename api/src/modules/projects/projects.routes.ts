import { FastifyInstance } from "fastify";
import { toOpenApiSchema } from "../../utils/schema.js";
import {
  listProjectsHandler,
  listAllProjectsHandler,
  createProjectHandler,
  getProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
} from "./projects.controller.js";
import {
  projectSchema,
  projectWithOwnerSchema,
  createProjectSchema,
  updateProjectSchema,
  listProjectsQuerySchema,
  projectListResponseSchema,
  adminProjectListResponseSchema,
} from "./projects.schema.js";
import { requireAuth, requireAdmin } from "../../plugins/auth.js";
import { handleGetProjectSessions } from "../sessions/sessions.controller.js";
import { $ref } from "../../plugins/schemas.js";

/**
 * Project routes for regular users
 */
export async function projectRoutes(fastify: FastifyInstance): Promise<void> {
  // GET /v1/projects - List user's projects
  fastify.get(
    "/",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "List projects",
        description: "Get all projects owned by the current user",
        security: [{ bearerAuth: [] }],
        querystring: toOpenApiSchema(listProjectsQuerySchema),
        response: {
          200: toOpenApiSchema(projectListResponseSchema),
        },
      },
    },
    listProjectsHandler,
  );

  // POST /v1/projects - Create a new project
  fastify.post(
    "/",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "Create project",
        description: "Create a new project",
        security: [{ bearerAuth: [] }],
        body: toOpenApiSchema(createProjectSchema),
        response: {
          201: toOpenApiSchema(projectSchema),
        },
      },
    },
    createProjectHandler,
  );

  // GET /v1/projects/:id - Get project by ID
  fastify.get(
    "/:id",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "Get project",
        description: "Get project details by ID",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        response: {
          200: toOpenApiSchema(projectSchema),
        },
      },
    },
    getProjectHandler,
  );

  // PATCH /v1/projects/:id - Update project
  fastify.patch(
    "/:id",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "Update project",
        description: "Update project details. Default projects cannot be modified.",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        body: toOpenApiSchema(updateProjectSchema),
        response: {
          200: toOpenApiSchema(projectSchema),
        },
      },
    },
    updateProjectHandler,
  );

  // DELETE /v1/projects/:id - Delete project
  fastify.delete(
    "/:id",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "Delete project",
        description: "Delete a project. Default projects cannot be deleted.",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        response: {
          200: {
            type: "object",
            properties: {
              message: { type: "string" },
            },
          },
        },
      },
    },
    deleteProjectHandler,
  );

  // GET /v1/projects/:id/sessions - Get sessions for a project
  fastify.get(
    "/:id/sessions",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Projects"],
        summary: "Get project sessions",
        description: "Get all sessions for a specific project",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        querystring: {
          type: "object",
          properties: {
            limit: { type: "number", default: 20 },
            offset: { type: "number", default: 0 },
            status: { type: "string", enum: ["live", "released", "timeout", "error"] },
          },
        },
        response: {
          200: $ref("MultipleSessions"),
        },
      },
    },
    async (request, reply) => {
      // Rewrite params for handler compatibility
      const modifiedRequest = Object.assign({}, request, {
        params: { projectId: (request.params as { id: string }).id },
      });
      return handleGetProjectSessions(fastify, modifiedRequest as any, reply);
    },
  );
}

/**
 * Admin project routes
 */
export async function adminProjectRoutes(fastify: FastifyInstance): Promise<void> {
  // GET /v1/admin/projects - List all projects (admin only)
  fastify.get(
    "/",
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ["Admin - Projects"],
        summary: "List all projects",
        description: "Get all projects across all users (admin only)",
        security: [{ bearerAuth: [] }],
        querystring: toOpenApiSchema(listProjectsQuerySchema),
        response: {
          200: toOpenApiSchema(adminProjectListResponseSchema),
        },
      },
    },
    listAllProjectsHandler,
  );
}
