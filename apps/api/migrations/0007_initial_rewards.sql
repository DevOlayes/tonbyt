CREATE TABLE IF NOT EXISTS wallet_balances (
 user_id TEXT NOT NULL, currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,currency), FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS reward_ledger (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL, currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount>0),
 reward_type TEXT NOT NULL CHECK(reward_type IN ('onboarding_completed','identity_discovery_completed')),
 source_reference TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE, metadata TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_reward_ledger_user_created ON reward_ledger(user_id,created_at DESC);
