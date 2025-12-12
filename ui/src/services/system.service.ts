import { env } from "@/env";
import { authService } from "./auth.service";

const API_URL = env.VITE_API_URL;

export interface BrowserSessionResource {
  sessionId: string;
  sessionName: string | null;
  userId: string | null;
  userName: string | null;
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

export interface BrowserResourceSummary {
  totalCpu: number;
  totalMemory: number;
  totalMemoryFormatted: string;
  totalProcesses: number;
}

export interface SystemStats {
  users: {
    total: number;
    admins: number;
    regularUsers: number;
    active: number;
    inactive: number;
  };
  projects: {
    total: number;
  };
  sessions: {
    active: number;
    total: number;
  };
  system: {
    uptime: number;
    memoryUsage: {
      used: number;
      total: number;
      percentage: number;
    };
    nodeVersion: string;
  };
  quotas: {
    maxGlobalSessions: number;
    maxUserSessions: number;
  };
  browserSessions?: BrowserSessionResource[];
  browserResourceSummary?: BrowserResourceSummary;
}

class SystemService {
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

  async getStats(): Promise<SystemStats> {
    return this.request<SystemStats>("/v1/admin/system/stats");
  }

  // Helper to format bytes
  formatBytes(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  // Helper to format uptime
  formatUptime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}天 ${hours % 24}小时`;
    }
    if (hours > 0) {
      return `${hours}小时 ${minutes % 60}分钟`;
    }
    if (minutes > 0) {
      return `${minutes}分钟 ${seconds % 60}秒`;
    }
    return `${seconds}秒`;
  }

  // Helper to format duration in short form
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
}

export const systemService = new SystemService();
