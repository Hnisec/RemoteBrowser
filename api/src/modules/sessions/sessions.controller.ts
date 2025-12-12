import { CDPService } from "../../services/cdp/cdp.service.js";
import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getErrors, Errors } from "../../utils/errors.js";
import {
  CreateSessionRequest,
  SessionDetails,
  SessionStreamRequest,
  SessionListRequest,
} from "./sessions.schema.js";
import { CookieData } from "../../services/context/types.js";
import { getUrl, getBaseUrl } from "../../utils/url.js";
import { browserSessionRepository } from "../../database/repositories/browser-session.repository.js";
import { projectRepository } from "../../database/repositories/project.repository.js";
import { quotaService } from "../../services/quota.service.js";
import { auditService } from "../../services/audit.service.js";
import { getChromeProcessTree, aggregateProcessStats } from "../../utils/process-stats.js";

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
 * Browser session resource info for user stats
 */
export interface UserBrowserSessionResource {
  sessionId: string;
  sessionName: string | null;
  projectId: string | null;
  projectName: string | null;
  pid: number | null;
  cpu: number;
  memory: number;
  memoryFormatted: string;
  processCount: number;
  createdAt: string;
  duration: number;
}

/**
 * User stats response
 */
export interface UserStats {
  sessions: {
    active: number;
    total: number;
  };
  quota: {
    used: number;
    max: number;
  };
  browserSessions: UserBrowserSessionResource[];
  browserResourceSummary: {
    totalCpu: number;
    totalMemory: number;
    totalMemoryFormatted: string;
    totalProcesses: number;
  };
}

/**
 * Get user statistics (for regular users)
 * GET /v1/sessions/stats
 */
