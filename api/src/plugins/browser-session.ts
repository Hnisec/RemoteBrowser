import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { SessionService } from "../services/session.service.js";
import { env } from "../env.js";

const browserSessionPlugin: FastifyPluginAsync = async (fastify, _options) => {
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
    await sessionService.shutdown();
  });
};

export default fp(browserSessionPlugin, "5.x");
