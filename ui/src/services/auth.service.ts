import { env } from "@/env";
import type { LoginRequest, LoginResponse, User, ChangePasswordRequest, UserProfile, UpdateEmailRequest } from "@/types/auth";

const API_URL = env.VITE_API_URL;

class AuthService {
  private getToken(): string | null {
    return localStorage.getItem("auth_token");
  }

  private setToken(token: string): void {
    localStorage.setItem("auth_token", token);
  }

  private removeToken(): void {
    localStorage.removeItem("auth_token");
  }

  private getStoredUser(): User | null {
    const user = localStorage.getItem("auth_user");
    if (!user || user === "undefined" || user === "null") {
      return null;
    }
    try {
      return JSON.parse(user);
    } catch {
      // Invalid JSON, clear the corrupted data
      this.removeStoredUser();
      return null;
    }
  }

  private setStoredUser(user: User): void {
    if (user) {
      localStorage.setItem("auth_user", JSON.stringify(user));
    }
  }

  private removeStoredUser(): void {
    localStorage.removeItem("auth_user");
  }

  getAuthHeaders(): Record<string, string> {
    const token = this.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await fetch(`${API_URL}/v1/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Login failed" }));
      throw new Error(error.message || "Login failed");
    }

    const data: LoginResponse = await response.json();

    if (data.token) {
      this.setToken(data.token);
      this.setStoredUser(data.user);
    }

    return data;
  }

  async logout(): Promise<void> {
    const token = this.getToken();

    if (token) {
      try {
        await fetch(`${API_URL}/v1/auth/logout`, {
          method: "POST",
          headers: {
            ...this.getAuthHeaders(),
          },
        });
      } catch {
        // Ignore logout API errors, still clear local state
      }
    }

    this.removeToken();
    this.removeStoredUser();
  }

  async getCurrentUser(): Promise<User | null> {
    const token = this.getToken();

    if (!token) {
      return null;
    }

    try {
      const response = await fetch(`${API_URL}/v1/auth/me`, {
        headers: {
          ...this.getAuthHeaders(),
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          this.removeToken();
          this.removeStoredUser();
        }
        return null;
      }

      const user = await response.json();
      this.setStoredUser(user);
      return user;
    } catch {
      return this.getStoredUser();
    }
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  getCachedUser(): User | null {
    return this.getStoredUser();
  }

  getCachedToken(): string | null {
    return this.getToken();
  }

  async getProfile(): Promise<UserProfile> {
    const response = await fetch(`${API_URL}/v1/auth/me`, {
      headers: {
        ...this.getAuthHeaders(),
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to get profile" }));
      throw new Error(error.message || "Failed to get profile");
    }

    return response.json();
  }

  async changePassword(data: ChangePasswordRequest): Promise<{ message: string }> {
    const response = await fetch(`${API_URL}/v1/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to change password" }));
      throw new Error(error.message || "Failed to change password");
    }

    return response.json();
  }

  async updateEmail(data: UpdateEmailRequest): Promise<{ message: string; email: string | null }> {
    const response = await fetch(`${API_URL}/v1/auth/email`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Failed to update email" }));
      throw new Error(error.message || "Failed to update email");
    }

    return response.json();
  }
}

export const authService = new AuthService();
