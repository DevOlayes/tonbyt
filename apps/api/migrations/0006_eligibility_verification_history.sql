CREATE TABLE IF NOT EXISTS eligibility_verifications (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  telegram_user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('estimated','unavailable','verified','ineligible')),
  method TEXT NOT NULL,
  registration_month TEXT,
  estimated_registration_date TEXT,
  estimated_age_days INTEGER,
  estimated_age_months INTEGER,
  eligible INTEGER CHECK (eligible IS NULL OR eligible IN (0,1)),
  confidence TEXT,
  uncertainty TEXT,
  checked_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_eligibility_verifications_user_checked
  ON eligibility_verifications(user_id, checked_at DESC);
