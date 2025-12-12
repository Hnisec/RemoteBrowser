import { z } from "zod";

// Browser session resource info schema
export const browserSessionResourceSchema = z.object({
  sessionId: z.string(),
  sessionName: z.string().nullable(),
  userId: z.string().nullable(),
  userName: z.string().nullable(),
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  pid: z.number().nullable(),
  cpu: z.number(), // CPU percentage
  memory: z.number(), // Memory in bytes
  memoryFormatted: z.string(), // Human readable memory
  processCount: z.number(), // Number of Chrome processes
  createdAt: z.string(),
  duration: z.number(), // Duration in ms
});

export type BrowserSessionResource = z.infer<typeof browserSessionResourceSchema>;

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
  browserSessions: z.array(browserSessionResourceSchema).optional(),
  browserResourceSummary: z
    .object({
      totalCpu: z.number(),
      totalMemory: z.number(),
      totalMemoryFormatted: z.string(),
      totalProcesses: z.number(),
    })
    .optional(),
});

export type SystemStats = z.infer<typeof systemStatsSchema>;

// Schema for OpenAPI docs
export const systemSchemas = {
  SystemStats: systemStatsSchema,
};

export default systemSchemas;
