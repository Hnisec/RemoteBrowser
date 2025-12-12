import { z } from "zod";

// System stats response schema
export const systemStatsSchema = z.object({
  users: z.object({
    total: z.number(),
    admins: z.number(),
    regularUsers: z.number(),
    active: z.number(),
    inactive: z.number(),
  }),
  projects: z.object({
    total: z.number(),
  }),
  sessions: z.object({
    active: z.number(),
    total: z.number(),
  }),
  system: z.object({
    uptime: z.number(),
    memoryUsage: z.object({
      used: z.number(),
      total: z.number(),
      percentage: z.number(),
    }),
    nodeVersion: z.string(),
  }),
  quotas: z.object({
    maxGlobalSessions: z.number(),
    maxUserSessions: z.number(),
  }),
});

export type SystemStats = z.infer<typeof systemStatsSchema>;

// Schema for OpenAPI docs
export const systemSchemas = {
  SystemStats: systemStatsSchema,
};

export default systemSchemas;
