import { userRepository } from "../database/repositories/user.repository.js";
import { projectRepository } from "../database/repositories/project.repository.js";
import { createLogger } from "../config.js";
import { env } from "../env.js";

const logger = createLogger("admin-init");

/**
 * Initialize the first admin user from environment variables
 * This is called during application startup
 */
export async function initializeAdmin(): Promise<void> {
  const adminUsername = env.ADMIN_USERNAME;
  const adminPassword = env.ADMIN_PASSWORD;
  const adminEmail = env.ADMIN_EMAIL;

  // Skip if no admin credentials provided
  if (!adminUsername || !adminPassword) {
    logger.debug("No admin credentials provided, skipping admin initialization");
    return;
  }

  try {
    // Check if admin user already exists
    const existingAdmin = await userRepository.findByUsername(adminUsername);

    if (existingAdmin) {
      logger.info({ username: adminUsername }, "Admin user already exists");
      return;
    }

    // Create admin user
    const admin = await userRepository.create({
      username: adminUsername,
      password: adminPassword,
      email: adminEmail,
      role: "admin",
    });

    logger.info({ userId: admin.id, username: admin.username }, "Admin user created successfully");

    // Create default project for admin
    const defaultProject = await projectRepository.createDefaultProject(admin.id);

    logger.info(
      { projectId: defaultProject.id, userId: admin.id },
      "Default project created for admin",
    );
  } catch (error) {
    logger.error({ error }, "Failed to initialize admin user");
    throw error;
  }
}

/**
 * Create an admin user programmatically
 * Used by the CLI tool
 */
export async function createAdminUser(
  username: string,
  password: string,
  email?: string,
): Promise<{ userId: string; username: string }> {
  // Check if user already exists
  const existingUser = await userRepository.findByUsername(username);

  if (existingUser) {
    throw new Error(`User '${username}' already exists`);
  }

  // Create admin user
  const admin = await userRepository.create({
    username,
    password,
    email,
    role: "admin",
  });

  // Create default project for admin
  await projectRepository.createDefaultProject(admin.id);

  return {
    userId: admin.id,
    username: admin.username,
  };
}
