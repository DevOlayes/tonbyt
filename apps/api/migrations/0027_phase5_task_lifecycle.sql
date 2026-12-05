-- Phase 5: operational task lifecycle controls and scheduling.
ALTER TABLE tasks ADD COLUMN starts_at TEXT;
ALTER TABLE tasks ADD COLUMN ends_at TEXT;
ALTER TABLE tasks ADD COLUMN participant_limit INTEGER;
ALTER TABLE tasks ADD COLUMN archived_at TEXT;
CREATE INDEX IF NOT EXISTS idx_tasks_lifecycle ON tasks(enabled,starts_at,ends_at,archived_at);
