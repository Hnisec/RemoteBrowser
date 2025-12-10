import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  handleLaunchBrowserSession,
  handleGetBrowserContext,
  handleExitBrowserSession,
  handleGetSessionDetails,
  handleGetSessions,
  handleGetSessionStream,
  handleGetSessionLiveDetails,
  handleGetProjectSessions,
} from "./sessions.controller.js";
import { handleScrape, handleScreenshot, handlePDF } from "../actions/actions.controller.js";
import { $ref } from "../../plugins/schemas.js";
import {
  CreateSessionRequest,
  RecordedEvents,
  SessionStreamRequest,
  SessionsScrapeRequest,
  SessionsScreenshotRequest,
  SessionsPDFRequest,
  SessionListRequest,
} from "./sessions.schema.js";
import { BrowserEventType, EmitEvent } from "../../types/enums.js";
import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { optionalAuth } from "../../plugins/auth.js";

async function routes(server: FastifyInstance) {
  // Session Manager Dashboard Route
  server.get(
    "/sessions/manager",
    {
      schema: {
        operationId: "get_session_manager",
        description: "Get session manager dashboard",
        tags: ["Sessions"],
        summary: "Session Manager Dashboard",
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      const htmlPath = path.join(__dirname, "..", "..", "templates", "session-manager.html");
      const html = await readFile(htmlPath, "utf-8");
      return reply.type("text/html").send(html);
    },
  );
  server.get(
    "/health",
    {
      schema: {
        operationId: "health",
        description: "Check if the server is running",
        tags: ["Health"],
        summary: "Check if the server is running",
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Phase 1: Multi-session mode - server is healthy if it's responding
      // Individual sessions have their own browser instances
      return reply.send({
        status: "ok",
        mode: "multi-session",
        activeSessions: await server.sessionService.getSessionCount(),
      });
    },
  );
  server.post(
    "/sessions",
    {
      preHandler: [optionalAuth],
      schema: {
        operationId: "launch_browser_session",
        description: "Launch a browser session",
        tags: ["Sessions"],
        summary: "Launch a browser session",
        body: $ref("CreateSession"),
        response: {
          200: $ref("SessionDetails"),
        },
      },
    },
    async (request, reply) =>
      handleLaunchBrowserSession(server, request as CreateSessionRequest, reply),
  );

  server.get(
    "/sessions",
    {
      preHandler: [optionalAuth],
      schema: {
        operationId: "get_sessions",
        description: "Get all sessions",
        tags: ["Sessions"],
        summary: "Get all sessions",
        querystring: $ref("SessionListQuery"),
        response: {
          200: $ref("MultipleSessions"),
        },
      },
    },
    async (request, reply) => handleGetSessions(server, request as SessionListRequest, reply),
  );

  server.get(
    "/sessions/metrics",
    {
      schema: {
        operationId: "get_sessions_metrics",
        description: "Get session metrics for monitoring",
        tags: ["Sessions"],
        summary: "Get session metrics",
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const metrics = await server.sessionService.getMetrics();
      return reply.send(metrics);
    },
  );

  server.get(
    "/sessions/:sessionId",
    {
      preHandler: [optionalAuth],
      schema: {
        operationId: "get_session_details",
        description: "Get session details",
        tags: ["Sessions"],
        summary: "Get session details",
        response: {
          200: $ref("SessionDetails"),
        },
      },
    },
    async (request, reply) =>
      handleGetSessionDetails(
        server,
        request as FastifyRequest<{ Params: { sessionId: string } }>,
        reply,
      ),
  );

  server.get(
    "/sessions/:sessionId/context",
    {
      schema: {
        operationId: "get_browser_context",
        description: "Get a browser context",
        tags: ["Sessions"],
        summary: "Get a browser context",
        response: {
          200: $ref("SessionContextSchema"),
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) =>
      handleGetBrowserContext(server.cdpService, request, reply),
  );

  server.post(
    "/sessions/:sessionId/release",
    {
      preHandler: [optionalAuth],
      schema: {
        operationId: "release_browser_session",
        description: "Release a browser session",
        tags: ["Sessions"],
        summary: "Release a browser session",
        response: {
          200: $ref("ReleaseSession"),
        },
      },
    },
    async (request, reply) =>
      handleExitBrowserSession(
        server,
        request as FastifyRequest<{ Params: { sessionId: string } }>,
        reply,
      ),
  );

  server.post(
    "/sessions/release",
    {
      preHandler: [optionalAuth],
      schema: {
        operationId: "release_browser_sessions",
        description: "Release browser sessions",
        tags: ["Sessions"],
        summary: "Release browser sessions",
        response: {
          200: $ref("ReleaseSession"),
        },
      },
    },
    async (request, reply) =>
      handleExitBrowserSession(
        server,
        request as FastifyRequest<{ Params?: Record<string, never> }>,
        reply,
      ),
  );

  server.get(
    "/sessions/debug",
    {
      onRequest: [],
      schema: {
        operationId: "get_session_debugger_stream",
        description: "Returns an HTML page with a live debugger view of the session",
        tags: ["Sessions"],
        summary: "Get session debugger view",
        querystring: $ref("SessionStreamQuery"),
        response: {
          200: $ref("SessionStreamResponse"),
        },
      },
    },
    async (request: SessionStreamRequest, reply: FastifyReply) =>
      handleGetSessionStream(server, request, reply),
  );

  server.post(
    "/events",
    {
      schema: {
        operationId: "receive_events",
        description: "Receive recorded events from the browser",
        tags: ["Sessions"],
        summary: "Receive recorded events from the browser",
        body: $ref("RecordedEvents"),
      },
    },
    async (request: FastifyRequest<{ Body: RecordedEvents }>, reply: FastifyReply) => {
      server.cdpService.getInstrumentationLogger().record({
        type: BrowserEventType.Recording,
        timestamp: new Date().toISOString(),
        data: request.body,
      });
      return reply.send({ status: "ok" });
    },
  );

  server.get(
    "/sessions/:id/live-details",
    {
      onRequest: [],
      schema: {
        operationId: "get_session_live_details",
        description:
          "Returns the live state of the session, including pages, tabs, and browser state",
        tags: ["Sessions"],
        summary: "Get session live details",
        response: {
          200: $ref("SessionLiveDetailsResponse"),
        },
      },
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) =>
      handleGetSessionLiveDetails(server, request, reply),
  );

  server.post(
    "/sessions/scrape",
    {
      schema: {
        operationId: "scrape_session",
        description: "Scrape Current Session",
        tags: ["Sessions"],
        summary: "Scrape Current Session",
        body: $ref("ScrapeRequest"),
        response: {
          200: $ref("ScrapeResponse"),
        },
      },
    },
    async (request: SessionsScrapeRequest, reply: FastifyReply) =>
      handleScrape(server.sessionService, server.cdpService, request, reply),
  );

  server.post(
    "/sessions/screenshot",
    {
      schema: {
        operationId: "screenshot_session",
        description: "Take Screenshot of Current Session",
        tags: ["Sessions"],
        summary: "Take Screenshot of Current Session",
        body: $ref("ScreenshotRequest"),
        response: {
          200: $ref("ScreenshotResponse"),
        },
      },
    },
    async (request: SessionsScreenshotRequest, reply: FastifyReply) =>
      handleScreenshot(server.sessionService, server.cdpService, request, reply),
  );

  server.post(
    "/sessions/pdf",
    {
      schema: {
        operationId: "pdf_session",
        description: "Generate PDF of Current Session",
        tags: ["Sessions"],
        summary: "Generate PDF of Current Session",
        body: $ref("PDFRequest"),
        response: {
          200: $ref("PDFResponse"),
        },
      },
    },
    async (request: SessionsPDFRequest, reply: FastifyReply) =>
      handlePDF(server.sessionService, server.cdpService, request, reply),
  );
}

export default routes;
