import { env } from "@/env";
import { authService } from "./auth.service";
import type {
  Project,
  ProjectListResponse,
  CreateProjectRequest,
  UpdateProjectRequest,
  AdminProjectListResponse,
} from "@/types/project";

const API_URL = env.VITE_API_URL;

class ProjectService {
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

  async getProjects(params?: {
    limit?: number;
    offset?: number;
  }): Promise<ProjectListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set("limit", String(params.limit));
    if (params?.offset) searchParams.set("offset", String(params.offset));

    const queryString = searchParams.toString();
    const endpoint = `/v1/projects${queryString ? `?${queryString}` : ""}`;

    return this.request<ProjectListResponse>(endpoint);
  }

  async getProject(id: string): Promise<Project> {
    return this.request<Project>(`/v1/projects/${id}`);
  }

  async createProject(data: CreateProjectRequest): Promise<Project> {
    return this.request<Project>("/v1/projects", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: UpdateProjectRequest): Promise<Project> {
    return this.request<Project>(`/v1/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async deleteProject(id: string): Promise<void> {
    await this.request(`/v1/projects/${id}`, {
      method: "DELETE",
    });
  }

  // Admin methods
  async getAllProjects(params?: {
    limit?: number;
    offset?: number;
    search?: string;
  }): Promise<AdminProjectListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set("limit", String(params.limit));
    if (params?.offset) searchParams.set("offset", String(params.offset));
    if (params?.search) searchParams.set("search", params.search);

    const queryString = searchParams.toString();
    const endpoint = `/v1/admin/projects${queryString ? `?${queryString}` : ""}`;

    return this.request<AdminProjectListResponse>(endpoint);
  }
}

export const projectService = new ProjectService();
