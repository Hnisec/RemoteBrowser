import { env } from "@/env";
import { authService } from "@/services/auth.service";
import type {
  AdminUser,
  AdminUserListResponse,
  AdminUserStats,
  CreateUserRequest,
  UpdateUserRequest,
  UserListParams,
} from "@/types/user";

const API_URL = env.VITE_API_URL;

class UserService {
  private getAuthHeaders(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      ...authService.getAuthHeaders(),
    };
  }

  async getUsers(params: UserListParams = {}): Promise<AdminUserListResponse> {
    const searchParams = new URLSearchParams();
    if (params.limit) searchParams.set("limit", params.limit.toString());
    if (params.offset) searchParams.set("offset", params.offset.toString());
    if (params.role) searchParams.set("role", params.role);
    if (params.isActive !== undefined) searchParams.set("isActive", params.isActive.toString());
    if (params.isOnline !== undefined) searchParams.set("isOnline", params.isOnline.toString());

    const queryString = searchParams.toString();
    const url = `${API_URL}/v1/admin/users${queryString ? `?${queryString}` : ""}`;

    const response = await fetch(url, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to get users" }));
      throw new Error(error.message || "Failed to get users");
    }

    return response.json();
  }

  async getUser(id: string): Promise<AdminUser> {
    const response = await fetch(`${API_URL}/v1/admin/users/${id}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to get user" }));
      throw new Error(error.message || "Failed to get user");
    }

    return response.json();
  }

  async createUser(data: CreateUserRequest): Promise<AdminUser> {
    const response = await fetch(`${API_URL}/v1/admin/users`, {
      method: "POST",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to create user" }));
      throw new Error(error.message || "Failed to create user");
    }

    return response.json();
  }

  async updateUser(id: string, data: UpdateUserRequest): Promise<AdminUser> {
    const response = await fetch(`${API_URL}/v1/admin/users/${id}`, {
      method: "PATCH",
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to update user" }));
      throw new Error(error.message || "Failed to update user");
    }

    return response.json();
  }

  async deleteUser(id: string): Promise<void> {
    const response = await fetch(`${API_URL}/v1/admin/users/${id}`, {
      method: "DELETE",
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to delete user" }));
      throw new Error(error.message || "Failed to delete user");
    }
  }

  async toggleUserStatus(id: string): Promise<AdminUser & { message: string }> {
    const response = await fetch(`${API_URL}/v1/admin/users/${id}/toggle-status`, {
      method: "POST",
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to toggle user status" }));
      throw new Error(error.message || "Failed to toggle user status");
    }

    return response.json();
  }

  async getStats(): Promise<AdminUserStats> {
    const response = await fetch(`${API_URL}/v1/admin/users/stats`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to get user stats" }));
      throw new Error(error.message || "Failed to get user stats");
    }

    return response.json();
  }
}

export const userService = new UserService();
