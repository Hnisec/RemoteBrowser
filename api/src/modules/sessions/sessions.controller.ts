import { CDPService } from "../../services/cdp/cdp.service.js";
import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getErrors } from "../../utils/errors.js";
import { CreateSessionRequest, SessionDetails, SessionStreamRequest } from "./sessions.schema.js";
import { CookieData } from "../../services/context/types.js";
import { getUrl, getBaseUrl } from "../../utils/url.js";

export const handleLaunchBrowserSession = async (
  server: FastifyInstance,
  request: CreateSessionRequest,
  reply: FastifyReply,
) => {
  try {
    const {
      sessionId,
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

    return await server.sessionService.startSession({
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
      extra,
      credentials,
      skipFingerprintInjection,
      userPreferences,
      deviceConfig,
      headless,
    });
  } catch (e: unknown) {
    server.log.error({ err: e }, "Failed lauching browser session");
    const error = getErrors(e);
    return reply.code(500).send({ success: false, message: error });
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

    const sessionDetails = await server.sessionService.endSession(sessionId);

    reply.send({
      success: true,
      ...sessionDetails,
      sessionBrowser: undefined,
      proxyServer: undefined,
    });
  } catch (e: any) {
    const error = getErrors(e);
    return reply.code(500).send({ success: false, message: error });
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
    const session = await server.sessionService.getSession(sessionId);

    if (!session) {
      return reply.code(404).send({
        error: `Session ${sessionId} not found`,
      });
    }

    const duration = new Date().getTime() - new Date(session.createdAt).getTime();

    // Return session details without non-serializable objects
    return reply.send({
      ...session,
      duration,
      sessionBrowser: undefined,
      proxyServer: undefined,
      completion: undefined,
      complete: undefined,
    });
  } catch (error) {
    server.log.error({ sessionId, error }, "Error getting session details");
    return reply.code(500).send({ error: "Failed to get session details" });
  }
};

export const handleGetSessions = async (
  server: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  try {
    const sessions = await server.sessionService.getAllSessions();
    const sessionsWithDuration = sessions.map((session) => ({
      ...session,
      duration: new Date().getTime() - new Date(session.createdAt).getTime(),
      sessionBrowser: undefined, // Remove non-serializable objects from response
      proxyServer: undefined,
      completion: undefined,
      complete: undefined,
    }));
    const pastSessions = server.sessionService.pastSessions;
    return reply.send({ sessions: [...sessionsWithDuration, ...pastSessions] });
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
