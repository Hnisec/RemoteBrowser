import { FastifyRequest, FastifyReply } from "fastify";
import { userRepository } from "../../database/repositories/user.repository.js";
import { projectRepository } from "../../database/repositories/project.repository.js";
import { toUserPublic, isUserOnline, User } from "../../database/models/user.model.js";
import { Errors } from "../../utils/errors.js";
import { auditService } from "../../services/audit.service.js";
import type { UserListQuery, CreateUserInput, UpdateUserInput } from "./users.schema.js";

/**
 * Convert user to public format with online status
 */
function toUserWithOnlineStatus(user: User) {
  const publicUser = toUserPublic(user);
  return {
    ...publicUser,
    is_online: isUserOnline(user.last_activity_at),
  };
}

/**
 * Get all users (admin only)
 * GET /v1/admin/users
 */
export async function getUsersHandler(
  request: FastifyRequest<{ Querystring: UserListQuery }>,
  reply: FastifyReply,
) {
  const { limit, offset, role, isActive, isOnline } = request.query;

  const { users, total } = await userRepository.findAll({
    limit,
    offset,
    role,
    isActive,
    isOnline,
  });

  return reply.send({
    users: users.map(toUserWithOnlineStatus),
    total,
    limit,
    offset,
  });
}

/**
 * Get a single user by ID (admin only)
 * GET /v1/admin/users/:id
 */
export async function getUserHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const { id } = request.params;

  const user = await userRepository.findById(id);
  if (!user) {
    throw Errors.userNotFound();
  }

  return reply.send(toUserWithOnlineStatus(user));
}

/**
 * Create a new user (admin only)
 * POST /v1/admin/users
 */
export async function createUserHandler(
  request: FastifyRequest<{ Body: CreateUserInput }>,
  reply: FastifyReply,
) {
  const { username, email, password, role } = request.body;

  // Create user
  const user = await userRepository.create({
    username,
    email: email || undefined,
    password,
    role,
  });

  // Create default project for the user
  await projectRepository.create({
    name: "默认项目",
    description: "自动创建的默认项目",
    owner_id: user.id,
    is_default: true,
  });

  // Log audit event
  await auditService.logAdminUserCreate(
    request.user!.userId,
    user.id,
    user.username,
    user.role,
    request,
  );

  return reply.code(201).send(toUserWithOnlineStatus(user));
}

/**
 * Update a user (admin only)
 * PATCH /v1/admin/users/:id
 */
export async function updateUserHandler(
  request: FastifyRequest<{ Params: { id: string }; Body: UpdateUserInput }>,
  reply: FastifyReply,
) {
  const { id } = request.params;
  const updates = request.body;

  // Prevent admin from disabling their own account
  if (updates.is_active === false && request.user?.userId === id) {
    throw Errors.cannotDisableSelf();
  }

  // Prevent admin from demoting themselves
  if (updates.role === "user" && request.user?.userId === id) {
    throw Errors.cannotDemoteSelf();
  }

  const user = await userRepository.update(id, updates);
  if (!user) {
    throw Errors.userNotFound();
  }

  // Log audit event
  await auditService.logAdminUserUpdate(request.user!.userId, id, user.username, updates, request);

  return reply.send(toUserWithOnlineStatus(user));
}

/**
 * Delete a user (admin only)
 * DELETE /v1/admin/users/:id
 */
export async function deleteUserHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const { id } = request.params;

  // Prevent admin from deleting their own account
  if (request.user?.userId === id) {
    throw Errors.cannotDeleteSelf();
  }

  const deleted = await userRepository.delete(id);
  if (!deleted) {
    throw Errors.userNotFound();
  }

  return reply.send({ message: "用户已删除" });
}

/**
 * Toggle user active status (admin only)
 * POST /v1/admin/users/:id/toggle-status
 */
export async function toggleUserStatusHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const { id } = request.params;

  // Prevent admin from disabling their own account
  if (request.user?.userId === id) {
    throw Errors.cannotDisableSelf();
  }

  const user = await userRepository.findById(id);
  if (!user) {
    throw Errors.userNotFound();
  }

  const updatedUser = await userRepository.update(id, {
    is_active: !user.is_active,
  });

  // Log audit event
  await auditService.logAdminUserToggleStatus(
    request.user!.userId,
    id,
    user.username,
    updatedUser!.is_active,
    request,
  );

  return reply.send({
    ...toUserWithOnlineStatus(updatedUser!),
    message: updatedUser!.is_active ? "用户已启用" : "用户已禁用",
  });
}

/**
 * Get user statistics (admin only)
 * GET /v1/admin/users/stats
 */
export async function getUserStatsHandler(request: FastifyRequest, reply: FastifyReply) {
  const [totalUsers, adminCount, userCount] = await Promise.all([
    userRepository.count(),
    userRepository.countByRole("admin"),
    userRepository.countByRole("user"),
  ]);

  return reply.send({
    total: totalUsers,
    admins: adminCount,
    users: userCount,
  });
}
