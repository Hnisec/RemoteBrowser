import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import fastifySwagger from "@fastify/swagger";
import fastifyScalar from "@scalar/fastify-api-reference";
import { titleCase } from "../utils/text.js";
import actionSchemas from "../modules/actions/actions.schema.js";
import cdpSchemas from "../modules/cdp/cdp.schemas.js";
import logsSchemas from "../modules/logs/logs.schema.js";
import browserSchemas from "../modules/sessions/sessions.schema.js";
import seleniumSchemas from "../modules/selenium/selenium.schema.js";
import scalarTheme from "./scalar-theme.js";
import { buildJsonSchemas } from "../utils/schema.js";
import filesSchemas from "../modules/files/files.schema.js";
import authSchemas from "../modules/auth/auth.schema.js";
import projectsSchemas from "../modules/projects/projects.schema.js";
import usersSchemas from "../modules/users/users.schema.js";
import auditLogsSchemas from "../modules/audit-logs/audit-logs.schema.js";
import systemSchemas from "../modules/system/system.schema.js";
import { getBaseUrl } from "../utils/url.js";

const SCHEMAS = {
  ...actionSchemas,
  ...browserSchemas,
  ...logsSchemas,
  ...cdpSchemas,
  ...seleniumSchemas,
  ...filesSchemas,
  ...authSchemas,
  ...projectsSchemas,
  ...usersSchemas,
  ...auditLogsSchemas,
  ...systemSchemas,
};

export const { schemas, $ref } = buildJsonSchemas(SCHEMAS);

const schemaPlugin: FastifyPluginAsync = async (fastify) => {
  for (const schema of schemas) {
    fastify.addSchema(schema);
  }

  await fastify.register(fastifySwagger, {
    openapi: {
      info: {
        title: "Steel Browser API",
        description:
          "Steel Browser API documentation. Provides endpoints for user authentication, project management, browser session control, and administration.",
        version: "1.0.0",
      },
      tags: [
        { name: "Authentication", description: "User login, logout, and profile management" },
        { name: "Projects", description: "Project management for organizing browser sessions" },
        { name: "Sessions", description: "Browser session lifecycle management" },
        {
          name: "Browser Actions",
          description: "Browser automation actions (scrape, screenshot, PDF)",
        },
        { name: "CDP", description: "Chrome DevTools Protocol endpoints" },
        { name: "Files", description: "File upload and download for sessions" },
        { name: "Logs", description: "Session logging and instrumentation" },
        { name: "Health", description: "Server health check endpoints" },
        { name: "Admin - Users", description: "User management (admin only)" },
        { name: "Admin - Projects", description: "Project oversight (admin only)" },
        { name: "Admin - Audit Logs", description: "Audit trail and activity logs (admin only)" },
        { name: "Admin - System", description: "System statistics and monitoring (admin only)" },
      ],
      servers: [
        {
          url: getBaseUrl(),
          description: "Local server",
        },
      ],
      paths: {}, // paths must be included even if it's an empty object
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description: "JWT token obtained from /v1/auth/login",
          },
        },
      },
    },
    refResolver: {
      buildLocalReference: (json, baseUri, fragment, i) => {
        return titleCase(json.$id as string) || `Fragment${i}`;
      },
    },
  });

  await fastify.register(fastifyScalar as any, {
    // scalar still uses fastify v4
    routePrefix: "/documentation",
    configuration: {
      customCss: scalarTheme,
    },
  });
};

export default fp(schemaPlugin);
