import { FastifyRequest, FastifyReply } from "fastify";
import { userRepository } from "../../database/repositories/user.repository.js";
import { comparePassword } from "../../utils/password.js";
import { generateToken } from "../../utils/jwt.js";
import { Errors } from "../../utils/errors.js";
import { env } from "../../env.js";
import { quotaService } from "../../services/quota.service.js";
import { auditService } from "../../services/audit.service.js";
import type { LoginInput, LoginResponse, UserInfo, UpdateEmailInput } from "./auth.schema.js";

/**
 * Handle user login
 * POST /v1/auth/login
 */
export async function loginHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<LoginResponse> {
  const body = request.body as LoginInput;
  const { username, password } = body;

  // Find user by username
  const user = await userRepository.findByUsername(username);

  if (!user) {
    throw Errors.invalidCredentials();
  }

  // Check if user is active
  if (!user.is_active) {
    throw Errors.accountDisabled();
  }

  // Verify password
  const isValidPassword = await comparePassword(password, user.password_hash);

  if (!isValidPassword) {
    throw Errors.invalidCredentials();
  }

  // Update last login time
  await userRepository.updateLastLogin(user.id);

  // Log audit event
  await auditService.logLogin(user.id, user.username, request);

  // Generate JWT token
  const token = generateToken({
    userId: user.id,
    username: user.username,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
    expiresIn: env.JWT_EXPIRES_IN,
  };
}

/**
 * Handle user logout
 * POST /v1/auth/logout
 */
export async function logoutHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ message: string }> {
  // Log audit event
  if (request.user) {
    await auditService.logLogout(request.user.userId, request.user.username, request);
  }

  // JWT is stateless, so we just return success
  // In the future, we could implement a token blacklist
  return {
    message: "Logged out successfully",
  };
}

/**
 * Get current user info
 * GET /v1/auth/me
 */
export async function getMeHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<UserInfo> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const user = await userRepository.findById(request.user.userId);

  if (!user) {
    throw Errors.userNotFound();
  }

  if (!user.is_active) {
    throw Errors.accountDisabled();
  }

  // Get quota info for the user
  const quotaInfo = await quotaService.getQuotaInfo(request.user.userId);

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    created_at: user.created_at.toISOString(),
    last_login_at: user.last_login_at?.toISOString() || null,
    quota: quotaInfo,
  };
}

/**
 * Change password
 * POST /v1/auth/change-password
 */
export async function changePasswordHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ message: string }> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const body = request.body as { currentPassword: string; newPassword: string };
  const { currentPassword, newPassword } = body;

  const user = await userRepository.findById(request.user.userId);

  if (!user) {
    throw Errors.userNotFound();
  }

  // Verify current password
  const isValidPassword = await comparePassword(currentPassword, user.password_hash);

  if (!isValidPassword) {
    throw Errors.invalidCredentials();
  }

  // Update password
  await userRepository.update(user.id, { password: newPassword });

  // Log audit event
  await auditService.logPasswordChange(user.id, request);

  return {
    message: "Password changed successfully",
  };
}

/**
 * Update email
 * PATCH /v1/auth/email
 */
export async function updateEmailHandler(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ message: string; email: string | null }> {
  if (!request.user) {
    throw Errors.tokenMissing();
  }

  const body = request.body as UpdateEmailInput;
  const email = body.email || null;

  const user = await userRepository.findById(request.user.userId);

  if (!user) {
    throw Errors.userNotFound();
  }

  // Update email
  await userRepository.update(user.id, { email: email || undefined });

  // Log audit event
  await auditService.logEmailUpdate(user.id, email, request);

  return {
    message: "Email updated successfully",
    email,
  };
}
