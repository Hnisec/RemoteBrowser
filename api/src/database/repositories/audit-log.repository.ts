import { query } from "../connection.js";
import type { AuditLog, AuditLogCreateInput, AuditAction } from "../models/audit-log.model.js";

export class AuditLogRepository {
  async create(input: AuditLogCreateInput): Promise<AuditLog> {
    const result = await query<AuditLog>(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        input.user_id || null,
        input.action,
        input.resource_type || null,
        input.resource_id || null,
        input.details ? JSON.stringify(input.details) : null,
        input.ip_address || null,
        input.user_agent || null,
      ],
    );

    return result.rows[0];
  }

  async findAll(options?: {
    userId?: string;
    action?: string;
    resourceType?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (options?.userId) {
      conditions.push(`user_id = $${paramIndex++}`);
      params.push(options.userId);
    }

    if (options?.action) {
      conditions.push(`action = $${paramIndex++}`);
      params.push(options.action);
    }

    if (options?.resourceType) {
      conditions.push(`resource_type = $${paramIndex++}`);
      params.push(options.resourceType);
    }

    if (options?.startDate) {
      conditions.push(`created_at >= $${paramIndex++}`);
      params.push(options.startDate);
    }

    if (options?.endDate) {
      conditions.push(`created_at <= $${paramIndex++}`);
      params.push(options.endDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM audit_logs ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC`;
    const queryParams = [...params];

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      queryParams.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      queryParams.push(options.offset);
    }

    const result = await query<AuditLog>(queryText, queryParams);

    return { logs: result.rows, total };
  }

  async log(
    action: AuditAction,
    options?: {
      userId?: string;
      resourceType?: string;
      resourceId?: string;
      details?: Record<string, unknown>;
      ipAddress?: string;
      userAgent?: string;
    },
  ): Promise<void> {
    await this.create({
      user_id: options?.userId,
      action,
      resource_type: options?.resourceType,
      resource_id: options?.resourceId,
      details: options?.details,
      ip_address: options?.ipAddress,
      user_agent: options?.userAgent,
    });
  }
}

export const auditLogRepository = new AuditLogRepository();
