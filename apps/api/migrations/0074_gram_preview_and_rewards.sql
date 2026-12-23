-- Private GRAM reward preview and future internal ledger. No on-chain wallet or payout integration.
CREATE TABLE IF NOT EXISTS gram_preview_access (
 telegram_id TEXT PRIMARY KEY NOT NULL,
 username TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO gram_preview_access(telegram_id,username,enabled) VALUES('840031222','coderushdev',1);

CREATE TABLE IF NOT EXISTS gram_campaign_pools (
 campaign_key TEXT PRIMARY KEY NOT NULL CHECK(campaign_key IN ('referral','milestones','growth_sprint')),
 title TEXT NOT NULL,
 allocated_nano INTEGER NOT NULL CHECK(allocated_nano>=0),
 status TEXT NOT NULL DEFAULT 'preview' CHECK(status IN ('preview','active','paused','exhausted')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO gram_campaign_pools(campaign_key,title,allocated_nano,status) VALUES
 ('referral','Referral rewards',5500000000000,'preview'),
 ('milestones','Referral milestones',2900000000000,'preview'),
 ('growth_sprint','TONBYT Growth Sprint',1600000000000,'preview');

CREATE TABLE IF NOT EXISTS gram_user_balances (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
 balance_nano INTEGER NOT NULL DEFAULT 0 CHECK(balance_nano>=0),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gram_reward_ledger (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL REFERENCES users(id),
 campaign_key TEXT NOT NULL REFERENCES gram_campaign_pools(campaign_key),
 reward_type TEXT NOT NULL CHECK(reward_type IN ('referral','referral_milestone','growth_sprint')),
 amount_nano INTEGER NOT NULL CHECK(amount_nano>0),
 source_reference TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 metadata TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_gram_reward_ledger_user_created ON gram_reward_ledger(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gram_reward_ledger_campaign ON gram_reward_ledger(campaign_key,created_at DESC);
