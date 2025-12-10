export interface Project {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ProjectCreateInput {
  name: string;
  description?: string;
  owner_id: string;
  is_default?: boolean;
}

export interface ProjectUpdateInput {
  name?: string;
  description?: string;
}

export interface ProjectWithOwner extends Project {
  owner_username: string;
}
