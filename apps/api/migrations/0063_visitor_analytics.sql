-- Country-level visitor analytics. No raw IP addresses or precise GPS coordinates are stored.
CREATE TABLE IF NOT EXISTS user_visit_analytics (
  id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'ZZ' CHECK(length(country_code)=2),
  device_type TEXT NOT NULL CHECK(device_type IN ('mobile','tablet','desktop','unknown')),
  operating_system TEXT NOT NULL,
  browser TEXT NOT NULL,
  language_code TEXT,
  referrer_host TEXT,
  visit_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_visit_analytics_daily_device
  ON user_visit_analytics(user_id,visit_date,country_code,device_type,operating_system,browser);
CREATE INDEX IF NOT EXISTS idx_user_visit_analytics_country_date
  ON user_visit_analytics(country_code,visit_date);
CREATE INDEX IF NOT EXISTS idx_user_visit_analytics_device_date
  ON user_visit_analytics(device_type,visit_date);
CREATE INDEX IF NOT EXISTS idx_user_visit_analytics_created
  ON user_visit_analytics(created_at);
