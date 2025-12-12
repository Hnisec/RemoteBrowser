import { FastifyInstance } from "fastify";
import { requireAdmin } from "../../plugins/auth.js";
import { toOpenApiSchema } from "../../utils/schema.js";
import { getSystemStatsHandler } from "./system.controller.js";
import { systemStatsSchema } from "./system.schema.js";

export async function systemRoutes(fastify: FastifyInstance): Promise<void> {
  // All routes require admin authentication
  fastify.addHook("preHandler", requireAdmin);

  // GET /v1/admin/system/stats - Get system statistics
  fastify.get(
    "/stats",
    {
      schema: {
        tags: ["Admin - System"],
        summary: "Get system statistics",
        description:
          "Get comprehensive system statistics including users, projects, sessions, and system resources",
        security: [{ bearerAuth: [] }],
        response: {
          200: toOpenApiSchema(systemStatsSchema),
        },
      },
    },
    getSystemStatsHandler,
  );
}
