CREATE TABLE IF NOT EXISTS identity_results (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  seniority_category TEXT,
  activity_category TEXT,
  combined_title TEXT,
  seniority_percentile REAL CHECK (seniority_percentile IS NULL OR (seniority_percentile >= 0 AND seniority_percentile <= 100)),
  activity_percentile REAL CHECK (activity_percentile IS NULL OR (activity_percentile >= 0 AND activity_percentile <= 100)),
  seniority_method TEXT,
  activity_method TEXT,
  seniority_confidence TEXT,
  activity_confidence TEXT,
  activity_window_start TEXT,
  activity_window_end TEXT,
  calculated_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_identity_results_user_calculated
  ON identity_results(user_id, calculated_at DESC);

CREATE TABLE IF NOT EXISTS identity_share_consents (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  consented_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_identity_share_consents_user_active
  ON identity_share_consents(user_id, revoked_at, consented_at DESC);

CREATE TABLE IF NOT EXISTS identity_share_links (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  identity_result_id TEXT NOT NULL,
  consent_id TEXT NOT NULL,
  card_type TEXT NOT NULL CHECK (card_type IN ('full', 'simplified')),
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT,
  revoked_at TEXT,
  click_count INTEGER NOT NULL DEFAULT 0 CHECK (click_count >= 0),
  last_clicked_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (identity_result_id) REFERENCES identity_results(id),
  FOREIGN KEY (consent_id) REFERENCES identity_share_consents(id)
);

CREATE INDEX IF NOT EXISTS idx_identity_share_links_user_active
  ON identity_share_links(user_id, revoked_at, created_at DESC);

CREATE TABLE IF NOT EXISTS identity_share_clicks (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  share_link_id TEXT NOT NULL,
  viewer_user_id TEXT,
  clicked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (share_link_id) REFERENCES identity_share_links(id),
  FOREIGN KEY (viewer_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_identity_share_clicks_link_time
  ON identity_share_clicks(share_link_id, clicked_at DESC);
