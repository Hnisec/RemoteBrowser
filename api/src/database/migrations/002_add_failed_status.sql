-- Migration: 002_add_failed_status
-- Description: Add 'failed' status to browser_sessions status check constraint
-- Created: 2025-12-12

-- Drop the existing check constraint and add a new one with 'failed' status
ALTER TABLE browser_sessions
DROP CONSTRAINT IF EXISTS browser_sessions_status_check;

ALTER TABLE browser_sessions
ADD CONSTRAINT browser_sessions_status_check
CHECK (status IN ('live', 'released', 'timeout', 'error', 'failed'));

-- Insert migration record
INSERT INTO schema_migrations (version, description)
VALUES ('002', 'Add failed status to browser_sessions')
ON CONFLICT (version) DO NOTHING;
