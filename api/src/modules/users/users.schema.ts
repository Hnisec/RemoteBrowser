import { z } from "zod";

// User list query schema
export const userListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  role: z.enum(["user", "admin"]).optional(),
  isActive: z.coerce.boolean().optional(),
  isOnline: z.coerce.boolean().optional(),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;

// Create user schema
export const createUserSchema = z.object({
  username: z
    .string()
    .min(3, "用户名至少需要3个字符")
    .max(50, "用户名不能超过50个字符")
    .regex(/^[a-zA-Z0-9_-]+$/, "用户名只能包含字母、数字、下划线和连字符"),
  email: z.string().email("请输入有效的邮箱地址").optional().or(z.literal("")),
  password: z.string().min(6, "密码至少需要6个字符").max(100, "密码不能超过100个字符"),
  role: z.enum(["user", "admin"]).default("user"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

// Update user schema
export const updateUserSchema = z.object({
  username: z
    .string()
    .min(3, "用户名至少需要3个字符")
    .max(50, "用户名不能超过50个字符")
    .regex(/^[a-zA-Z0-9_-]+$/, "用户名只能包含字母、数字、下划线和连字符")
    .optional(),
  email: z.string().email("请输入有效的邮箱地址").optional().or(z.literal("")),
  password: z.string().min(6, "密码至少需要6个字符").max(100, "密码不能超过100个字符").optional(),
  role: z.enum(["user", "admin"]).optional(),
  is_active: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// User response schema (Zod version for OpenAPI)
export const userSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().nullable(),
  role: z.enum(["user", "admin"]),
  is_active: z.boolean(),
  is_online: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
  last_login_at: z.string().nullable(),
  last_activity_at: z.string().nullable(),
});

export const usersListResponseSchema = z.object({
  users: z.array(userSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

// Schema for OpenAPI docs
const User = userSchema;
const UserListQuery = userListQuerySchema;
const CreateUser = createUserSchema;
const UpdateUser = updateUserSchema;
const UserListResponse = usersListResponseSchema;

export const usersSchemas = {
  User,
  UserListQuery,
  CreateUser,
  UpdateUser,
  UserListResponse,
};

export default usersSchemas;
