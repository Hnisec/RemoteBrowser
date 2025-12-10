#!/usr/bin/env node
/**
 * CLI tool to create an admin user
 * Usage: npm run create-admin
 *
 * Prompts for username, password, and email (optional)
 */

import { createInterface } from "readline";
import { createAdminUser } from "../services/admin-init.service.js";
import { closePool, testConnection } from "../database/connection.js";
import { validatePasswordStrength } from "../utils/password.js";

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

function questionHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(prompt);

    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;

    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let password = "";

    const onData = (char: string) => {
      switch (char) {
        case "\n":
        case "\r":
        case "\u0004": // Ctrl-D
          stdin.setRawMode?.(wasRaw);
          stdin.removeListener("data", onData);
          stdin.pause();
          process.stdout.write("\n");
          resolve(password);
          break;
        case "\u0003": // Ctrl-C
          process.exit();
          break;
        case "\u007F": // Backspace
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write("\b \b");
          }
          break;
        default:
          password += char;
          process.stdout.write("*");
          break;
      }
    };

    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  console.log("\n=== Steel Browser - Create Admin User ===\n");

  try {
    // Test database connection
    console.log("Testing database connection...");
    await testConnection();
    console.log("Database connection successful.\n");

    // Get username
    const username = await question("Username: ");
    if (!username || username.trim().length < 3) {
      console.error("Error: Username must be at least 3 characters");
      process.exit(1);
    }

    // Get password
    const password = await questionHidden("Password: ");
    if (!password) {
      console.error("Error: Password is required");
      process.exit(1);
    }

    // Validate password strength
    const passwordErrors = validatePasswordStrength(password);
    if (passwordErrors.length > 0) {
      console.error("\nPassword does not meet requirements:");
      passwordErrors.forEach((err) => console.error(`  - ${err}`));
      process.exit(1);
    }

    // Confirm password
    const confirmPassword = await questionHidden("Confirm password: ");
    if (password !== confirmPassword) {
      console.error("Error: Passwords do not match");
      process.exit(1);
    }

    // Get email (optional)
    const email = await question("Email (optional): ");

    console.log("\nCreating admin user...");

    const result = await createAdminUser(username.trim(), password, email.trim() || undefined);

    console.log("\n=== Admin User Created Successfully ===");
    console.log(`  User ID: ${result.userId}`);
    console.log(`  Username: ${result.username}`);
    console.log("\nYou can now log in with these credentials.\n");
  } catch (error) {
    if (error instanceof Error) {
      console.error(`\nError: ${error.message}`);
    } else {
      console.error("\nAn unexpected error occurred");
    }
    process.exit(1);
  } finally {
    rl.close();
    await closePool();
  }
}

main();
