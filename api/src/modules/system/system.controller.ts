import { FastifyRequest, FastifyReply, FastifyInstance } from "fastify";
import { userRepository } from "../../database/repositories/user.repository.js";
import { projectRepository } from "../../database/repositories/project.repository.js";
import { browserSessionRepository } from "../../database/repositories/browser-session.repository.js";
import { quotaService } from "../../services/quota.service.js";
import { getChromeProcessTree, aggregateProcessStats } from "../../utils/process-stats.js";
import type { SystemStats, BrowserSessionResource } from "./system.schema.js";

// Store server start time for uptime calculation
const serverStartTime = Date.now();

/**
 * Format bytes to human readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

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

  // Get browser session resource info
  const browserSessions: BrowserSessionResource[] = [];
  let totalBrowserCpu = 0;
  let totalBrowserMemory = 0;
  let totalBrowserProcesses = 0;

  for (const session of runningSessionsMemory) {
    const pid = session.sessionBrowser?.getPid();
    let cpu = 0;
    let memory = 0;
    let processCount = 0;

    if (pid) {
      try {
        const processes = await getChromeProcessTree(pid);
        const aggregated = aggregateProcessStats(processes);
        cpu = Math.round(aggregated.totalCpu * 10) / 10;
        memory = aggregated.totalMemory;
        processCount = aggregated.processCount;

        totalBrowserCpu += cpu;
        totalBrowserMemory += memory;
        totalBrowserProcesses += processCount;
      } catch {
        // Process might have exited
      }
    }

    // Get user and project names from database
    let userName: string | null = null;
    let projectName: string | null = null;

    if (session.userId) {
      const user = await userRepository.findById(session.userId);
      userName = user?.username || null;
    }

    if (session.projectId) {
      const project = await projectRepository.findById(session.projectId);
      projectName = project?.name || null;
    }

    browserSessions.push({
      sessionId: session.id,
      sessionName: session.name || null,
      userId: session.userId || null,
      userName,
      projectId: session.projectId || null,
      projectName,
      pid: pid || null,
      cpu,
      memory,
      memoryFormatted: formatBytes(memory),
      processCount,
      createdAt: session.createdAt,
      duration: Date.now() - new Date(session.createdAt).getTime(),
    });
  }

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
    browserSessions,
    browserResourceSummary: {
      totalCpu: Math.round(totalBrowserCpu * 10) / 10,
      totalMemory: totalBrowserMemory,
      totalMemoryFormatted: formatBytes(totalBrowserMemory),
      totalProcesses: totalBrowserProcesses,
    },
  };
}
