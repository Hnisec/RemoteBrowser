import { FastifyRequest, FastifyReply, FastifyInstance } from "fastify";
import { userRepository } from "../../database/repositories/user.repository.js";
import { projectRepository } from "../../database/repositories/project.repository.js";
import { browserSessionRepository } from "../../database/repositories/browser-session.repository.js";
import { quotaService } from "../../services/quota.service.js";
import type { SystemStats } from "./system.schema.js";

// Store server start time for uptime calculation
const serverStartTime = Date.now();

/**
 * Get system statistics (admin only)
 * GET /v1/admin/system/stats
 */
export async function getSystemStatsHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<SystemStats> {
  const server = request.server as FastifyInstance;

  // Get user stats
  const [totalUsers, adminCount, userCount] = await Promise.all([
    userRepository.count(),
    userRepository.countByRole("admin"),
    userRepository.countByRole("user"),
  ]);

  // Get active/inactive user counts
  const { users: allUsers } = await userRepository.findAll({ limit: 1000 });
  const activeUserCount = allUsers.filter((u) => u.is_active).length;
  const inactiveUserCount = allUsers.filter((u) => !u.is_active).length;

  // Get project stats
  const totalProjects = await projectRepository.count();

  // Get session stats
  const [activeSessionsDb, runningSessionsMemory] = await Promise.all([
    browserSessionRepository.countActive(),
    server.sessionService.getAllSessions(),
  ]);
  const activeSessions = runningSessionsMemory.length;

  // Get total sessions from database
  const { total: totalSessions } = await browserSessionRepository.findAll({ limit: 1 });

  // Get system info
  const memUsage = process.memoryUsage();
  const totalMemory = memUsage.heapTotal;
  const usedMemory = memUsage.heapUsed;

  // Get quota config
  const quotaConfig = quotaService.getQuotaConfig();

  return {
    users: {
      total: totalUsers,
      admins: adminCount,
      regularUsers: userCount,
      active: activeUserCount,
      inactive: inactiveUserCount,
    },
    projects: {
      total: totalProjects,
    },
    sessions: {
      active: activeSessions,
      total: totalSessions,
    },
    system: {
      uptime: Date.now() - serverStartTime,
      memoryUsage: {
        used: usedMemory,
        total: totalMemory,
        percentage: Math.round((usedMemory / totalMemory) * 100),
      },
      nodeVersion: process.version,
    },
    quotas: {
      maxGlobalSessions: quotaConfig.maxGlobalSessions,
      maxUserSessions: quotaConfig.maxUserSessions,
    },
  };
}
