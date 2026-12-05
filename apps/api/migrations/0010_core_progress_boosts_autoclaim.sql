CREATE TABLE IF NOT EXISTS core_user_progress (
 user_id TEXT PRIMARY KEY NOT NULL,
 checkin_count INTEGER NOT NULL DEFAULT 0 CHECK(checkin_count>=0),
 qualifying_task_count INTEGER NOT NULL DEFAULT 0 CHECK(qualifying_task_count>=0),
 verified_direct_referral_count INTEGER NOT NULL DEFAULT 0 CHECK(verified_direct_referral_count>=0),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS core_boosts (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 boost_type TEXT NOT NULL CHECK(boost_type IN ('standard','strong','special_event')),
 percentage INTEGER NOT NULL CHECK(percentage IN (10,20,30)),
 starts_at TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired','revoked')),
 source_reference TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_core_boosts_user_expiry ON core_boosts(user_id,status,expires_at);
CREATE TABLE IF NOT EXISTS core_auto_claims (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 duration_days INTEGER NOT NULL CHECK(duration_days BETWEEN 1 AND 4),
 starts_at TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired','cancelled')),
 byt_points_cost INTEGER NOT NULL CHECK(byt_points_cost>0),
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_core_auto_claims_user_expiry ON core_auto_claims(user_id,status,expires_at);
CREATE TABLE IF NOT EXISTS core_settings (
 setting_key TEXT PRIMARY KEY NOT NULL,
 setting_value TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO core_settings(setting_key,setting_value) VALUES
 ('auto_claim_price_1_day',''),
 ('auto_claim_price_2_days',''),
 ('auto_claim_price_3_days',''),
 ('auto_claim_price_4_days',''),
 ('core_boost_standard_duration_hours',''),
 ('core_boost_strong_duration_hours',''),
 ('core_boost_special_event_duration_hours','');
