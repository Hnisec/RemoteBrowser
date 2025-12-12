import { query, transaction, getClient } from "../connection.js";
import type {
  Project,
  ProjectCreateInput,
  ProjectUpdateInput,
  ProjectWithOwner,
} from "../models/project.model.js";
import { Errors } from "../../utils/errors.js";

const DEFAULT_PROJECT_NAME = "默认项目";

export class ProjectRepository {
  async findById(id: string): Promise<Project | null> {
    const result = await query<Project>("SELECT * FROM projects WHERE id = $1", [id]);
    return result.rows[0] || null;
  }

  async findByIdWithOwner(id: string): Promise<ProjectWithOwner | null> {
    const result = await query<ProjectWithOwner>(
      `SELECT p.*, u.username as owner_username
       FROM projects p
       JOIN users u ON p.owner_id = u.id
       WHERE p.id = $1`,
      [id],
    );
    return result.rows[0] || null;
  }

  async findByOwner(
    ownerId: string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ projects: Project[]; total: number }> {
    // Get total count
    const countResult = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM projects WHERE owner_id = $1",
      [ownerId],
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText =
      "SELECT * FROM projects WHERE owner_id = $1 ORDER BY is_default DESC, created_at DESC";
    const params: unknown[] = [ownerId];
    let paramIndex = 2;

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      params.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      params.push(options.offset);
    }

    const result = await query<Project>(queryText, params);

    return { projects: result.rows, total };
  }

  async findDefaultByOwner(ownerId: string): Promise<Project | null> {
    const result = await query<Project>(
      "SELECT * FROM projects WHERE owner_id = $1 AND is_default = TRUE",
      [ownerId],
    );
    return result.rows[0] || null;
  }

  async findByNameAndOwner(name: string, ownerId: string): Promise<Project | null> {
    const result = await query<Project>(
      "SELECT * FROM projects WHERE name = $1 AND owner_id = $2",
      [name, ownerId],
    );
    return result.rows[0] || null;
  }

  async findAll(options?: {
    limit?: number;
    offset?: number;
    search?: string;
  }): Promise<{ projects: ProjectWithOwner[]; total: number }> {
    // Build WHERE clause for search
    let whereClause = "";
    const searchParams: unknown[] = [];
    if (options?.search) {
      whereClause = `WHERE p.name ILIKE $1 OR p.description ILIKE $1 OR u.username ILIKE $1`;
      searchParams.push(`%${options.search}%`);
    }

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as count FROM projects p
      JOIN users u ON p.owner_id = u.id
      ${whereClause}
    `;
    const countResult = await query<{ count: string }>(countQuery, searchParams);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    let queryText = `
      SELECT p.*, u.username as owner_username
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      ${whereClause}
      ORDER BY p.created_at DESC
    `;
    const params = [...searchParams];
    let paramIndex = searchParams.length + 1;

    if (options?.limit) {
      queryText += ` LIMIT $${paramIndex++}`;
      params.push(options.limit);
    }

    if (options?.offset) {
      queryText += ` OFFSET $${paramIndex++}`;
      params.push(options.offset);
    }

    const result = await query<ProjectWithOwner>(queryText, params);

    return { projects: result.rows, total };
  }

  async create(input: ProjectCreateInput): Promise<Project> {
    // Check for existing project name for this owner
    const existing = await this.findByNameAndOwner(input.name, input.owner_id);
    if (existing) {
      throw Errors.projectNameExists(input.name);
    }

    const result = await query<Project>(
      `INSERT INTO projects (name, description, owner_id, is_default)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.name, input.description || null, input.owner_id, input.is_default || false],
    );

    return result.rows[0];
  }

  async createDefaultProject(ownerId: string): Promise<Project> {
    return this.create({
      name: DEFAULT_PROJECT_NAME,
      description: "系统自动创建的默认项目",
      owner_id: ownerId,
      is_default: true,
    });
  }

  async update(id: string, input: ProjectUpdateInput): Promise<Project | null> {
    const project = await this.findById(id);
    if (!project) {
      return null;
    }

    // Prevent updating default project
    if (project.is_default) {
      throw Errors.defaultProjectUneditable();
    }

    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (input.name && input.name !== project.name) {
      const existing = await this.findByNameAndOwner(input.name, project.owner_id);
      if (existing) {
        throw Errors.projectNameExists(input.name);
      }
      updates.push(`name = $${paramIndex++}`);
      params.push(input.name);
    }

    if (input.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(input.description || null);
    }

    if (updates.length === 0) {
      return project;
    }

    params.push(id);
    const result = await query<Project>(
      `UPDATE projects SET ${updates.join(", ")} WHERE id = $${paramIndex} RETURNING *`,
      params,
    );

    return result.rows[0];
  }

  async delete(id: string): Promise<boolean> {
    const project = await this.findById(id);
    if (!project) {
      return false;
    }

    // Prevent deleting default project
    if (project.is_default) {
      throw Errors.defaultProjectUndeletable();
    }

    const result = await query("DELETE FROM projects WHERE id = $1", [id]);

    return (result.rowCount ?? 0) > 0;
  }

  async countByOwner(ownerId: string): Promise<number> {
    const result = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM projects WHERE owner_id = $1",
      [ownerId],
    );
    return parseInt(result.rows[0].count, 10);
  }

  async count(): Promise<number> {
    const result = await query<{ count: string }>("SELECT COUNT(*) as count FROM projects");
    return parseInt(result.rows[0].count, 10);
  }
}

export const projectRepository = new ProjectRepository();
