-- Phase 3: auditable monthly reward budget limits (monitoring only; no unapproved payout blocking).
CREATE TABLE IF NOT EXISTS reward_budget_limits (
 currency TEXT PRIMARY KEY NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 monthly_limit INTEGER CHECK(monthly_limit IS NULL OR monthly_limit > 0),
 updated_by TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(updated_by) REFERENCES admin_users(id)
);
INSERT OR IGNORE INTO reward_budget_limits(currency,monthly_limit) VALUES ('TONBYT',NULL),('BYT_POINTS',NULL);
