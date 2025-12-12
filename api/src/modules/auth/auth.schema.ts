import { z } from "zod";

// Login request schema
export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Login response schema
export const loginResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    username: z.string(),
    email: z.string().nullable(),
    role: z.enum(["user", "admin"]),
  }),
  expiresIn: z.string(),
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;

// User info response schema (for /auth/me)
export const userInfoSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string().nullable(),
  role: z.enum(["user", "admin"]),
  is_active: z.boolean(),
  created_at: z.string(),
  last_login_at: z.string().nullable(),
  quota: z
    .object({
      currentSessions: z.number(),
      maxSessions: z.number(),
      globalCurrentSessions: z.number(),
      globalMaxSessions: z.number(),
    })
    .optional(),
});

export type UserInfo = z.infer<typeof userInfoSchema>;

// Change password request schema
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// Logout response schema
export const logoutResponseSchema = z.object({
  message: z.string(),
});

export type LogoutResponse = z.infer<typeof logoutResponseSchema>;

// Update email request schema
export const updateEmailSchema = z.object({
  email: z.string().email("Invalid email format").optional().or(z.literal("")),
});

export type UpdateEmailInput = z.infer<typeof updateEmailSchema>;

// Schema for OpenAPI docs
const LoginRequest = loginSchema;
const LoginResponse = loginResponseSchema;
const UserInfoResponse = userInfoSchema;
const ChangePasswordRequest = changePasswordSchema;
const LogoutResponse = logoutResponseSchema;
const UpdateEmailRequest = updateEmailSchema;

export const authSchemas = {
  LoginRequest,
  LoginResponse,
  UserInfoResponse,
  ChangePasswordRequest,
  LogoutResponse,
  UpdateEmailRequest,
};

export default authSchemas;
