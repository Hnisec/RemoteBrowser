import { z } from "zod";

// User list query schema
export const userListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  role: z.enum(["user", "admin"]).optional(),
  isActive: z.coerce.boolean().optional(),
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

// User response schema (for OpenAPI docs)
export const userResponseSchema = {
  type: "object",
  properties: {
    id: { type: "string", format: "uuid" },
    username: { type: "string" },
    email: { type: "string", nullable: true },
    role: { type: "string", enum: ["user", "admin"] },
    is_active: { type: "boolean" },
    created_at: { type: "string", format: "date-time" },
    updated_at: { type: "string", format: "date-time" },
    last_login_at: { type: "string", format: "date-time", nullable: true },
  },
};

export const userListResponseSchema = {
  type: "object",
  properties: {
    users: {
      type: "array",
      items: userResponseSchema,
    },
    total: { type: "number" },
    limit: { type: "number" },
    offset: { type: "number" },
  },
};
