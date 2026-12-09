-- Record completed share actions separately from link creation.
CREATE TABLE IF NOT EXISTS task_share_events (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 task_key TEXT NOT NULL CHECK(task_key IN ('first_identity_share','first_referral_share')),
 share_link_id TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('telegram_story','telegram_chat','external')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,task_key),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_task_share_events_created ON task_share_events(created_at DESC);
