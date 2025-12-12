import { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../../plugins/auth.js";
import { toOpenApiSchema } from "../../utils/schema.js";
import {
  getUsersHandler,
  getUserHandler,
  createUserHandler,
  updateUserHandler,
  deleteUserHandler,
  toggleUserStatusHandler,
  getUserStatsHandler,
} from "./users.controller.js";
import {
  userListQuerySchema,
  createUserSchema,
  updateUserSchema,
  userSchema,
  usersListResponseSchema,
} from "./users.schema.js";

import type { UpdateUserInput } from "./users.schema.js";

export async function adminUserRoutes(fastify: FastifyInstance): Promise<void> {
  // All routes require admin authentication
  fastify.addHook("preHandler", requireAdmin);

  // GET /v1/admin/users/stats - Get user statistics
  fastify.get(
    "/stats",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Get user statistics",
        description: "Get statistics about users (total, admins, regular users)",
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              total: { type: "number" },
              admins: { type: "number" },
              users: { type: "number" },
            },
          },
        },
      },
    },
    getUserStatsHandler,
  );

  // GET /v1/admin/users - List all users
  fastify.get(
    "/",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "List all users",
        description: "Get a paginated list of all users (admin only)",
        security: [{ bearerAuth: [] }],
        querystring: toOpenApiSchema(userListQuerySchema),
        response: {
          200: toOpenApiSchema(usersListResponseSchema),
        },
      },
    },
    getUsersHandler,
  );

  // GET /v1/admin/users/:id - Get a single user
  fastify.get<{ Params: { id: string } }>(
    "/:id",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Get a user",
        description: "Get a single user by ID (admin only)",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        response: {
          200: toOpenApiSchema(userSchema),
        },
      },
    },
    getUserHandler,
  );

  // POST /v1/admin/users - Create a new user
  fastify.post(
    "/",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Create a user",
        description: "Create a new user with the specified role (admin only)",
        security: [{ bearerAuth: [] }],
        body: toOpenApiSchema(createUserSchema),
        response: {
          201: toOpenApiSchema(userSchema),
        },
      },
    },
    createUserHandler,
  );

  // PATCH /v1/admin/users/:id - Update a user
  fastify.patch<{ Params: { id: string }; Body: UpdateUserInput }>(
    "/:id",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Update a user",
        description: "Update user information (admin only)",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        body: toOpenApiSchema(updateUserSchema),
        response: {
          200: toOpenApiSchema(userSchema),
        },
      },
    },
    updateUserHandler,
  );

  // DELETE /v1/admin/users/:id - Delete a user
  fastify.delete<{ Params: { id: string } }>(
    "/:id",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Delete a user",
        description: "Delete a user and all their data (admin only)",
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
    deleteUserHandler,
  );

  // POST /v1/admin/users/:id/toggle-status - Toggle user active status
  fastify.post<{ Params: { id: string } }>(
    "/:id/toggle-status",
    {
      schema: {
        tags: ["Admin - Users"],
        summary: "Toggle user status",
        description: "Enable or disable a user account (admin only)",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
          },
          required: ["id"],
        },
        response: {
          200: toOpenApiSchema(
            userSchema.extend({
              message: z.string(),
            }),
          ),
        },
      },
    },
    toggleUserStatusHandler,
  );
}
