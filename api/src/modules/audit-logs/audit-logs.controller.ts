import { FastifyRequest, FastifyReply } from "fastify";
import { auditLogRepository } from "../../database/repositories/audit-log.repository.js";
import type { AuditLogQuery, AuditLogListResponse, AuditLogResponse } from "./audit-logs.schema.js";

/**
 * Get audit logs (admin only)
 * GET /v1/admin/audit-logs
 */
export async function getAuditLogsHandler(
  request: FastifyRequest<{ Querystring: AuditLogQuery }>,
  reply: FastifyReply,
): Promise<AuditLogListResponse> {
  const { limit, offset, userId, action, resourceType, startDate, endDate } = request.query;

  const { logs, total } = await auditLogRepository.findAll({
    limit,
    offset,
    userId,
    action,
    resourceType,
    startDate: startDate ? new Date(startDate) : undefined,
    endDate: endDate ? new Date(endDate) : undefined,
  });

  return {
    logs: logs.map(
      (log): AuditLogResponse => ({
        id: log.id,
        user_id: log.user_id,
        action: log.action,
        resource_type: log.resource_type,
        resource_id: log.resource_id,
        details: log.details,
        ip_address: log.ip_address,
        user_agent: log.user_agent,
        created_at: log.created_at.toISOString(),
      }),
    ),
    total,
    limit,
    offset,
  };
}

/**
 * Get available audit actions
 * GET /v1/admin/audit-logs/actions
 */
export async function getAuditActionsHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ actions: string[] }> {
  const actions = [
    "user.login",
    "user.logout",
    "user.create",
    "user.update",
    "user.delete",
    "project.create",
    "project.update",
    "project.delete",
    "session.create",
    "session.release",
    "admin.user_create",
    "admin.user_update",
    "admin.user_disable",
  ];

  return { actions };
}

/**
 * Get available resource types
 * GET /v1/admin/audit-logs/resource-types
 */
export async function getResourceTypesHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ resourceTypes: string[] }> {
  const resourceTypes = ["user", "project", "session"];

  return { resourceTypes };
}
