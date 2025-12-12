import { z } from "zod";
import { config } from "dotenv";

config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["test", "development", "staging", "production", "preview"])
    .default("development"),
  HOST: z.string().optional().default("0.0.0.0"),
  DOMAIN: z.string().optional(),
  PORT: z.string().optional().default("3000"),
  USE_SSL: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  CDP_REDIRECT_PORT: z.string().optional().default("9222"),
  CDP_DOMAIN: z.string().optional(),
  PROXY_URL: z.string().optional(),
  DEFAULT_HEADERS: z
    .string()
    .optional()
    .transform((val) => (val ? JSON.parse(val) : {}))
    .pipe(z.record(z.string()).optional().default({})),
  KILL_TIMEOUT: z.string().optional().default("0"),
  CHROME_EXECUTABLE_PATH: z.string().optional(),
  CHROME_HEADLESS: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("true"),
  DISPLAY: z.string().optional().default(":10"),
  ENABLE_CDP_LOGGING: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  LOG_CUSTOM_EMIT_EVENTS: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  ENABLE_VERBOSE_LOGGING: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  DEFAULT_TIMEZONE: z.string().optional(),
  TIMEZONE_SERVICE_URL: z.string().optional(),
  SKIP_FINGERPRINT_INJECTION: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  CHROME_ARGS: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(" ").map((arg) => arg.trim()) : []))
    .default(""),
  FILTER_CHROME_ARGS: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(" ").map((arg) => arg.trim()) : []))
    .default(""),
  DEBUG_CHROME_PROCESS: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  PROXY_INTERNAL_BYPASS: z.string().optional(),
  CHROME_USER_DATA_DIR: z.string().optional(),
  LOG_STORAGE_ENABLED: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),
  LOG_STORAGE_PATH: z.string().optional(),
  // Phase 1: Multi-session support
  MAX_CONCURRENT_SESSIONS: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .default("10"),
  SESSION_IDLE_TIMEOUT_MS: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 30 * 60 * 1000))
    .default("1800000"), // 30 minutes
  // Phase 2: Session store type (memory | redis)
  SESSION_STORE_TYPE: z.enum(["memory", "redis"]).default("memory"),
  REDIS_URL: z.string().optional(),
  NODE_ID: z.string().optional(), // For Phase 2: identify this instance

  // Database configuration (PostgreSQL)
  DATABASE_URL: z.string().optional(),
  DB_HOST: z.string().optional().default("localhost"),
  DB_PORT: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 5432))
    .default("5432"),
  DB_NAME: z.string().optional().default("steel_browser"),
  DB_USER: z.string().optional().default("postgres"),
  DB_PASSWORD: z.string().optional().default(""),
  DB_SSL: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1")
    .default("false"),

  // JWT configuration
  JWT_SECRET: z.string().optional().default("steel-browser-secret-change-in-production"),
  JWT_EXPIRES_IN: z.string().optional().default("24h"),

  // Admin initialization
  ADMIN_USERNAME: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),

  // User quota configuration
  USER_MAX_CONCURRENT_SESSIONS: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 2))
    .default("2"),

  // Global quota configuration (system-wide limit)
  GLOBAL_MAX_CONCURRENT_SESSIONS: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 20))
    .default("20"),
});

export const env = envSchema.parse(process.env);
