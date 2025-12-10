import { FastifyBaseLogger } from "fastify";
import { ISessionStore, RuntimeSession } from "./session-store.interface.js";

/**
 * In-memory session store for Phase 1 (single instance)
 * This implementation keeps all sessions in memory using a Map
 */
export class InMemorySessionStore implements ISessionStore {
  private sessions: Map<string, RuntimeSession> = new Map();
  private logger: FastifyBaseLogger;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.logger.info("[InMemorySessionStore] Initialized");
  }

  async set(sessionId: string, session: RuntimeSession): Promise<void> {
    this.sessions.set(sessionId, session);
    this.logger.debug({ sessionId }, "[InMemorySessionStore] Session stored");
  }

  async get(sessionId: string): Promise<RuntimeSession | null> {
    return this.sessions.get(sessionId) || null;
  }

  async delete(sessionId: string): Promise<void> {
    const deleted = this.sessions.delete(sessionId);
    if (deleted) {
      this.logger.debug({ sessionId }, "[InMemorySessionStore] Session deleted");
    }
  }

  async getAll(): Promise<RuntimeSession[]> {
    return Array.from(this.sessions.values());
  }

  async size(): Promise<number> {
    return this.sessions.size;
  }

  async updateActivity(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActivityAt = Date.now();
    }
  }

  async getIdleSessions(idleTimeMs: number): Promise<RuntimeSession[]> {
    const now = Date.now();
    const idleSessions: RuntimeSession[] = [];

    for (const session of this.sessions.values()) {
      const idleTime = now - session.lastActivityAt;
      if (idleTime > idleTimeMs) {
        idleSessions.push(session);
      }
    }

    return idleSessions;
  }

  /**
   * Clear all sessions (for testing)
   */
  async clear(): Promise<void> {
    this.sessions.clear();
    this.logger.info("[InMemorySessionStore] All sessions cleared");
  }
}
