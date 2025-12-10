import { IncomingMessage } from "http";
import { Duplex } from "stream";
import WebSocket from "ws";
import { WebSocketHandler, WebSocketHandlerContext } from "../../../types/websocket.js";

/**
 * DevTools WebSocket Proxy Handler
 * Proxies DevTools WebSocket connections to the actual Chrome debugging port
 */
export const devtoolsProxyHandler: WebSocketHandler = {
  path: "/v1/devtools/ws/",
  handler: async (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    context: WebSocketHandlerContext,
  ) => {
    const match = request.url?.match(/^\/v1\/devtools\/ws\/([^\/]+)\/(.+)$/);
    if (!match) {
      context.fastify.log.error("DevTools proxy: Invalid URL pattern");
      socket.destroy();
      return;
    }

    const [, sessionId, targetPath] = match;

    // Get session
    const session = await context.fastify.sessionService.getSession(sessionId);
    if (!session || !session.sessionBrowser) {
      context.fastify.log.error({ sessionId }, "DevTools proxy: Session not found");
      socket.destroy();
      return;
    }

    const browser = session.sessionBrowser.getBrowser();
    if (!browser) {
      context.fastify.log.error({ sessionId }, "DevTools proxy: Browser not available");
      socket.destroy();
      return;
    }

    // Get WebSocket endpoint
    const wsEndpoint = browser.wsEndpoint();
    const wsMatch = wsEndpoint.match(/^(wss?):\/\/([^\/]+)/);
    if (!wsMatch) {
      context.fastify.log.error({ wsEndpoint }, "DevTools proxy: Invalid WebSocket endpoint");
      socket.destroy();
      return;
    }

    const protocol = wsMatch[1];
    const host = wsMatch[2];
    const targetWsUrl = `${protocol}://${host}/${targetPath}`;

    context.fastify.log.info(
      { sessionId, targetWsUrl },
      "DevTools proxy: Creating WebSocket proxy",
    );

    try {
      // Create WebSocket to Chrome's debug port
      const chromeWs = new WebSocket(targetWsUrl);
      const messageQueue: any[] = [];

      chromeWs.on("open", () => {
        context.fastify.log.info(
          { sessionId, targetWsUrl, queuedMessages: messageQueue.length },
          "DevTools proxy: Connected to Chrome",
        );

        // Send all queued messages
        while (messageQueue.length > 0) {
          const data = messageQueue.shift();
          if (chromeWs.readyState === WebSocket.OPEN) {
            chromeWs.send(data);
          }
        }
      });

      chromeWs.on("error", (err) => {
        context.fastify.log.error(
          { err, sessionId, targetWsUrl },
          "DevTools proxy: Chrome WebSocket error",
        );
      });

      chromeWs.on("close", (code, reason) => {
        const reasonStr = reason ? reason.toString() : "Connection closed";
        context.fastify.log.info(
          { sessionId, code, reason: reasonStr },
          "DevTools proxy: Chrome connection closed",
        );
      });

      // Handle client WebSocket upgrade immediately (required for WebSocket handshake)
      context.wss.handleUpgrade(request, socket, head, (clientWs) => {
        context.fastify.log.info({ sessionId }, "DevTools proxy: Client connected");

        // Bidirectional proxy: Client <-> Chrome

        // Client -> Chrome (with queueing for early messages)
        clientWs.on("message", (data) => {
          if (chromeWs.readyState === WebSocket.OPEN) {
            chromeWs.send(data);
          } else if (chromeWs.readyState === WebSocket.CONNECTING) {
            // Queue messages while Chrome is connecting
            messageQueue.push(data);
          } else {
            context.fastify.log.warn(
              { sessionId, state: chromeWs.readyState },
              "DevTools proxy: Cannot send to Chrome, connection not open",
            );
          }
        });

        // Chrome -> Client
        chromeWs.on("message", (data) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(data);
          }
        });

        // Handle disconnections
        clientWs.on("close", (code, reason) => {
          context.fastify.log.info(
            { sessionId, code, reason: reason.toString() },
            "DevTools proxy: Client disconnected",
          );
          if (chromeWs.readyState !== WebSocket.CLOSED) {
            chromeWs.close();
          }
        });

        clientWs.on("error", (err) => {
          context.fastify.log.error({ err, sessionId }, "DevTools proxy: Client WebSocket error");
          if (chromeWs.readyState !== WebSocket.CLOSED) {
            chromeWs.close();
          }
        });

        // When Chrome closes, close client
        const onChromeClose = () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close(1000, "Chrome connection closed");
          }
        };

        const onChromeError = () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close(1011, "Chrome connection error");
          }
        };

        chromeWs.once("close", onChromeClose);
        chromeWs.once("error", onChromeError);

        // Clean up listeners when client closes
        clientWs.once("close", () => {
          chromeWs.off("close", onChromeClose);
          chromeWs.off("error", onChromeError);
        });
      });
    } catch (err) {
      context.fastify.log.error({ err, sessionId }, "DevTools proxy: Failed to create proxy");
      socket.destroy();
    }
  },
};
