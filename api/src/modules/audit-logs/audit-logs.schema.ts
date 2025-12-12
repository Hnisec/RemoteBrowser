import { z } from "zod";

// Audit log query schema
export const auditLogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  userId: z.string().uuid().optional(),
  action: z.string().optional(),
  resourceType: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

// Audit log response schema
export const auditLogSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  action: z.string(),
  resource_type: z.string().nullable(),
  resource_id: z.string().nullable(),
  details: z.record(z.unknown()).nullable(),
  ip_address: z.string().nullable(),
  user_agent: z.string().nullable(),
  created_at: z.string(),
});

export const auditLogListResponseSchema = z.object({
  logs: z.array(auditLogSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

export type AuditLogResponse = z.infer<typeof auditLogSchema>;
export type AuditLogListResponse = z.infer<typeof auditLogListResponseSchema>;

// Schema for OpenAPI docs
const AuditLog = auditLogSchema;
const AuditLogQuery = auditLogQuerySchema;
const AuditLogListResponse = auditLogListResponseSchema;

export const auditLogsSchemas = {
  AuditLog,
  AuditLogQuery,
  AuditLogListResponse,
};

export default auditLogsSchemas;
