import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import { $ref } from "../../plugins/schemas.js";
import cdpSchemas from "./cdp.schemas.js";
import fetch from "node-fetch";

async function routes(server: FastifyInstance) {
  server.get(
    "/devtools/inspector.html",
    {
      schema: {
        operationId: "getDevtoolsUrl",
        description: "Get the URL for the DevTools inspector",
        tags: ["CDP"],
        summary: "Get the URL for the DevTools inspector",
        querystring: $ref("GetDevtoolsUrlSchema"),
      },
    },
    async (
      request: FastifyRequest<{ Querystring: z.infer<typeof cdpSchemas.GetDevtoolsUrlSchema> }>,
      reply: FastifyReply,
    ) => {
      const { sessionId, pageId } = request.query;

      // Multi-session mode: Build local DevTools URL (not Google's hosted version)
      if (sessionId) {
        const session = await server.sessionService.getSession(sessionId);
        if (!session || !session.sessionBrowser) {
          return reply.status(404).send({ error: "Session not found" });
        }

        const browser = session.sessionBrowser.getBrowser();
        if (!browser) {
          return reply.status(500).send({ error: "Browser not available" });
        }

        // Get WebSocket endpoint
        const wsEndpoint = browser.wsEndpoint();
        const wsMatch = wsEndpoint.match(/^(wss?):\/\/([^\/]+)/);
        if (!wsMatch) {
          return reply.status(500).send({ error: "Invalid WebSocket endpoint" });
        }

        const protocol = wsMatch[1] === "wss" ? "https" : "http";
        const chromeHost = wsMatch[2];

        // Get target list from Chrome to find the page target
        try {
          const response = await fetch(`${protocol}://${chromeHost}/json`);
          const targets = (await response.json()) as any[];

          if (targets.length === 0) {
            return reply.status(500).send({ error: "No targets available" });
          }

          // Get the first page target
          const pageTarget = targets.find((t: any) => t.type === "page") || targets[0];
          const targetId = pageTarget.id;

          // Build proxied WebSocket URL (proxy to our server, then to Chrome)
          const proxyHost = request.headers.host || "localhost:3000";
          const wsProtocol =
            request.headers["x-forwarded-proto"] || (request.protocol === "https" ? "wss" : "ws");
          const proxiedWsUrl = `${wsProtocol}://${proxyHost}/v1/devtools/ws/${sessionId}/devtools/page/${targetId}`;

          // Build local DevTools URL (served by Chrome itself)
          const devtoolsUrl = `${protocol}://${chromeHost}/devtools/devtools_app.html?ws=${proxiedWsUrl.replace(
            /^wss?:\/\//,
            "",
          )}`;

          server.log.info(
            {
              sessionId,
              targetId,
              chromeHost,
              proxyHost,
              devtoolsUrl,
            },
            "DevTools: Building local DevTools URL",
          );

          return reply.redirect(devtoolsUrl);
        } catch (error) {
          server.log.error({ error, sessionId }, "Failed to get DevTools URL");
          return reply.status(500).send({ error: "Failed to get DevTools URL" });
        }
      }

      // Legacy single-session mode: use shared cdpService
      return reply.redirect(
        `${server.cdpService.getDebuggerUrl()}?ws=${server.cdpService
          .getDebuggerWsUrl(pageId)
          .replace("ws:", "")}`,
      );
    },
  );

  // WebSocket proxy is handled by devtools-proxy.handler.ts
  // No HTTP proxy needed since DevTools frontend is served from Google
}

export default routes;
