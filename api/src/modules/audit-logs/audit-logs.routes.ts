import { FastifyInstance } from "fastify";
import { requireAdmin } from "../../plugins/auth.js";
import { toOpenApiSchema } from "../../utils/schema.js";
import {
  getAuditLogsHandler,
  getAuditActionsHandler,
  getResourceTypesHandler,
} from "./audit-logs.controller.js";
import { auditLogQuerySchema, auditLogListResponseSchema } from "./audit-logs.schema.js";

export async function auditLogsRoutes(fastify: FastifyInstance): Promise<void> {
  // All routes require admin authentication
  fastify.addHook("preHandler", requireAdmin);

  // GET /v1/admin/audit-logs/actions - Get available actions (must be before /:id pattern)
  fastify.get(
    "/actions",
    {
      schema: {
        tags: ["Admin - Audit Logs"],
        summary: "Get available audit actions",
        description: "Get list of all available audit action types",
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              actions: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
        },
      },
    },
    getAuditActionsHandler,
  );

  // GET /v1/admin/audit-logs/resource-types - Get available resource types
  fastify.get(
    "/resource-types",
    {
      schema: {
        tags: ["Admin - Audit Logs"],
        summary: "Get available resource types",
        description: "Get list of all available resource types",
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              resourceTypes: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
        },
      },
    },
    getResourceTypesHandler,
  );

  // GET /v1/admin/audit-logs - List audit logs with filtering
  fastify.get(
    "/",
    {
      schema: {
        tags: ["Admin - Audit Logs"],
        summary: "List audit logs",
        description:
          "Get paginated list of audit logs with optional filtering by user, action, resource type, and date range",
        security: [{ bearerAuth: [] }],
        querystring: toOpenApiSchema(auditLogQuerySchema),
        response: {
          200: toOpenApiSchema(auditLogListResponseSchema),
        },
      },
    },
    getAuditLogsHandler,
  );
}
