export interface AdminUser {
  id: string;
  username: string;
  email: string | null;
  role: "user" | "admin";
  is_active: boolean;
  is_online: boolean;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
  last_activity_at: string | null;
}

export interface AdminUserListResponse {
  users: AdminUser[];
  total: number;
  limit: number;
  offset: number;
}

export interface AdminUserStats {
  total: number;
  admins: number;
  users: number;
}

export interface CreateUserRequest {
  username: string;
  email?: string;
  password: string;
  role: "user" | "admin";
}

export interface UpdateUserRequest {
  username?: string;
  email?: string;
  password?: string;
  role?: "user" | "admin";
  is_active?: boolean;
}

export interface UserListParams {
  limit?: number;
  offset?: number;
  role?: "user" | "admin";
  isActive?: boolean;
  isOnline?: boolean;
}
