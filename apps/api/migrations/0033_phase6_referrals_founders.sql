-- Phase 6: direct referrals, qualification stages, commission ledger and Founders campaign.
-- Values in this migration are blueprint final credited amounts; do not apply the global 5% reduction again.

-- Extend the central reward ledger so all referral and Founders credits reconcile with balances.
CREATE TABLE reward_ledger_phase6 (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount>0),
 reward_type TEXT NOT NULL CHECK(reward_type IN (
  'onboarding_completed','identity_discovery_completed','core_cycle_collected',
  'daily_checkin','checkin_milestone','special_challenge',
  'referral_stage','referral_milestone','referral_commission','founders_tier'
 )),
 source_reference TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 metadata TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
INSERT INTO reward_ledger_phase6(id,user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata,created_at)
 SELECT id,user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata,created_at FROM reward_ledger;
DROP TABLE reward_ledger;
ALTER TABLE reward_ledger_phase6 RENAME TO reward_ledger;
CREATE INDEX IF NOT EXISTS idx_reward_ledger_user_created ON reward_ledger(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS referral_attributions (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 referrer_user_id TEXT NOT NULL,
 referred_telegram_id TEXT NOT NULL UNIQUE,
 referred_user_id TEXT UNIQUE,
 share_link_id TEXT,
 attribution_status TEXT NOT NULL DEFAULT 'pending' CHECK(attribution_status IN ('pending','attributed','rejected')),
 qualified_at TEXT,
 first_core_activated_at TEXT,
 active_at TEXT,
 rejection_reason TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(referrer_user_id) REFERENCES users(id),
 FOREIGN KEY(referred_user_id) REFERENCES users(id),
 FOREIGN KEY(share_link_id) REFERENCES referral_share_links(id)
);
CREATE INDEX IF NOT EXISTS idx_referral_attributions_referrer ON referral_attributions(referrer_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_attributions_status ON referral_attributions(attribution_status,qualified_at);

CREATE TABLE IF NOT EXISTS referral_stage_events (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 referral_id TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('qualified','first_activation','active_referral')),
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(referral_id,stage),
 FOREIGN KEY(referral_id) REFERENCES referral_attributions(id)
);
CREATE INDEX IF NOT EXISTS idx_referral_stage_events_created ON referral_stage_events(created_at DESC);

CREATE TABLE IF NOT EXISTS referral_milestone_claims (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 qualified_referral_count INTEGER NOT NULL CHECK(qualified_referral_count IN (3,10,25,50,100,250,500,1000)),
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,qualified_referral_count),
 FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS founders_campaign_settings (
 id TEXT PRIMARY KEY NOT NULL CHECK(id='default'),
 campaign_name TEXT NOT NULL DEFAULT 'TONBYT Founding Whitelist',
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 starts_at TEXT,
 ends_at TEXT,
 updated_by TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(updated_by) REFERENCES admin_users(id)
);
INSERT OR IGNORE INTO founders_campaign_settings(id,campaign_name,enabled,starts_at,ends_at)
 VALUES('default','TONBYT Founding Whitelist',0,NULL,NULL);

CREATE TABLE IF NOT EXISTS founders_tiers (
 tier_key TEXT PRIMARY KEY NOT NULL CHECK(tier_key IN ('early_supporter','growth_supporter','founding_ambassador')),
 display_name TEXT NOT NULL,
 qualified_referrals_required INTEGER NOT NULL CHECK(qualified_referrals_required>0),
 tonbyt_reward INTEGER NOT NULL CHECK(tonbyt_reward>0),
 byt_points_reward INTEGER NOT NULL CHECK(byt_points_reward>=0),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO founders_tiers(tier_key,display_name,qualified_referrals_required,tonbyt_reward,byt_points_reward) VALUES
 ('early_supporter','Early Supporter',3,475,95),
 ('growth_supporter','Growth Supporter',20,1900,380),
 ('founding_ambassador','Founding Ambassador',1000,4750,950);

CREATE TABLE IF NOT EXISTS founders_qualification_reviews (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 tier_key TEXT NOT NULL CHECK(tier_key IN ('early_supporter','growth_supporter','founding_ambassador')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 review_reason TEXT,
 reviewed_by TEXT,
 reviewed_at TEXT,
 reward_idempotency_key TEXT UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(reviewed_by) REFERENCES admin_users(id),
 FOREIGN KEY(tier_key) REFERENCES founders_tiers(tier_key),
 UNIQUE(user_id,tier_key)
);
CREATE INDEX IF NOT EXISTS idx_founders_reviews_status ON founders_qualification_reviews(status,created_at DESC);
