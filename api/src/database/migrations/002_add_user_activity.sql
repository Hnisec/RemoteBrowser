-- Migration: 002_add_user_activity
-- Description: Add last_activity_at field to users table for online status tracking
-- Created: 2025-12-12

-- Add last_activity_at column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMP WITH TIME ZONE;

-- Create index for efficient online status queries
CREATE INDEX IF NOT EXISTS idx_users_last_activity_at ON users(last_activity_at);

-- Insert migration record
INSERT INTO schema_migrations (version, description)
VALUES ('002', 'Add last_activity_at to users table for online status tracking')
ON CONFLICT (version) DO NOTHING;
