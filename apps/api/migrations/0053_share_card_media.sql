CREATE TABLE IF NOT EXISTS share_card_media (
  token_hash TEXT PRIMARY KEY,
  media_blob BLOB NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'image/jpeg',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_share_card_media_expiry ON share_card_media(expires_at);
