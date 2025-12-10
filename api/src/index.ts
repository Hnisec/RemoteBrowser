import fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifySensible from "@fastify/sensible";
import steelBrowserPlugin from "./steel-browser-plugin.js";
import uiPlugin from "./plugins/ui-plugin.js";
import { loggingConfig } from "./config.js";
import { MB } from "./utils/size.js";
import path from "node:path";

const HOST = process.env.HOST ?? "0.0.0.0";
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

export const server = fastify({
  logger: loggingConfig[process.env.NODE_ENV ?? "development"] ?? true,
  trustProxy: true,
  bodyLimit: 100 * MB,
  disableRequestLogging: true,
});

const setupServer = async () => {
  await server.register(fastifySensible);
  await server.register(fastifyCors, { origin: true });

  // Register UI plugin - always enable
  await server.register(uiPlugin, {
    uiDistPath: path.join(process.cwd(), "../ui/dist"),
    uiPrefix: "/ui",
  });

  await server.register(steelBrowserPlugin, {
    fileStorage: {
      maxSizePerSession: 100 * MB,
    },
  });
};

const startServer = async () => {
  try {
    await setupServer();
    await server.listen({ port: PORT, host: HOST });

    // Register graceful shutdown handlers to clean up Chrome processes
    const gracefulShutdown = async (signal: string) => {
      server.log.info(`Received ${signal}, starting graceful shutdown...`);

      try {
        // Shutdown all sessions and their Chrome browsers
        if (server.sessionService) {
          server.log.info("Cleaning up all browser sessions...");
          await server.sessionService.shutdown();
        }

        // Close Fastify server
        await server.close();
        server.log.info("Server closed successfully");
        process.exit(0);
      } catch (err) {
        server.log.error(err, "Error during graceful shutdown");
        process.exit(1);
      }
    };

    // Handle various termination signals
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    // Handle uncaught exceptions and unhandled rejections
    process.on("uncaughtException", async (err) => {
      server.log.fatal(err, "Uncaught exception detected");
      await gracefulShutdown("uncaughtException");
    });

    process.on("unhandledRejection", async (reason, promise) => {
      server.log.fatal({ reason, promise }, "Unhandled rejection detected");
      await gracefulShutdown("unhandledRejection");
    });

    server.log.info("Graceful shutdown handlers registered");
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

startServer();
