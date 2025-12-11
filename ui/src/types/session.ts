export interface Session {
  id: string;
  createdAt: string;
  status: "idle" | "live" | "released" | "failed";
  duration: number;
  eventCount: number;
  dimensions?: {
    width: number;
    height: number;
  };
  timeout: number;
  creditsUsed: number;
  websocketUrl: string;
  debugUrl: string;
  debuggerUrl: string;
  sessionViewerUrl: string;
  webViewerUrl?: string;
  userAgent?: string;
  proxy?: string;
  proxyTxBytes: number;
  proxyRxBytes: number;
  solveCaptcha?: boolean;
  isSelenium?: boolean;
  // User and project info
  userId?: string;
  projectId?: string | null;
  name?: string | null;
  targetUrl?: string | null;
  userName?: string;
  projectName?: string | null;
}

export interface SessionListResponse {
  sessions: Session[];
  total?: number;
  limit?: number;
  offset?: number;
}

export interface CreateSessionRequest {
  sessionId?: string;
  projectId?: string;
  name?: string;
  targetUrl?: string;
  proxyUrl?: string;
  userAgent?: string;
  blockAds?: boolean;
  headless?: boolean;
  timezone?: string;
  dimensions?: {
    width: number;
    height: number;
  };
}

export interface SessionListParams {
  limit?: number;
  offset?: number;
  status?: "live" | "released" | "timeout" | "error";
  projectId?: string;
  viewAll?: boolean; // Admin only: if true, return all sessions, otherwise return user's sessions
}
