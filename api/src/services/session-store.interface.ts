import { SessionDetails } from "../modules/sessions/sessions.schema.js";
import { IProxyServer } from "../utils/proxy.js";
import { SessionBrowser } from "./session-browser.js";
import WebSocket from "ws";

/**
 * Extended Session type with runtime objects
 * Each session has its own independent Browser process
 */
export type RuntimeSession = SessionDetails & {
  completion: Promise<void>;
  complete: (value: void) => void;
  proxyServer: IProxyServer | undefined;
  sessionBrowser: SessionBrowser; // Independent browser for this session
  lastActivityAt: number;
  userId?: string; // Optional user ID for multi-tenant support
  projectId?: string | null; // Optional project ID for project association
  name?: string | null; // Optional session name
  targetUrl?: string | null; // Optional target URL for the session
  userDataDir?: string; // Path to user data directory (for cleanup)
  persist?: boolean; // Whether to persist user data after session ends
  websocketConnections?: Set<WebSocket>; // Active WebSocket connections for this session
};

/**
 * Session metadata that can be serialized (for Redis in Phase 2)
 */
export interface SessionMetadata {
  id: string;
  userId?: string;
  nodeId?: string; // For Phase 2: identify which instance owns this session
  createdAt: string;
  status: SessionDetails["status"];
  lastActivityAt: number;
}

/**
 * Interface for session storage
 * Phase 1: InMemorySessionStore
 * Phase 2: RedisSessionStore (future)
 */
export interface ISessionStore {
  /**
   * Store a session
   */
  set(sessionId: string, session: RuntimeSession): Promise<void>;

  /**
   * Retrieve a session by ID
   */
  get(sessionId: string): Promise<RuntimeSession | null>;

  /**
   * Delete a session
   */
  delete(sessionId: string): Promise<void>;

  /**
   * Get all sessions
   */
  getAll(): Promise<RuntimeSession[]>;

  /**
   * Get total number of active sessions
   */
  size(): Promise<number>;

  /**
   * Update last activity timestamp
   */
  updateActivity(sessionId: string): Promise<void>;

  /**
   * Get sessions that have been idle for longer than the specified time
   */
  getIdleSessions(idleTimeMs: number): Promise<RuntimeSession[]>;
}
