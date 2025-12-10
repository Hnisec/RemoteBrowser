import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../env.js";

export interface TokenPayload {
  userId: string;
  username: string;
  role: "user" | "admin";
}

export interface DecodedToken extends TokenPayload {
  iat: number;
  exp: number;
}

/**
 * Parse a duration string like "24h", "7d", "30m" to seconds
 */
function parseExpiresIn(value: string): number {
  const match = value.match(/^(\d+)([smhd])$/);
  if (!match) {
    // Default to 24 hours if invalid format
    return 86400;
  }

  const num = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case "s":
      return num;
    case "m":
      return num * 60;
    case "h":
      return num * 3600;
    case "d":
      return num * 86400;
    default:
      return 86400;
  }
}

/**
 * Generate a JWT token for a user
 */
export function generateToken(payload: TokenPayload): string {
  const expiresInSeconds = parseExpiresIn(env.JWT_EXPIRES_IN);

  const options: SignOptions = {
    expiresIn: expiresInSeconds,
  };

  return jwt.sign(payload, env.JWT_SECRET, options);
}

/**
 * Verify and decode a JWT token
 * Returns null if the token is invalid or expired
 */
export function verifyToken(token: string): DecodedToken | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as DecodedToken;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Decode a JWT token without verification
 * Useful for extracting payload from expired tokens
 */
export function decodeToken(token: string): DecodedToken | null {
  try {
    const decoded = jwt.decode(token) as DecodedToken | null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Check if a token is expired
 */
export function isTokenExpired(token: string): boolean {
  const decoded = decodeToken(token);
  if (!decoded) {
    return true;
  }
  return decoded.exp * 1000 < Date.now();
}

/**
 * Get the remaining time until token expiration (in seconds)
 * Returns 0 if the token is already expired
 */
export function getTokenTimeToLive(token: string): number {
  const decoded = decodeToken(token);
  if (!decoded) {
    return 0;
  }
  const ttl = decoded.exp - Math.floor(Date.now() / 1000);
  return ttl > 0 ? ttl : 0;
}
