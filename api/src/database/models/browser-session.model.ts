export interface BrowserSession {
  id: string;
  user_id: string;
  project_id: string | null;
  name: string | null;
  target_url: string | null;
  status: "live" | "released" | "timeout" | "error" | "failed";
  config: Record<string, unknown>;
  created_at: Date;
  ended_at: Date | null;
  last_activity_at: Date;
}

export interface BrowserSessionCreateInput {
  id: string;
  user_id: string;
  project_id?: string;
  name?: string;
  target_url?: string;
  config?: Record<string, unknown>;
}

export interface BrowserSessionUpdateInput {
  status?: "live" | "released" | "timeout" | "error" | "failed";
  ended_at?: Date;
  last_activity_at?: Date;
}

export interface BrowserSessionWithDetails extends BrowserSession {
  user_username: string;
  project_name: string | null;
}
