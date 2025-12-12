import { query, transaction } from "../connection.js";
import { hashPassword } from "../../utils/password.js";
import type {
  User,
  UserCreateInput,
  UserUpdateInput,
  UserPublic,
  toUserPublic,
} from "../models/user.model.js";
import { ONLINE_THRESHOLD_MS } from "../models/user.model.js";
import { Errors } from "../../utils/errors.js";

export class UserRepository {
  async findById(id: string): Promise<User | null> {
    const result = await query<User>("SELECT * FROM users WHERE id = $1", [id]);
    return result.rows[0] || null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const result = await query<User>("SELECT * FROM users WHERE username = $1", [username]);
    return result.rows[0] || null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const result = await query<User>("SELECT * FROM users WHERE email = $1", [email]);
    return result.rows[0] || null;
  }

  async findAll(options?: {
    limit?: number;
    offset?: number;
    role?: "user" | "admin";
    isActive?: boolean;
    isOnline?: boolean;
  }): Promise<{ users: User[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (options?.role) {
      conditions.push(`role = $${paramIndex++}`);
      params.push(options.role);
    }

    if (options?.isActive !== undefined) {
      conditions.push(`is_active = $${paramIndex++}`);
      params.push(options.isActive);
    }

    // Filter by online status based on last_activity_at
    if (options?.isOnline !== undefined) {
      const onlineThresholdTime = new Date(Date.now() - ONLINE_THRESHOLD_MS);
      if (options.isOnline) {
        conditions.push(`last_activity_at > $${paramIndex++}`);
      } else {
        conditions.push(`(last_activity_at IS NULL OR last_activity_at <= $${paramIndex++})`);
      }
      params.push(onlineThresholdTime);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Get total count
    const countResult = await query<{ count: string }>(
      `SELECT COUNT(*) as count FROM users ${whereClause}`,
      params,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `SELECT * FROM users ${whereClause} ORDER BY created_at DESC`;
    const queryParams = [...params];

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      queryParams.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      queryParams.push(options.offset);
    }

    const result = await query<User>(queryText, queryParams);

    return { users: result.rows, total };
  }

  async create(input: UserCreateInput): Promise<User> {
    // Check for existing username
    const existingUsername = await this.findByUsername(input.username);
    if (existingUsername) {
      throw Errors.usernameExists(input.username);
    }

    // Check for existing email
    if (input.email) {
      const existingEmail = await this.findByEmail(input.email);
      if (existingEmail) {
        throw Errors.emailExists(input.email);
      }
    }

    const passwordHash = await hashPassword(input.password);

    const result = await query<User>(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.username, input.email || null, passwordHash, input.role || "user"],
    );

    return result.rows[0];
  }

  async update(id: string, input: UserUpdateInput): Promise<User | null> {
    const user = await this.findById(id);
    if (!user) {
      return null;
    }

    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (input.username && input.username !== user.username) {
      const existing = await this.findByUsername(input.username);
      if (existing) {
        throw Errors.usernameExists(input.username);
      }
      updates.push(`username = $${paramIndex++}`);
      params.push(input.username);
    }

    if (input.email !== undefined && input.email !== user.email) {
      if (input.email) {
        const existing = await this.findByEmail(input.email);
        if (existing) {
          throw Errors.emailExists(input.email);
        }
      }
      updates.push(`email = $${paramIndex++}`);
      params.push(input.email || null);
    }

    if (input.password) {
      const passwordHash = await hashPassword(input.password);
      updates.push(`password_hash = $${paramIndex++}`);
      params.push(passwordHash);
    }

    if (input.role !== undefined) {
      updates.push(`role = $${paramIndex++}`);
      params.push(input.role);
    }

    if (input.is_active !== undefined) {
      updates.push(`is_active = $${paramIndex++}`);
      params.push(input.is_active);
    }

    if (updates.length === 0) {
      return user;
    }

    params.push(id);
    const result = await query<User>(
      `UPDATE users SET ${updates.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      params,
    );

    return result.rows[0];
  }

  async updateLastLogin(id: string): Promise<void> {
    await query("UPDATE users SET last_login_at = NOW(), last_activity_at = NOW() WHERE id = $1", [
      id,
    ]);
  }

  async updateLastActivity(id: string): Promise<void> {
    await query("UPDATE users SET last_activity_at = NOW() WHERE id = $1", [id]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await query("DELETE FROM users WHERE id = $1", [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async count(): Promise<number> {
    const result = await query<{ count: string }>("SELECT COUNT(*) as count FROM users");
    return parseInt(result.rows[0].count, 10);
  }

  async countByRole(role: "user" | "admin"): Promise<number> {
    const result = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM users WHERE role = $1",
      [role],
    );
    return parseInt(result.rows[0].count, 10);
  }
}

export const userRepository = new UserRepository();
