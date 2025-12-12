import { env } from "@/env";
import { authService } from "./auth.service";
import type {
  AuditLogListResponse,
  AuditLogListParams,
} from "@/types/audit-log";

const API_URL = env.VITE_API_URL;

class AuditLogService {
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

  async getAuditLogs(params?: AuditLogListParams): Promise<AuditLogListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set("limit", String(params.limit));
    if (params?.offset) searchParams.set("offset", String(params.offset));
    if (params?.userId) searchParams.set("userId", params.userId);
    if (params?.action) searchParams.set("action", params.action);
    if (params?.resourceType) searchParams.set("resourceType", params.resourceType);
    if (params?.startDate) searchParams.set("startDate", params.startDate);
    if (params?.endDate) searchParams.set("endDate", params.endDate);

    const queryString = searchParams.toString();
    const endpoint = `/v1/admin/audit-logs${queryString ? `?${queryString}` : ""}`;

    return this.request<AuditLogListResponse>(endpoint);
  }

  async getActions(): Promise<{ actions: string[] }> {
    return this.request<{ actions: string[] }>("/v1/admin/audit-logs/actions");
  }

  async getResourceTypes(): Promise<{ resourceTypes: string[] }> {
    return this.request<{ resourceTypes: string[] }>("/v1/admin/audit-logs/resource-types");
  }

  // Helper method to format action for display
  formatAction(action: string): string {
    const actionMap: Record<string, string> = {
      "user.login": "用户登录",
      "user.logout": "用户登出",
      "user.create": "创建用户",
      "user.update": "更新用户",
      "user.delete": "删除用户",
      "project.create": "创建项目",
      "project.update": "更新项目",
      "project.delete": "删除项目",
      "session.create": "创建会话",
      "session.release": "释放会话",
      "admin.user_create": "管理员创建用户",
      "admin.user_update": "管理员更新用户",
      "admin.user_disable": "管理员禁用/启用用户",
      "admin.password_change": "修改密码",
      "admin.email_update": "更新邮箱",
    };
    return actionMap[action] || action;
  }

  // Helper method to format resource type for display
  formatResourceType(resourceType: string | null): string {
    if (!resourceType) return "-";
    const typeMap: Record<string, string> = {
      user: "用户",
      project: "项目",
      session: "会话",
    };
    return typeMap[resourceType] || resourceType;
  }
}

export const auditLogService = new AuditLogService();
