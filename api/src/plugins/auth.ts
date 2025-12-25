import { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import fp from "fastify-plugin";
import { verifyToken, DecodedToken } from "../utils/jwt.js";
import { Errors } from "../utils/errors.js";
import { userRepository } from "../database/repositories/user.repository.js";

// Extend Fastify types
declare module "fastify" {
  interface FastifyRequest {
    user?: DecodedToken;
  }
}

export interface AuthOptions {
  /** Routes that don't require authentication */
  excludePaths?: string[];
  /** Route prefixes that don't require authentication */
  excludePrefixes?: string[];
}

const defaultExcludePaths = ["/v1/auth/login", "/"];

const defaultExcludePrefixes = [
  "/v1/health", // Health check endpoint
  "/documentation", // API documentation UI (Scalar)
  "/ui", // Frontend static files
];

// Throttle activity updates to once per minute per user
const activityUpdateThrottle = new Map<string, number>();
const ACTIVITY_UPDATE_INTERVAL = 60 * 1000; // 1 minute

/**
 * Update user's last activity time (throttled)
 */
async function updateUserActivity(userId: string): Promise<void> {
  const now = Date.now();
  const lastUpdate = activityUpdateThrottle.get(userId);

  // First request or throttle interval passed
  if (lastUpdate === undefined || now - lastUpdate >= ACTIVITY_UPDATE_INTERVAL) {
    activityUpdateThrottle.set(userId, now);
    // Update in background, don't await
    userRepository.updateLastActivity(userId).catch(() => {
      // Silently ignore errors - activity tracking is not critical
    });
  }
}

/**
 * Extract JWT token from Authorization header or query parameter
 */
function extractToken(request: FastifyRequest): string | null {
  // First try Authorization header
  const authHeader = request.headers.authorization;
  if (authHeader) {
    const parts = authHeader.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      return parts[1];
    }
  }

  // Fallback to query parameter (for iframe/embed scenarios)
  const query = request.query as Record<string, string | undefined>;
  if (query?.token) {
    return query.token;
  }

  return null;
}

/**
 * Check if the path should be excluded from authentication
 */
function isExcludedPath(url: string, excludePaths: string[], excludePrefixes: string[]): boolean {
  // Extract pathname without query string
  const path = url.split("?")[0];

  // Check exact matches
  if (excludePaths.includes(path)) {
    return true;
  }

  // Check prefix matches
  for (const prefix of excludePrefixes) {
    if (path.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Authentication plugin for Fastify
 * Validates JWT tokens and injects user context into requests
 */
const authPlugin: FastifyPluginAsync<AuthOptions> = async (fastify, options) => {
  const excludePaths = options.excludePaths || defaultExcludePaths;
  const excludePrefixes = options.excludePrefixes || defaultExcludePrefixes;

  // Decorate request with user property
  fastify.decorateRequest("user", undefined);

  // Add authentication hook
  fastify.addHook("onRequest", async (request, reply) => {
    // Skip authentication for excluded paths
    if (isExcludedPath(request.url, excludePaths, excludePrefixes)) {
      return;
    }

    const token = extractToken(request);

    if (!token) {
      throw Errors.tokenMissing();
    }

    const decoded = verifyToken(token);

    if (!decoded) {
      throw Errors.tokenInvalid();
    }

    // Attach user info to request
    request.user = decoded;

    // Update user's last activity time (throttled, non-blocking)
    updateUserActivity(decoded.userId);
  });
};

export const authenticationPlugin = fp(authPlugin, {
  name: "authentication",
  fastify: "5.x",
});

/**
 * Require authentication middleware
 * Use this for routes that always require authentication
 * Extracts and validates JWT token from Authorization header
 */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // If user is already set by the auth plugin, we're good
  if (request.user) {
    return;
  }

  // Otherwise, extract and validate token ourselves
  const token = extractToken(request);

  if (!token) {
    throw Errors.tokenMissing();
  }

  const decoded = verifyToken(token);

  if (!decoded) {
    throw Errors.tokenInvalid();
  }

  // Attach user info to request
  request.user = decoded;
}

/**
 * Require admin role middleware
 * Use this for routes that require admin privileges
 * Extracts and validates JWT token from Authorization header
 */
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // First ensure user is authenticated
  if (!request.user) {
    const token = extractToken(request);

    if (!token) {
      throw Errors.tokenMissing();
    }

    const decoded = verifyToken(token);

    if (!decoded) {
      throw Errors.tokenInvalid();
    }

    request.user = decoded;
  }

  if (request.user.role !== "admin") {
    throw Errors.adminRequired();
  }
}

/**
 * Optional authentication middleware
 * Extracts user if token is present, but doesn't require it
 */
export async function optionalAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = extractToken(request);

  if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      request.user = decoded;
    }
  }
}
