import { IncomingMessage } from "http";
import { Duplex } from "stream";
import { WebSocket } from "ws";
import { WebSocketHandler, WebSocketHandlerContext } from "../../../types/websocket.js";

async function handlePageIdWebSocket(
  request: IncomingMessage,
  context: WebSocketHandlerContext,
  ws: WebSocket,
) {
  const { fastify } = context;

  // Parse sessionId from query parameters
  const queryParams = new URLSearchParams(request.url?.split("?")[1] || "");
  const sessionId = queryParams.get("sessionId");

  if (!sessionId) {
    fastify.log.error("PageId WebSocket: sessionId not provided");
    ws.close(1008, "sessionId required");
    return;
  }

  // Get session
  const session = await fastify.sessionService.getSession(sessionId);
  if (!session || !session.sessionBrowser) {
    fastify.log.error({ sessionId }, "PageId WebSocket: session not found");
    ws.close(1008, "Session not found");
    return;
  }

  const browser = session.sessionBrowser.getBrowser();
  if (!browser) {
    fastify.log.error({ sessionId }, "PageId WebSocket: browser not available");
    ws.close(1008, "Browser not available");
    return;
  }

  // Send initial pageId
  const sendPageId = async () => {
    try {
      const pages = await browser.pages();
      if (pages.length > 0) {
        //@ts-expect-error
        const pageId = pages[0].target()._targetId;
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ pageId }));
        }
      }
    } catch (error) {
      fastify.log.error({ error, sessionId }, "Failed to get pageId");
    }
  };

  // Send initial pageId
  await sendPageId();

  // Listen for new targets (pages)
  const targetCreatedHandler = async () => {
    await sendPageId();
  };

  browser.on("targetcreated", targetCreatedHandler);

  ws.on("error", (err) => {
    fastify.log.error({ err, sessionId }, "PageId WebSocket error");
  });

  ws.on("close", () => {
    fastify.log.info({ sessionId }, "PageId WebSocket connection closed");
    browser.off("targetcreated", targetCreatedHandler);
  });
}

export const pageIdHandler: WebSocketHandler = {
  path: "/v1/sessions/pageId",
  handler: (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    context: WebSocketHandlerContext,
  ) => {
    context.fastify.log.info("Connecting to pageId...");
    context.wss.handleUpgrade(request, socket, head, (ws) =>
      handlePageIdWebSocket(request, context, ws),
    );
  },
};
