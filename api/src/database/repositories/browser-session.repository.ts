import { query } from "../connection.js";
import type {
  BrowserSession,
  BrowserSessionCreateInput,
  BrowserSessionUpdateInput,
  BrowserSessionWithDetails,
} from "../models/browser-session.model.js";

export class BrowserSessionRepository {
  async findById(id: string): Promise<BrowserSession | null> {
    const result = await query<BrowserSession>("SELECT * FROM browser_sessions WHERE id = $1", [
      id,
    ]);
    return result.rows[0] || null;
  }

  async findByIdWithDetails(id: string): Promise<BrowserSessionWithDetails | null> {
    const result = await query<BrowserSessionWithDetails>(
      `SELECT bs.*, u.username as user_username, p.name as project_name
       FROM browser_sessions bs
       JOIN users u ON bs.user_id = u.id
       LEFT JOIN projects p ON bs.project_id = p.id
       WHERE bs.id = $1`,
      [id],
    );
    return result.rows[0] || null;
  }

  async findByUser(
    userId: string,
    options?: {
      limit?: number;
      offset?: number;
      status?: string;
      projectId?: string;
    },
  ): Promise<{ sessions: BrowserSessionWithDetails[]; total: number }> {
    const conditions: string[] = ["bs.user_id = $1"];
    const params: unknown[] = [userId];
    let paramIndex = 2;

    if (options?.status) {
      conditions.push(`bs.status = $${paramIndex++}`);
      params.push(options.status);
    }

    if (options?.projectId) {
      conditions.push(`bs.project_id = $${paramIndex++}`);
      params.push(options.projectId);
    }

    const whereClause = conditions.join(" AND ");

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM browser_sessions bs WHERE ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `
      SELECT bs.*, u.username as user_username, p.name as project_name
      FROM browser_sessions bs
      JOIN users u ON bs.user_id = u.id
      LEFT JOIN projects p ON bs.project_id = p.id
      WHERE ${whereClause}
      ORDER BY bs.created_at DESC
    `;
    const queryParams = [...params];

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      queryParams.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      queryParams.push(options.offset);
    }

    const result = await query<BrowserSessionWithDetails>(queryText, queryParams);

    return { sessions: result.rows, total };
  }

  async findByProject(
    projectId: string,
    options?: {
      limit?: number;
      offset?: number;
      status?: string;
    },
  ): Promise<{ sessions: BrowserSessionWithDetails[]; total: number }> {
    const conditions: string[] = ["bs.project_id = $1"];
    const params: unknown[] = [projectId];
    let paramIndex = 2;

    if (options?.status) {
      conditions.push(`bs.status = $${paramIndex++}`);
      params.push(options.status);
    }

    const whereClause = conditions.join(" AND ");

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM browser_sessions bs WHERE ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `
      SELECT bs.*, u.username as user_username, p.name as project_name
      FROM browser_sessions bs
      JOIN users u ON bs.user_id = u.id
      LEFT JOIN projects p ON bs.project_id = p.id
      WHERE ${whereClause}
      ORDER BY bs.created_at DESC
    `;
    const queryParams = [...params];

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      queryParams.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      queryParams.push(options.offset);
    }

    const result = await query<BrowserSessionWithDetails>(queryText, queryParams);

    return { sessions: result.rows, total };
  }

  async findAll(options?: {
    limit?: number;
    offset?: number;
    status?: string;
  }): Promise<{ sessions: BrowserSessionWithDetails[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (options?.status) {
      conditions.push(`bs.status = $${paramIndex++}`);
      params.push(options.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM browser_sessions bs ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `
      SELECT bs.*, u.username as user_username, p.name as project_name
      FROM browser_sessions bs
      JOIN users u ON bs.user_id = u.id
      LEFT JOIN projects p ON bs.project_id = p.id
      ${whereClause}
      ORDER BY bs.created_at DESC
    `;
    const queryParams = [...params];

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      queryParams.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      queryParams.push(options.offset);
    }

    const result = await query<BrowserSessionWithDetails>(queryText, queryParams);

    return { sessions: result.rows, total };
  }

  async create(input: BrowserSessionCreateInput): Promise<BrowserSession> {
    const result = await query<BrowserSession>(
      `INSERT INTO browser_sessions (id, user_id, project_id, name, target_url, config)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        input.id,
        input.user_id,
        input.project_id || null,
        input.name || null,
        input.target_url || null,
        JSON.stringify(input.config || {}),
      ],
    );

    return result.rows[0];
  }

  async update(id: string, input: BrowserSessionUpdateInput): Promise<BrowserSession | null> {
    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (input.status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      params.push(input.status);
    }

    if (input.ended_at !== undefined) {
      updates.push(`ended_at = $${paramIndex++}`);
      params.push(input.ended_at);
    }

    if (input.last_activity_at !== undefined) {
      updates.push(`last_activity_at = $${paramIndex++}`);
      params.push(input.last_activity_at);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const result = await query<BrowserSession>(
      `UPDATE browser_sessions SET ${updates.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      params,
    );

    return result.rows[0] || null;
  }

  async updateActivity(id: string): Promise<void> {
    await query("UPDATE browser_sessions SET last_activity_at = NOW() WHERE id = $1", [id]);
  }

  async countActiveByUser(userId: string): Promise<number> {
    const result = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM browser_sessions WHERE user_id = $1 AND status = 'live'",
      [userId],
    );
    return parseInt(result.rows[0].count, 10);
  }

  async countActive(): Promise<number> {
    const result = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM browser_sessions WHERE status = 'live'",
    );
    return parseInt(result.rows[0].count, 10);
  }
}

export const browserSessionRepository = new BrowserSessionRepository();
