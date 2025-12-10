export interface User {
  id: string;
  username: string;
  email: string | null;
  password_hash: string;
  role: "user" | "admin";
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  last_login_at: Date | null;
}

export interface UserCreateInput {
  username: string;
  email?: string;
  password: string;
  role?: "user" | "admin";
}

export interface UserUpdateInput {
  username?: string;
  email?: string;
  password?: string;
  role?: "user" | "admin";
  is_active?: boolean;
}

export interface UserPublic {
  id: string;
  username: string;
  email: string | null;
  role: "user" | "admin";
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  last_login_at: Date | null;
}

export function toUserPublic(user: User): UserPublic {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    created_at: user.created_at,
    updated_at: user.updated_at,
    last_login_at: user.last_login_at,
  };
}
