import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { query, getPool, closePool } from "./connection.js";
import { createLogger } from "../config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const logger = createLogger("migrate");

interface MigrationRecord {
  version: string;
  description: string;
  applied_at: Date;
}

async function getAppliedMigrations(): Promise<Set<string>> {
  try {
    const result = await query<MigrationRecord>(
      "SELECT version FROM schema_migrations ORDER BY version",
    );
    return new Set(result.rows.map((row) => row.version));
  } catch {
    // Table doesn't exist yet, return empty set
    return new Set();
  }
}

async function getMigrationFiles(): Promise<string[]> {
  const migrationsDir = join(__dirname, "migrations");
  try {
    const files = readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    return files;
  } catch {
    logger.warn("Migrations directory not found");
    return [];
  }
}

export async function runMigrations(): Promise<void> {
  logger.info("Starting database migrations...");

  const appliedMigrations = await getAppliedMigrations();
  const migrationFiles = await getMigrationFiles();

  if (migrationFiles.length === 0) {
    logger.info("No migration files found");
    return;
  }

  let migrationsApplied = 0;

  for (const file of migrationFiles) {
    const version = file.split("_")[0];

    if (appliedMigrations.has(version)) {
      logger.debug({ version, file }, "Migration already applied, skipping");
      continue;
    }

    logger.info({ version, file }, "Applying migration...");

    const migrationsDir = join(__dirname, "migrations");
    const sql = readFileSync(join(migrationsDir, file), "utf-8");

    try {
      await query(sql);
      migrationsApplied++;
      logger.info({ version, file }, "Migration applied successfully");
    } catch (error) {
      logger.error({ version, file, error }, "Migration failed");
      throw error;
    }
  }

  if (migrationsApplied > 0) {
    logger.info({ count: migrationsApplied }, "Migrations completed");
  } else {
    logger.info("All migrations already applied");
  }
}

export async function rollbackMigration(version: string): Promise<void> {
  logger.info({ version }, "Rolling back migration...");

  // For now, we don't support automatic rollback
  // This would require storing rollback SQL in the migration files
  logger.warn("Automatic rollback not supported. Please rollback manually.");
}

// Run migrations when executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => {
      logger.info("Migration script completed");
      return closePool();
    })
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      logger.error({ error }, "Migration script failed");
      process.exit(1);
    });
}
