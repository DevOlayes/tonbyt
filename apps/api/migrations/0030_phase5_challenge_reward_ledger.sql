-- Phase 5: allow dedicated special-challenge credits in the central reward ledger.
CREATE TABLE reward_ledger_new (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount>0),
 reward_type TEXT NOT NULL CHECK(reward_type IN ('onboarding_completed','identity_discovery_completed','core_cycle_collected','daily_checkin','checkin_milestone','special_challenge')),
 source_reference TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 metadata TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
INSERT INTO reward_ledger_new(id,user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata,created_at)
 SELECT id,user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata,created_at FROM reward_ledger;
DROP TABLE reward_ledger;
ALTER TABLE reward_ledger_new RENAME TO reward_ledger;
CREATE INDEX IF NOT EXISTS idx_reward_ledger_user_created ON reward_ledger(user_id,created_at DESC);
