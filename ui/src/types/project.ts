export interface Project {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectListResponse {
  projects: Project[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
}

// Admin types
export interface AdminProject extends Project {
  owner_username: string;
}

export interface AdminProjectListResponse {
  projects: AdminProject[];
  total: number;
  limit: number;
  offset: number;
}
