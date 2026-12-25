-- First-touch and campaign attribution for measurable TONBYT acquisition.
CREATE TABLE IF NOT EXISTS user_acquisition_attributions (
  user_id TEXT PRIMARY KEY NOT NULL,
  first_source TEXT NOT NULL DEFAULT 'legacy_unattributed',
  first_medium TEXT,
  first_campaign TEXT,
  first_content TEXT,
  first_touch_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_source TEXT,
  last_medium TEXT,
  last_campaign TEXT,
  last_content TEXT,
  last_touch_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_acquisition_first_source
  ON user_acquisition_attributions(first_source, first_campaign, first_touch_at);
CREATE INDEX IF NOT EXISTS idx_user_acquisition_last_touch
  ON user_acquisition_attributions(last_source, last_campaign, last_touch_at);

CREATE TABLE IF NOT EXISTS acquisition_events (
  id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK(event_type IN ('campaign_open','account_registered')),
  source TEXT NOT NULL,
  medium TEXT,
  campaign TEXT,
  content TEXT,
  event_key TEXT NOT NULL UNIQUE,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_acquisition_events_campaign
  ON acquisition_events(campaign, event_type, occurred_at);
CREATE INDEX IF NOT EXISTS idx_acquisition_events_user
  ON acquisition_events(user_id, occurred_at);

-- Existing accounts are deliberately labelled as historical/unattributed.
-- Their original acquisition source cannot be reconstructed reliably.
INSERT OR IGNORE INTO user_acquisition_attributions(user_id, first_source, first_touch_at)
SELECT id, 'legacy_unattributed', created_at FROM users;
