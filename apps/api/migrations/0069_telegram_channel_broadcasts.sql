CREATE TABLE IF NOT EXISTS admin_channel_broadcasts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('animation','photo')),
  media_url TEXT NOT NULL,
  target_chat TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sending','sent','failed')),
  created_by TEXT NOT NULL REFERENCES admin_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TEXT,
  telegram_message_id INTEGER,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_channel_broadcasts_created ON admin_channel_broadcasts(created_at DESC);
