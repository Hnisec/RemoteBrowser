import { FastifyBaseLogger } from "fastify";
import { redisService } from "./redis.service.js";
import { env } from "../env.js";

/**
 * Redis key prefixes for quota tracking
 */
const REDIS_KEYS = {
  USER_SESSIONS: "quota:user:sessions:", // quota:user:sessions:{userId}
  GLOBAL_SESSIONS: "quota:global:sessions",
};

/**
 * In-memory fallback for quota tracking when Redis is unavailable
 */
class InMemoryQuotaStore {
  private userSessions: Map<string, number> = new Map();
  private globalSessions = 0;

  increment(userId: string): number {
    const current = this.userSessions.get(userId) || 0;
    this.userSessions.set(userId, current + 1);
    this.globalSessions++;
    return current + 1;
  }

  decrement(userId: string): number {
    const current = this.userSessions.get(userId) || 0;
    const newValue = Math.max(0, current - 1);
    this.userSessions.set(userId, newValue);
    this.globalSessions = Math.max(0, this.globalSessions - 1);
    return newValue;
  }

  getUserCount(userId: string): number {
    return this.userSessions.get(userId) || 0;
  }

  getGlobalCount(): number {
    return this.globalSessions;
  }

  reset(userId: string): void {
    const userCount = this.userSessions.get(userId) || 0;
    this.globalSessions = Math.max(0, this.globalSessions - userCount);
    this.userSessions.set(userId, 0);
  }
}

/**
 * Quota check result
 */
export interface QuotaCheckResult {
  allowed: boolean;
  reason?: "user_quota_exceeded" | "global_quota_exceeded";
  currentUserSessions: number;
  maxUserSessions: number;
  currentGlobalSessions: number;
  maxGlobalSessions: number;
}

/**
 * Quota info for user
 */
export interface QuotaInfo {
  currentSessions: number;
  maxSessions: number;
  globalCurrentSessions: number;
  globalMaxSessions: number;
}

/**
 * Quota Service - Manages session quotas using Redis or in-memory fallback
 */
class QuotaService {
  private logger: FastifyBaseLogger | null = null;
  private memoryStore = new InMemoryQuotaStore();

  /**
   * Initialize quota service
   */
  init(logger: FastifyBaseLogger): void {
    this.logger = logger;
    this.logger.info("[QuotaService] Initialized");
  }

