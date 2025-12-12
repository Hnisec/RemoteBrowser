import fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifySensible from "@fastify/sensible";
import steelBrowserPlugin from "./steel-browser-plugin.js";
import uiPlugin from "./plugins/ui-plugin.js";
import { loggingConfig, createLogger } from "./config.js";
import { MB } from "./utils/size.js";
import path from "node:path";
import { testConnection, closePool } from "./database/connection.js";
import { env } from "./env.js";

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
  const logger = createLogger("startup");

  try {
    // Test database connection before starting server
    logger.info("Testing database connection...");
    logger.info(
      {
        host: env.DB_HOST,
        port: env.DB_PORT,
        database: env.DB_NAME,
        user: env.DB_USER,
        ssl: env.DB_SSL,
      },
      "Database configuration",
    );

    const dbConnected = await testConnection();
    if (!dbConnected) {
      logger.fatal("Failed to connect to database. Server cannot start.");
      logger.fatal("Please check your database configuration in .env file:");
      logger.fatal("  - DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD");
      logger.fatal("  - Or use DATABASE_URL for connection string");
      process.exit(1);
    }
    logger.info("Database connection successful");

    await setupServer();
    await server.listen({ port: PORT, host: HOST });

    // Register graceful shutdown handlers to clean up Chrome processes
    let isShuttingDown = false;

    const gracefulShutdown = async (signal: string) => {
      // Prevent multiple shutdown attempts
      if (isShuttingDown) {
        server.log.info(`Already shutting down, ignoring ${signal}...`);
        return;
      }
      isShuttingDown = true;

      server.log.info(`Received ${signal}, starting graceful shutdown...`);

      // Force exit after 10 seconds if graceful shutdown hangs
      const forceExitTimeout = setTimeout(() => {
        server.log.warn("Graceful shutdown timed out, forcing exit...");
        process.exit(1);
      }, 10000);

      try {
        // Close database connection pool first
        server.log.info("Closing database connection pool...");
        await closePool();

        // Close Fastify server (this triggers onClose hooks which cleanup sessions and Redis)
        server.log.info("Closing server...");
        await server.close();

        clearTimeout(forceExitTimeout);
        server.log.info("Server closed successfully");
        process.exit(0);
      } catch (err) {
        clearTimeout(forceExitTimeout);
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
