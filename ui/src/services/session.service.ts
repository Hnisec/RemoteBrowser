import { env } from "@/env";
import { authService } from "./auth.service";
import type {
  Session,
  SessionListResponse,
  SessionListParams,
  CreateSessionRequest,
} from "@/types/session";

const API_URL = env.VITE_API_URL;

// User browser session resource info
export interface UserBrowserSessionResource {
  sessionId: string;
  sessionName: string | null;
  projectId: string | null;
  projectName: string | null;
  pid: number | null;
  cpu: number;
  memory: number;
  memoryFormatted: string;
  processCount: number;
  createdAt: string;
  duration: number;
}

// User stats response
export interface UserStats {
  sessions: {
    active: number;
    total: number;
  };
  quota: {
    used: number;
    max: number;
  };
  browserSessions: UserBrowserSessionResource[];
  browserResourceSummary: {
    totalCpu: number;
    totalMemory: number;
    totalMemoryFormatted: string;
    totalProcesses: number;
  };
}

class SessionService {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...authService.getAuthHeaders(),
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "Request failed" }));
      throw new Error(error.message || `Request failed with status ${response.status}`);
    }

    return response.json();
  }

  async getSessions(params?: SessionListParams): Promise<SessionListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set("limit", String(params.limit));
    if (params?.offset) searchParams.set("offset", String(params.offset));
    if (params?.status) searchParams.set("status", params.status);
    if (params?.projectId) searchParams.set("projectId", params.projectId);
    if (params?.viewAll) searchParams.set("viewAll", "true");

    const queryString = searchParams.toString();
    const endpoint = `/v1/sessions${queryString ? `?${queryString}` : ""}`;

    return this.request<SessionListResponse>(endpoint);
  }

  async getSession(id: string): Promise<Session> {
    return this.request<Session>(`/v1/sessions/${id}`);
  }

  async createSession(data: CreateSessionRequest): Promise<Session> {
    return this.request<Session>("/v1/sessions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async releaseSession(id: string): Promise<Session & { success: boolean }> {
    return this.request<Session & { success: boolean }>(`/v1/sessions/${id}/release`, {
      method: "POST",
    });
  }

  // Get user's session stats and browser resource info
  async getUserStats(): Promise<UserStats> {
    return this.request<UserStats>("/v1/sessions/stats");
  }

  formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  getStatusColor(status: Session["status"]): string {
    switch (status) {
      case "live":
        return "bg-green-500";
      case "idle":
        return "bg-yellow-500";
      case "released":
        return "bg-gray-400";
      case "failed":
        return "bg-red-500";
      default:
        return "bg-gray-400";
    }
  }

  getStatusLabel(status: Session["status"]): string {
    switch (status) {
      case "live":
        return "运行中";
      case "idle":
        return "空闲";
      case "released":
        return "已释放";
      case "failed":
        return "失败";
      default:
        return status;
    }
  }
}

export const sessionService = new SessionService();