  /**
   * Check if user can create a new session
   */
  async checkQuota(userId: string): Promise<QuotaCheckResult> {
    const maxUserSessions = env.USER_MAX_CONCURRENT_SESSIONS;
    const maxGlobalSessions = env.GLOBAL_MAX_CONCURRENT_SESSIONS;

    let currentUserSessions: number;
    let currentGlobalSessions: number;

    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const [userCount, globalCount] = await Promise.all([
          client.get(REDIS_KEYS.USER_SESSIONS + userId),
          client.get(REDIS_KEYS.GLOBAL_SESSIONS),
        ]);
        currentUserSessions = parseInt(userCount || "0", 10);
        currentGlobalSessions = parseInt(globalCount || "0", 10);
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        currentUserSessions = this.memoryStore.getUserCount(userId);
        currentGlobalSessions = this.memoryStore.getGlobalCount();
      }
    } else {
      currentUserSessions = this.memoryStore.getUserCount(userId);
      currentGlobalSessions = this.memoryStore.getGlobalCount();
    }

    // Check global quota first
    if (currentGlobalSessions >= maxGlobalSessions) {
      return {
        allowed: false,
        reason: "global_quota_exceeded",
        currentUserSessions,
        maxUserSessions,
        currentGlobalSessions,
        maxGlobalSessions,
      };
    }

    // Check user quota
    if (currentUserSessions >= maxUserSessions) {
      return {
        allowed: false,
        reason: "user_quota_exceeded",
        currentUserSessions,
        maxUserSessions,
        currentGlobalSessions,
        maxGlobalSessions,
      };
    }

    return {
      allowed: true,
      currentUserSessions,
      maxUserSessions,
      currentGlobalSessions,
      maxGlobalSessions,
    };
  }

  /**
   * Increment session count for user (call when session is created)
   */
  async incrementSession(userId: string): Promise<number> {
    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const [userCount] = await Promise.all([
          client.incr(REDIS_KEYS.USER_SESSIONS + userId),
          client.incr(REDIS_KEYS.GLOBAL_SESSIONS),
        ]);
        this.logger?.debug(
          { userId, count: userCount },
          "[QuotaService] Incremented session count",
        );
        return userCount;
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        return this.memoryStore.increment(userId);
      }
    }
    return this.memoryStore.increment(userId);
  }

  /**
   * Decrement session count for user (call when session is released)
   */
  async decrementSession(userId: string): Promise<number> {
    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const [userCount] = await Promise.all([
          client.decr(REDIS_KEYS.USER_SESSIONS + userId),
          client.decr(REDIS_KEYS.GLOBAL_SESSIONS),
        ]);

        // Ensure counts don't go negative
        const finalCount = Math.max(0, userCount);
        if (userCount < 0) {
          await client.set(REDIS_KEYS.USER_SESSIONS + userId, "0");
        }

        this.logger?.debug(
          { userId, count: finalCount },
          "[QuotaService] Decremented session count",
        );
        return finalCount;
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        return this.memoryStore.decrement(userId);
      }
    }
    return this.memoryStore.decrement(userId);
  }

  /**
   * Get current session count for user
   */
  async getUserSessionCount(userId: string): Promise<number> {
    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const count = await client.get(REDIS_KEYS.USER_SESSIONS + userId);
        return parseInt(count || "0", 10);
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        return this.memoryStore.getUserCount(userId);
      }
    }
    return this.memoryStore.getUserCount(userId);
  }

  /**
   * Get global session count
   */
  async getGlobalSessionCount(): Promise<number> {
    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const count = await client.get(REDIS_KEYS.GLOBAL_SESSIONS);
        return parseInt(count || "0", 10);
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        return this.memoryStore.getGlobalCount();
      }
    }
    return this.memoryStore.getGlobalCount();
  }

  /**
   * Get quota info for user
   */
  async getQuotaInfo(userId: string): Promise<QuotaInfo> {
    const [currentSessions, globalCurrentSessions] = await Promise.all([
      this.getUserSessionCount(userId),
      this.getGlobalSessionCount(),
    ]);

    return {
      currentSessions,
      maxSessions: env.USER_MAX_CONCURRENT_SESSIONS,
      globalCurrentSessions,
      globalMaxSessions: env.GLOBAL_MAX_CONCURRENT_SESSIONS,
    };
  }

  /**
   * Reset session count for user (for cleanup/recovery)
   */
  async resetUserSessions(userId: string): Promise<void> {
    if (redisService.isAvailable()) {
      try {
        const client = redisService.getClient();
        const currentCount = await client.get(REDIS_KEYS.USER_SESSIONS + userId);
        const count = parseInt(currentCount || "0", 10);

        // Decrement global count by user's count
        if (count > 0) {
          await client.decrBy(REDIS_KEYS.GLOBAL_SESSIONS, count);
        }

        // Reset user count
        await client.set(REDIS_KEYS.USER_SESSIONS + userId, "0");

        this.logger?.info({ userId, previousCount: count }, "[QuotaService] Reset user sessions");
      } catch (error) {
        this.logger?.warn({ error }, "[QuotaService] Redis error, falling back to memory");
        this.memoryStore.reset(userId);
      }
    } else {
      this.memoryStore.reset(userId);
    }
  }

  /**
   * Sync quota counts from database (for recovery after restart)
   * This should be called on startup to ensure Redis counts match actual sessions
   */
  async syncFromDatabase(
    getActiveSessionCounts: () => Promise<{ userId: string; count: number }[]>,
  ): Promise<void> {
    if (!redisService.isAvailable()) {
      this.logger?.warn("[QuotaService] Redis not available, skipping sync");
      return;
    }

    try {
      const client = redisService.getClient();
      const sessionCounts = await getActiveSessionCounts();

      let globalCount = 0;

      for (const { userId, count } of sessionCounts) {
        await client.set(REDIS_KEYS.USER_SESSIONS + userId, count.toString());
        globalCount += count;
      }

      await client.set(REDIS_KEYS.GLOBAL_SESSIONS, globalCount.toString());

      this.logger?.info(
        { userCount: sessionCounts.length, globalSessions: globalCount },
        "[QuotaService] Synced quota counts from database",
      );
    } catch (error) {
      this.logger?.error({ error }, "[QuotaService] Failed to sync from database");
    }
  }

  /**
   * Get quota configuration
   */
  getQuotaConfig(): { maxGlobalSessions: number; maxUserSessions: number } {
    return {
      maxGlobalSessions: env.GLOBAL_MAX_CONCURRENT_SESSIONS,
      maxUserSessions: env.USER_MAX_CONCURRENT_SESSIONS,
    };
  }
}

// Export singleton instance
export const quotaService = new QuotaService();
