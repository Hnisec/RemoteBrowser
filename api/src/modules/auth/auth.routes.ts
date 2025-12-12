import { FastifyInstance } from "fastify";
import { toOpenApiSchema } from "../../utils/schema.js";
import {
  loginHandler,
  logoutHandler,
  getMeHandler,
  changePasswordHandler,
  updateEmailHandler,
} from "./auth.controller.js";
import {
  loginSchema,
  loginResponseSchema,
  userInfoSchema,
  logoutResponseSchema,
  changePasswordSchema,
  updateEmailSchema,
} from "./auth.schema.js";
import { requireAuth } from "../../plugins/auth.js";

export async function authRoutes(fastify: FastifyInstance): Promise<void> {
  // POST /v1/auth/login - User login
  fastify.post(
    "/login",
    {
      schema: {
        tags: ["Authentication"],
        summary: "User login",
        description: "Authenticate a user and return a JWT token",
        body: toOpenApiSchema(loginSchema),
        response: {
          200: toOpenApiSchema(loginResponseSchema),
        },
      },
    },
    loginHandler,
  );

  // POST /v1/auth/logout - User logout
  fastify.post(
    "/logout",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Authentication"],
        summary: "User logout",
        description: "Logout the current user",
        security: [{ bearerAuth: [] }],
        response: {
          200: toOpenApiSchema(logoutResponseSchema),
        },
      },
    },
    logoutHandler,
  );

  // GET /v1/auth/me - Get current user info
  fastify.get(
    "/me",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Authentication"],
        summary: "Get current user info",
        description: "Get the currently authenticated user's information",
        security: [{ bearerAuth: [] }],
        response: {
          200: toOpenApiSchema(userInfoSchema),
        },
      },
    },
    getMeHandler,
  );

  // POST /v1/auth/change-password - Change password
  fastify.post(
    "/change-password",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Authentication"],
        summary: "Change password",
        description: "Change the current user's password",
        security: [{ bearerAuth: [] }],
        body: toOpenApiSchema(changePasswordSchema),
        response: {
          200: {
            type: "object",
            properties: {
              message: { type: "string" },
            },
          },
        },
      },
    },
    changePasswordHandler,
  );

  // PATCH /v1/auth/email - Update email
  fastify.patch(
    "/email",
    {
      preHandler: [requireAuth],
      schema: {
        tags: ["Authentication"],
        summary: "Update email",
        description: "Update the current user's email address",
        security: [{ bearerAuth: [] }],
        body: toOpenApiSchema(updateEmailSchema),
        response: {
          200: {
            type: "object",
            properties: {
              message: { type: "string" },
              email: { type: "string", nullable: true },
            },
          },
        },
      },
    },
    updateEmailHandler,
  );
}