export const handleGetUserStats = async (
  server: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<UserStats> => {
  const userId = request.user?.userId;

  if (!userId) {
    throw Errors.tokenMissing();
  }

  // Get running sessions from memory that belong to this user
  const runningSessions = await server.sessionService.getAllSessions();
  const userRunningSessions = runningSessions.filter((s) => s.userId === userId);

  // Get total sessions count from database
  const { total: totalSessions } = await browserSessionRepository.findByUser(userId, { limit: 1 });

  // Get quota info
  const quotaConfig = quotaService.getQuotaConfig();

  // Get browser session resource info
  const browserSessions: UserBrowserSessionResource[] = [];
  let totalBrowserCpu = 0;
  let totalBrowserMemory = 0;
  let totalBrowserProcesses = 0;

  for (const session of userRunningSessions) {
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

    // Get project name from database
    let projectName: string | null = null;
    if (session.projectId) {
      const project = await projectRepository.findById(session.projectId);
      projectName = project?.name || null;
    }

    browserSessions.push({
      sessionId: session.id,
      sessionName: session.name || null,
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
    sessions: {
      active: userRunningSessions.length,
      total: totalSessions,
    },
    quota: {
      used: userRunningSessions.length,
      max: quotaConfig.maxUserSessions,
    },
    browserSessions,
    browserResourceSummary: {
      totalCpu: Math.round(totalBrowserCpu * 10) / 10,
      totalMemory: totalBrowserMemory,
      totalMemoryFormatted: formatBytes(totalBrowserMemory),
      totalProcesses: totalBrowserProcesses,
    },
  };
};

export const handleLaunchBrowserSession = async (
  server: FastifyInstance,
  request: CreateSessionRequest,
  reply: FastifyReply,
) => {
  try {
    const {
      sessionId,
      projectId,
      name,
      targetUrl,
      proxyUrl,
      userDataDir,
      persist,
      userAgent,
      sessionContext,
      extensions,
      logSinkUrl,
      timezone,
      dimensions,
      isSelenium,
      blockAds,
      optimizeBandwidth,
      extra,
      credentials,
      skipFingerprintInjection,
      userPreferences,
      deviceConfig,
      headless,
    } = request.body;

    // Get user from request (set by auth middleware if authenticated)
    const userId = request.user?.userId;

    // Check quota if user is authenticated
    if (userId) {
      const quotaCheck = await quotaService.checkQuota(userId);
      if (!quotaCheck.allowed) {
        if (quotaCheck.reason === "global_quota_exceeded") {
          throw Errors.globalQuotaExceeded(
            quotaCheck.currentGlobalSessions,
            quotaCheck.maxGlobalSessions,
          );
        } else {
          throw Errors.quotaExceeded(quotaCheck.currentUserSessions, quotaCheck.maxUserSessions);
        }
      }
    }

    // Determine project to use
    let resolvedProjectId = projectId;

    // If user is authenticated but no project specified, use default project
    if (userId && !projectId) {
      const defaultProject = await projectRepository.findDefaultByOwner(userId);
      if (defaultProject) {
        resolvedProjectId = defaultProject.id;
      }
    }

    // Validate project ownership if projectId is specified and user is authenticated
    if (userId && projectId) {
      const project = await projectRepository.findById(projectId);
      if (!project) {
        throw Errors.projectNotFound(projectId);
      }
      // Allow access if owner or admin
      if (project.owner_id !== userId && request.user?.role !== "admin") {
        throw Errors.accessDenied("project");
      }
    }

    const sessionDetails = await server.sessionService.startSession({
      sessionId,
      proxyUrl,
      userDataDir,
      persist,
      userAgent,
      sessionContext: sessionContext as {
        cookies?: CookieData[] | undefined;
        localStorage?: Record<string, Record<string, any>> | undefined;
      },
      extensions,
      logSinkUrl,
      timezone,
      dimensions,
      isSelenium,
      blockAds,
      optimizeBandwidth,
      extra: extra as Record<string, Record<string, string>> | undefined,
      credentials,
      skipFingerprintInjection,
      userPreferences,
      deviceConfig,
      headless,
      userId,
      projectId: resolvedProjectId,
      name,
      targetUrl,
    });

    // Save session to database if user is authenticated
    if (userId) {
      await browserSessionRepository.create({
        id: sessionDetails.id,
        user_id: userId,
        project_id: resolvedProjectId,
        name: name,
        target_url: targetUrl,
        config: request.body,
      });

      // Increment quota counter after successful session creation
      await quotaService.incrementSession(userId);

      // Log audit event
      await auditService.logSessionCreate(
        userId,
        sessionDetails.id,
        name,
        resolvedProjectId,
        request,
      );
    }

    // Add extended info to response
    const webViewerUrl = `${getBaseUrl()}?sessionId=${sessionDetails.id}`;

    return {
      ...sessionDetails,
      webViewerUrl,
      userId,
      projectId: resolvedProjectId,
      name,
      targetUrl,
    };
  } catch (e: any) {
    // Don't log quota exceeded errors as ERROR level (they're expected business logic)
    if (e.code !== "QUOTA_EXCEEDED" && e.code !== "GLOBAL_QUOTA_EXCEEDED") {
      server.log.error({ err: e }, "Failed launching browser session");
    }
    const error = getErrors(e);
    const statusCode = e.statusCode || 500;
    return reply.code(statusCode).send({ success: false, message: error, code: e.code });
  }
};

export const handleExitBrowserSession = async (
  server: FastifyInstance,
  request: FastifyRequest<{ Params?: { sessionId?: string } }>,
  reply: FastifyReply,
) => {
  try {
    // Get sessionId from URL params (/sessions/:sessionId/release)
    // or fallback to ending first available session (/sessions/release)
    const sessionId = request.params?.sessionId;

    // If user is authenticated, check session ownership
    const userId = request.user?.userId;
    const isAdmin = request.user?.role === "admin";

    // Get session from database to check ownership
    const dbSession = sessionId ? await browserSessionRepository.findById(sessionId) : null;

    // Security check: only allow release if:
    // 1. User is admin, OR
    // 2. User owns the session, OR
    // 3. Session has no owner (legacy/anonymous session), OR
    // 4. Session is currently running in memory (allows live view page to release)
    const runningSession = sessionId ? await server.sessionService.getSession(sessionId) : null;
    const isRunningSession = runningSession !== null;

    if (dbSession && dbSession.user_id && !isRunningSession) {
      // Session exists in DB with owner but not running - require auth
      if (!userId) {
        throw Errors.tokenMissing();
      }
      if (dbSession.user_id !== userId && !isAdmin) {
        throw Errors.accessDenied("session");
      }
    } else if (dbSession && dbSession.user_id && isRunningSession) {
      // Session is running - allow release from live view page
      // But still check ownership if user is authenticated
      if (userId && dbSession.user_id !== userId && !isAdmin) {
        throw Errors.accessDenied("session");
      }
      // If no userId, allow release for running sessions (live view page)
    }

    const sessionDetails = await server.sessionService.endSession(sessionId);

    // Update session status in database if session exists in DB
    if (sessionDetails && dbSession) {
      await browserSessionRepository.update(sessionDetails.id, {
        status: "released",
        ended_at: new Date(),
      });

      // Decrement quota counter if session had an owner
      if (dbSession.user_id) {
        await quotaService.decrementSession(dbSession.user_id);
      }

      // Log audit event
      await auditService.logSessionRelease(dbSession.user_id || userId, sessionDetails.id, request);
    }

    reply.send({
      success: true,
      ...sessionDetails,
      sessionBrowser: undefined,
      proxyServer: undefined,
    });
  } catch (e: any) {
    const error = getErrors(e);
    const statusCode = e.statusCode || 500;
    return reply.code(statusCode).send({ success: false, message: error });
  }
};

export const handleGetBrowserContext = async (
  browserService: CDPService,
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const context = await browserService.getBrowserState();
  return reply.send(context);
};

export const handleGetSessionDetails = async (
  server: FastifyInstance,
  request: FastifyRequest<{ Params: { sessionId: string } }>,
  reply: FastifyReply,
) => {
  const sessionId = request.params.sessionId;

  try {
    // First try to get from memory (running sessions)
    const session = await server.sessionService.getSession(sessionId);

    // If user is authenticated, check session ownership
    const userId = request.user?.userId;
    if (userId) {
      const dbSession = await browserSessionRepository.findById(sessionId);
      if (dbSession && dbSession.user_id !== userId && request.user?.role !== "admin") {
        throw Errors.accessDenied("session");
      }
    }

    if (!session) {
      // Try to get from database (historical sessions)
      const dbSession = await browserSessionRepository.findByIdWithDetails(sessionId);
      if (!dbSession) {
        return reply.code(404).send({
          error: `Session ${sessionId} not found`,
        });
      }

      // Return database session details
      const webViewerUrl = `${getBaseUrl()}?sessionId=${sessionId}`;
      return reply.send({
        id: dbSession.id,
        createdAt: dbSession.created_at.toISOString(),
        status: dbSession.status,
        duration: dbSession.ended_at
          ? dbSession.ended_at.getTime() - dbSession.created_at.getTime()
          : 0,
        eventCount: 0,
        timeout: 0,
        creditsUsed: 0,
        websocketUrl: "",
        debugUrl: "",
        debuggerUrl: "",
        sessionViewerUrl: "",
        webViewerUrl,
        proxyTxBytes: 0,
        proxyRxBytes: 0,
        userId: dbSession.user_id,
        projectId: dbSession.project_id,
        name: dbSession.name,
        targetUrl: dbSession.target_url,
        userName: dbSession.user_username,
        projectName: dbSession.project_name,
      });
    }

    const duration = new Date().getTime() - new Date(session.createdAt).getTime();
    const webViewerUrl = `${getBaseUrl()}?sessionId=${sessionId}`;

    // Get extended info from database
    const dbSession = await browserSessionRepository.findByIdWithDetails(sessionId);

    // Get browser resource info if session is live
    let browserResource: {
      pid: number;
      cpu: number;
      memory: number;
      memoryFormatted: string;
      processCount: number;
    } | null = null;
    const isRunning = session.sessionBrowser?.isRunning();
    server.log.debug({ sessionId, isRunning }, "Checking browser running status");

    if (isRunning) {
      const pid = session.sessionBrowser.getPid();
      server.log.debug({ sessionId, pid }, "Got browser PID");

      if (pid) {
        try {
          const processes = await getChromeProcessTree(pid);
          const aggregated = aggregateProcessStats(processes);
          server.log.debug(
            { sessionId, pid, processCount: aggregated.processCount, cpu: aggregated.totalCpu },
            "Got browser resource stats",
          );
          browserResource = {
            pid,
            cpu: Math.round(aggregated.totalCpu * 10) / 10,
            memory: aggregated.totalMemory,
            memoryFormatted: formatBytes(aggregated.totalMemory),
            processCount: aggregated.processCount,
          };
        } catch (err) {
          server.log.warn({ sessionId, pid, err }, "Failed to get process stats");
        }
      }
    }

    // Return session details without non-serializable objects
    return reply.send({
      ...session,
      duration,
      webViewerUrl,
      sessionBrowser: undefined,
      proxyServer: undefined,
      completion: undefined,
      complete: undefined,
      userName: dbSession?.user_username,
      projectName: dbSession?.project_name,
      browserResource,
    });
  } catch (error) {
    server.log.error({ sessionId, error }, "Error getting session details");
    return reply.code(500).send({ error: "Failed to get session details" });
  }
};

export const handleGetSessions = async (
  server: FastifyInstance,
  request: SessionListRequest,
  reply: FastifyReply,
) => {
  try {
    const { limit = 20, offset = 0, status, projectId, viewAll = false } = request.query || {};
    const userId = request.user?.userId;
    const isAdmin = request.user?.role === "admin";

    // Determine if admin wants to view all sessions
    const showAllSessions = isAdmin && viewAll;

    // Get running sessions from memory
    const runningSessions = await server.sessionService.getAllSessions();
    const runningSessionIds = new Set(runningSessions.map((s) => s.id));

    // Filter running sessions based on user permissions
    let filteredRunningSessions = runningSessions;
    if (userId && !showAllSessions) {
      // Regular users (or admins viewing their own) only see their own sessions
      filteredRunningSessions = runningSessions.filter((s) => s.userId === userId);
    }

    // Apply additional filters
    if (status === "live") {
      // Only return running sessions
      filteredRunningSessions = filteredRunningSessions.filter((s) => s.status === "live");
    }
    if (projectId) {
      filteredRunningSessions = filteredRunningSessions.filter((s) => s.projectId === projectId);
    }

    // Format running sessions - need to get userName/projectName from database
    const formattedRunningSessions = await Promise.all(
      filteredRunningSessions.map(async (session) => {
        // Get extended info from database if session has an ID
        let userName: string | undefined;
        let projectName: string | undefined;

        if (session.id) {
          const dbSession = await browserSessionRepository.findByIdWithDetails(session.id);
          if (dbSession) {
            userName = dbSession.user_username || undefined;
            projectName = dbSession.project_name || undefined;
          }
        }

        return {
          ...session,
          duration: new Date().getTime() - new Date(session.createdAt).getTime(),
          sessionBrowser: undefined,
          proxyServer: undefined,
          completion: undefined,
          complete: undefined,
          userName,
          projectName,
        };
      }),
    );

    // Get historical sessions from database if user is authenticated
    let dbSessions: any[] = [];
    let dbTotal = 0;

    if (userId) {
      if (showAllSessions && !projectId) {
        // Admin viewing all sessions
        const result = await browserSessionRepository.findAll({
          limit,
          offset,
          status,
        });
        dbSessions = result.sessions;
        dbTotal = result.total;
      } else if (projectId) {
        // Filter by project
        const result = await browserSessionRepository.findByProject(projectId, {
          limit,
          offset,
          status,
        });
        dbSessions = result.sessions;
        dbTotal = result.total;
      } else {
        // User sees their own sessions (including admins when viewAll=false)
        const result = await browserSessionRepository.findByUser(userId, {
          limit,
          offset,
          status,
        });
        dbSessions = result.sessions;
        dbTotal = result.total;
      }
    }

    // Check for stale "live" sessions in database and update them
    // These are sessions marked as "live" in DB but not running in memory
    const staleSessions = dbSessions.filter(
      (dbSession) => dbSession.status === "live" && !runningSessionIds.has(dbSession.id),
    );

    if (staleSessions.length > 0) {
      server.log.info(
        { count: staleSessions.length, sessionIds: staleSessions.map((s) => s.id) },
        "Found stale live sessions in database, marking as failed",
      );

      // Update stale sessions to "failed" status in background
      for (const staleSession of staleSessions) {
        browserSessionRepository
          .update(staleSession.id, {
            status: "failed",
            ended_at: new Date(),
          })
          .catch((err) => {
            server.log.error(
              { sessionId: staleSession.id, error: err },
              "Failed to update stale session status",
            );
          });

        // Update the local object for immediate response
        staleSession.status = "failed";
        staleSession.ended_at = new Date();
      }
    }

    // Format database sessions (historical)
    const formattedDbSessions = dbSessions
      .filter((dbSession) => {
        // Exclude sessions that are still running (already in memory)
        return !formattedRunningSessions.some((rs) => rs.id === dbSession.id);
      })
      .map((dbSession) => ({
        id: dbSession.id,
        createdAt: dbSession.created_at.toISOString(),
        status: dbSession.status,
        duration: dbSession.ended_at
          ? dbSession.ended_at.getTime() - dbSession.created_at.getTime()
          : 0,
        eventCount: 0,
        timeout: 0,
        creditsUsed: 0,
        websocketUrl: "",
        debugUrl: "",
        debuggerUrl: "",
        sessionViewerUrl: "",
        webViewerUrl: `${getBaseUrl()}?sessionId=${dbSession.id}`,
        proxyTxBytes: 0,
        proxyRxBytes: 0,
        userId: dbSession.user_id,
        projectId: dbSession.project_id,
        name: dbSession.name,
        targetUrl: dbSession.target_url,
        userName: dbSession.user_username,
        projectName: dbSession.project_name,
      }));

    // Combine running sessions (always shown first) with database sessions
    // Running sessions are prepended, then sorted by createdAt
    const allSessions = [...formattedRunningSessions, ...formattedDbSessions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    // Total count: running sessions + database total (not just the page)
    const total = formattedRunningSessions.length + dbTotal;

    return reply.send({
      sessions: allSessions,
      total,
      limit,
      offset,
    });
  } catch (error) {
    server.log.error({ error }, "Error getting sessions");
    return reply.code(500).send({ error: "Failed to get sessions" });
  }
};

export const handleGetSessionStream = async (
  server: FastifyInstance,
  request: SessionStreamRequest,
  reply: FastifyReply,
) => {
  const { showControls, theme, interactive, pageId, pageIndex, sessionId } = request.query;

  const singlePageMode = !!(pageId || pageIndex);

  // Construct WebSocket URL with sessionId and page parameters
  let wsUrl = getUrl("v1/sessions/cast", "ws");

  // Add sessionId parameter (required for multi-session support)
  if (sessionId) {
    wsUrl += `?sessionId=${encodeURIComponent(sessionId)}`;
  }

  // Add page parameters if present
  if (pageId) {
    wsUrl += sessionId
      ? `&pageId=${encodeURIComponent(pageId)}`
      : `?pageId=${encodeURIComponent(pageId)}`;
  } else if (pageIndex) {
    wsUrl += sessionId
      ? `&pageIndex=${encodeURIComponent(pageIndex)}`
      : `?pageIndex=${encodeURIComponent(pageIndex)}`;
  }

  return reply.view("live-session-streamer.ejs", {
    wsUrl,
    showControls,
    theme,
    interactive,
    dimensions: server.sessionService.activeSession.dimensions,
    singlePageMode,
  });
};

export const handleGetSessionLiveDetails = async (
  server: FastifyInstance,
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) => {
  try {
    const sessionId = request.params.id;
    const session = await server.sessionService.getSession(sessionId);

    if (!session) {
      return reply.code(404).send({
        message: `Session ${sessionId} not found`,
      });
    }

    if (!session.sessionBrowser || !session.sessionBrowser.isRunning()) {
      return reply.code(400).send({
        message: `Session ${sessionId} does not have an active browser instance`,
      });
    }

    const browser = session.sessionBrowser.getBrowser();
    if (!browser) {
      return reply.code(400).send({
        message: `Session ${sessionId} browser is not available`,
      });
    }

    const pages = await browser.pages();

    const pagesInfo = await Promise.all(
      pages.map(async (page) => {
        try {
          const pageId = (page.target() as any)._targetId;

          const title = await page.title();

          let favicon: string | null = null;
          try {
            favicon = await page.evaluate(() => {
              const iconLink = document.querySelector(
                'link[rel="icon"], link[rel="shortcut icon"]',
              );
              if (iconLink) {
                const href = iconLink.getAttribute("href");
                if (href?.startsWith("http")) return href;
                if (href?.startsWith("//")) return window.location.protocol + href;
                if (href?.startsWith("/")) return window.location.origin + href;
                return window.location.origin + "/" + href;
              }
              return null;
            });
          } catch (error) {}

          return {
            id: pageId,
            url: page.url(),
            title,
            favicon,
          };
        } catch (error) {
          console.error("Error collecting page info:", error);
          return null;
        }
      }),
    );

    const validPagesInfo = pagesInfo.filter((page) => page !== null);

    // In Phase 1, we use SessionBrowser instead of CDPService
    // Browser version info is simplified - can be extended if needed
    const browserVersion = await browser.version();

    const browserState = {
      status: session.status,
      userAgent: session.userAgent,
      browserVersion,
      initialDimensions: session.dimensions || {
        width: 1920,
        height: 1080,
      },
      pageCount: validPagesInfo.length,
    };

    return reply.send({
      pages: validPagesInfo,
      browserState,
      websocketUrl: session.websocketUrl,
      sessionViewerUrl: session.sessionViewerUrl,
      sessionViewerFullscreenUrl: `${session.sessionViewerUrl}?showControls=false`,
    });
  } catch (error) {
    console.error("Error getting session state:", error);
    return reply.code(500).send({
      message: "Failed to get session state",
      error: getErrors(error),
    });
  }
};

/**
 * Get sessions for a specific project
 * SESS-03: New endpoint for GET /v1/projects/{id}/sessions
 */
export const handleGetProjectSessions = async (
  server: FastifyInstance,
  request: FastifyRequest<{
    Params: { projectId: string };
    Querystring: { limit?: number; offset?: number; status?: string };
  }>,
  reply: FastifyReply,
) => {
  try {
    const { projectId } = request.params;
    const { limit = 20, offset = 0, status } = request.query;
    const userId = request.user?.userId;
    const isAdmin = request.user?.role === "admin";

    // Validate project access
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw Errors.projectNotFound(projectId);
    }

    // Check permission: owner or admin
    if (userId && project.owner_id !== userId && !isAdmin) {
      throw Errors.accessDenied("project");
    }

    // Get running sessions from memory that belong to this project
    const runningSessions = await server.sessionService.getAllSessions();
    const runningSessionIds = new Set(runningSessions.map((s) => s.id));
    let filteredRunningSessions = runningSessions.filter((s) => s.projectId === projectId);

    // Apply status filter to running sessions
    if (status === "live") {
      filteredRunningSessions = filteredRunningSessions.filter((s) => s.status === "live");
    }

    // Format running sessions - get userName/projectName from database
    const formattedRunningSessions = await Promise.all(
      filteredRunningSessions.map(async (session) => {
        let userName: string | undefined;
        let projectName: string | undefined;

        if (session.id) {
          const dbSession = await browserSessionRepository.findByIdWithDetails(session.id);
          if (dbSession) {
            userName = dbSession.user_username || undefined;
            projectName = dbSession.project_name || undefined;
          }
        }

        return {
          ...session,
          duration: new Date().getTime() - new Date(session.createdAt).getTime(),
          sessionBrowser: undefined,
          proxyServer: undefined,
          completion: undefined,
          complete: undefined,
          userName,
          projectName,
        };
      }),
    );

    // Get historical sessions from database
    const { sessions: dbSessions, total: dbTotal } = await browserSessionRepository.findByProject(
      projectId,
      {
        limit,
        offset,
        status,
      },
    );

    // Check for stale "live" sessions in database and update them
    const staleSessions = dbSessions.filter(
      (dbSession) => dbSession.status === "live" && !runningSessionIds.has(dbSession.id),
    );

    if (staleSessions.length > 0) {
      server.log.info(
        { count: staleSessions.length, sessionIds: staleSessions.map((s) => s.id), projectId },
        "Found stale live sessions in project, marking as failed",
      );

      // Update stale sessions to "failed" status in background
      for (const staleSession of staleSessions) {
        browserSessionRepository
          .update(staleSession.id, {
            status: "failed",
            ended_at: new Date(),
          })
          .catch((err) => {
            server.log.error(
              { sessionId: staleSession.id, error: err },
              "Failed to update stale session status",
            );
          });

        // Update the local object for immediate response
        staleSession.status = "failed";
        staleSession.ended_at = new Date();
      }
    }

    // Format database sessions (historical)
    const formattedDbSessions = dbSessions
      .filter((dbSession) => {
        // Exclude sessions that are still running (already in memory)
        return !formattedRunningSessions.some((rs) => rs.id === dbSession.id);
      })
      .map((dbSession) => ({
        id: dbSession.id,
        createdAt: dbSession.created_at.toISOString(),
        status: dbSession.status,
        duration: dbSession.ended_at
          ? dbSession.ended_at.getTime() - dbSession.created_at.getTime()
          : 0,
        eventCount: 0,
        timeout: 0,
        creditsUsed: 0,
        websocketUrl: "",
        debugUrl: "",
        debuggerUrl: "",
        sessionViewerUrl: "",
        webViewerUrl: `${getBaseUrl()}?sessionId=${dbSession.id}`,
        proxyTxBytes: 0,
        proxyRxBytes: 0,
        userId: dbSession.user_id,
        projectId: dbSession.project_id,
        name: dbSession.name,
        targetUrl: dbSession.target_url,
        userName: dbSession.user_username,
        projectName: dbSession.project_name,
      }));

    // Combine and sort by createdAt (newest first)
    const allSessions = [...formattedRunningSessions, ...formattedDbSessions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    // Apply pagination to combined results
    const paginatedSessions = allSessions.slice(offset, offset + limit);
    const total = formattedRunningSessions.length + dbTotal;

    return reply.send({
      sessions: paginatedSessions,
      total,
      limit,
      offset,
      projectId,
      projectName: project.name,
    });
  } catch (error: any) {
    server.log.error({ error }, "Error getting project sessions");
    if (error.statusCode) {
      return reply.code(error.statusCode).send({ error: error.message });
    }
    return reply.code(500).send({ error: "Failed to get project sessions" });
  }
};
