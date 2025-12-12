import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { SessionService } from "../services/session.service.js";
import { env } from "../env.js";
import { redisService } from "../services/redis.service.js";
import { quotaService } from "../services/quota.service.js";
import { browserSessionRepository } from "../database/repositories/browser-session.repository.js";

const browserSessionPlugin: FastifyPluginAsync = async (fastify, _options) => {
  // Initialize Redis connection if configured
  if (env.REDIS_URL) {
    try {
      await redisService.connect(fastify.log);
      fastify.log.info("[BrowserSessionPlugin] Redis connected successfully");
    } catch (error) {
      fastify.log.warn(
        { error },
        "[BrowserSessionPlugin] Failed to connect to Redis, quota service will use in-memory fallback",
      );
    }
  }

  // Initialize quota service
  quotaService.init(fastify.log);

  // Sync quota counts from database (for recovery after restart)
  try {
    await quotaService.syncFromDatabase(async () => {
      // Get active session counts grouped by user from database
      const sessions = await browserSessionRepository.findAll({
        status: "live",
        limit: 10000, // Large limit to get all active sessions
        offset: 0,
      });

      // Group by user_id and count
      const userCounts = new Map<string, number>();
      for (const session of sessions.sessions) {
        if (session.user_id) {
          const count = userCounts.get(session.user_id) || 0;
          userCounts.set(session.user_id, count + 1);
        }
      }

      return Array.from(userCounts.entries()).map(([userId, count]) => ({
        userId,
        count,
      }));
    });
    fastify.log.info("[BrowserSessionPlugin] Quota counts synced from database");
  } catch (error) {
    fastify.log.warn({ error }, "[BrowserSessionPlugin] Failed to sync quota counts from database");
  }

  const sessionService = new SessionService({
    cdpService: fastify.cdpService, // Shared CDPService for defaults
    fileService: fastify.fileService,
    logger: fastify.log,
    // sessionStore will default to InMemorySessionStore
    maxConcurrentSessions: env.MAX_CONCURRENT_SESSIONS,
    idleTimeoutMs: env.SESSION_IDLE_TIMEOUT_MS,
  });

  fastify.decorate("sessionService", sessionService);

  // Register shutdown hook to clean up all sessions
  fastify.addHook("onClose", async () => {
    fastify.log.info("[BrowserSessionPlugin] onClose hook triggered, cleaning up...");
    await sessionService.shutdown();
    fastify.log.info("[BrowserSessionPlugin] Sessions cleaned up, disconnecting Redis...");
    await redisService.disconnect();
    fastify.log.info("[BrowserSessionPlugin] Cleanup complete");
  });
};

export default fp(browserSessionPlugin, "5.x");
