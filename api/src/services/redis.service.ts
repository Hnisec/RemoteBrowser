import { createClient, RedisClientType } from "redis";
import { FastifyBaseLogger } from "fastify";
import { env } from "../env.js";

/**
 * Redis Service - Singleton for Redis connection management
 */
class RedisService {
  private client: RedisClientType | null = null;
  private logger: FastifyBaseLogger | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  /**
   * Initialize Redis connection
   */
  async connect(logger: FastifyBaseLogger): Promise<void> {
    this.logger = logger;

    if (!env.REDIS_URL) {
      this.logger.warn(
        "[RedisService] REDIS_URL not configured, quota service will use in-memory fallback",
      );
      return;
    }

    try {
      this.client = createClient({
        url: env.REDIS_URL,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > this.maxReconnectAttempts) {
              this.logger?.error({ retries }, "[RedisService] Max reconnection attempts reached");
              return new Error("Max reconnection attempts reached");
            }
            // Exponential backoff: 100ms, 200ms, 400ms, etc.
            const delay = Math.min(retries * 100, 3000);
            this.logger?.warn({ retries, delay }, "[RedisService] Reconnecting...");
            return delay;
          },
        },
      });

      this.client.on("connect", () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.logger?.info("[RedisService] Connected to Redis");
      });

      this.client.on("disconnect", () => {
        this.isConnected = false;
        this.logger?.warn("[RedisService] Disconnected from Redis");
      });

      this.client.on("error", (err) => {
        this.logger?.error({ err }, "[RedisService] Redis error");
      });

      await this.client.connect();
    } catch (error) {
      this.logger.error({ error }, "[RedisService] Failed to connect to Redis");
      throw error;
    }
  }

  /**
   * Get Redis client (throws if not connected)
   */
  getClient(): RedisClientType {
    if (!this.client || !this.isConnected) {
      throw new Error("Redis client not connected");
    }
    return this.client;
  }

  /**
   * Check if Redis is available
   */
  isAvailable(): boolean {
    return this.isConnected && this.client !== null;
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.client && this.isConnected) {
      try {
        // Use disconnect() instead of quit() as it's faster and doesn't wait for pending commands
        // Add timeout to prevent hanging
        const disconnectPromise = this.client.disconnect();
        const timeoutPromise = new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error("Redis disconnect timeout")), 3000),
        );

        await Promise.race([disconnectPromise, timeoutPromise]);
        this.logger?.info("[RedisService] Disconnected from Redis");
      } catch (error) {
        this.logger?.warn(
          { error },
          "[RedisService] Error disconnecting from Redis, forcing close",
        );
      } finally {
        this.client = null;
        this.isConnected = false;
      }
    }
  }
}

// Export singleton instance
export const redisService = new RedisService();
