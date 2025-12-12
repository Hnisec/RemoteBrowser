import { FastifyRequest } from "fastify";
import { auditLogRepository } from "../database/repositories/audit-log.repository.js";
import type { AuditAction } from "../database/models/audit-log.model.js";

/**
 * Helper to extract client info from request
 */
function getClientInfo(request?: FastifyRequest): { ipAddress?: string; userAgent?: string } {
  if (!request) {
    return {};
  }

  // Get IP address (consider proxy headers)
  const ipAddress =
    (request.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    request.headers["x-real-ip"]?.toString() ||
    request.ip;

  const userAgent = request.headers["user-agent"];

  return { ipAddress, userAgent };
}

/**
 * Audit Service - Provides convenient methods for logging audit events
 */
export const auditService = {
  /**
   * Log a user login event
   */
  async logLogin(userId: string, username: string, request?: FastifyRequest): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("user.login", {
      userId,
      resourceType: "user",
      resourceId: userId,
      details: { username },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a user logout event
   */
  async logLogout(userId: string, username: string, request?: FastifyRequest): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("user.logout", {
      userId,
      resourceType: "user",
      resourceId: userId,
      details: { username },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a project creation event
   */
  async logProjectCreate(
    userId: string,
    projectId: string,
    projectName: string,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("project.create", {
      userId,
      resourceType: "project",
      resourceId: projectId,
      details: { projectName },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a project update event
   */
  async logProjectUpdate(
    userId: string,
    projectId: string,
    projectName: string,
    changes: Record<string, unknown>,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("project.update", {
      userId,
      resourceType: "project",
      resourceId: projectId,
      details: { projectName, changes },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a project deletion event
   */
  async logProjectDelete(
    userId: string,
    projectId: string,
    projectName: string,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("project.delete", {
      userId,
      resourceType: "project",
      resourceId: projectId,
      details: { projectName },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a session creation event
   */
  async logSessionCreate(
    userId: string,
    sessionId: string,
    sessionName?: string,
    projectId?: string,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("session.create", {
      userId,
      resourceType: "session",
      resourceId: sessionId,
      details: { sessionName, projectId },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log a session release event
   */
  async logSessionRelease(
    userId: string | undefined,
    sessionId: string,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("session.release", {
      userId,
      resourceType: "session",
      resourceId: sessionId,
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log admin creating a user
   */
  async logAdminUserCreate(
    adminUserId: string,
    newUserId: string,
    newUsername: string,
    newUserRole: string,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("admin.user_create", {
      userId: adminUserId,
      resourceType: "user",
      resourceId: newUserId,
      details: { newUsername, newUserRole },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log admin updating a user
   */
  async logAdminUserUpdate(
    adminUserId: string,
    targetUserId: string,
    targetUsername: string,
    changes: Record<string, unknown>,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("admin.user_update", {
      userId: adminUserId,
      resourceType: "user",
      resourceId: targetUserId,
      details: { targetUsername, changes },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log admin disabling/enabling a user
   */
  async logAdminUserToggleStatus(
    adminUserId: string,
    targetUserId: string,
    targetUsername: string,
    newStatus: boolean,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("admin.user_disable", {
      userId: adminUserId,
      resourceType: "user",
      resourceId: targetUserId,
      details: { targetUsername, newStatus, action: newStatus ? "enabled" : "disabled" },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log user password change
   */
  async logPasswordChange(userId: string, request?: FastifyRequest): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("user.update", {
      userId,
      resourceType: "user",
      resourceId: userId,
      details: { action: "password_change" },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Log user email update
   */
  async logEmailUpdate(
    userId: string,
    newEmail: string | null,
    request?: FastifyRequest,
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(request);
    await auditLogRepository.log("user.update", {
      userId,
      resourceType: "user",
      resourceId: userId,
      details: { action: "email_update", newEmail },
      ipAddress,
      userAgent,
    });
  },

  /**
   * Generic log method for custom actions
   */
  async log(
    action: AuditAction,
    options: {
      userId?: string;
      resourceType?: string;
      resourceId?: string;
      details?: Record<string, unknown>;
      request?: FastifyRequest;
    },
  ): Promise<void> {
    const { ipAddress, userAgent } = getClientInfo(options.request);
    await auditLogRepository.log(action, {
      userId: options.userId,
      resourceType: options.resourceType,
      resourceId: options.resourceId,
      details: options.details,
      ipAddress,
      userAgent,
    });
  },
};
