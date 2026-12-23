-- Track the four verified whitelist requirements and Growth Sprint qualification per referral.
CREATE TABLE IF NOT EXISTS gram_referral_qualifications (
  referral_id TEXT PRIMARY KEY NOT NULL REFERENCES referral_attributions(id),
  referrer_user_id TEXT NOT NULL REFERENCES users(id),
  referred_user_id TEXT NOT NULL REFERENCES users(id),
  identity_discovered INTEGER NOT NULL DEFAULT 0 CHECK(identity_discovered IN (0,1)),
  official_channel_joined INTEGER NOT NULL DEFAULT 0 CHECK(official_channel_joined IN (0,1)),
  ton_wallet_connected INTEGER NOT NULL DEFAULT 0 CHECK(ton_wallet_connected IN (0,1)),
  three_qualified_friends INTEGER NOT NULL DEFAULT 0 CHECK(three_qualified_friends IN (0,1)),
  requirements_met INTEGER NOT NULL DEFAULT 0 CHECK(requirements_met BETWEEN 0 AND 4),
  full_qualified_at TEXT,
  growth_checkins INTEGER NOT NULL DEFAULT 0 CHECK(growth_checkins BETWEEN 0 AND 3),
  growth_sprint_qualified_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(referred_user_id)
);
CREATE INDEX IF NOT EXISTS idx_gram_referral_qualifications_referrer
  ON gram_referral_qualifications(referrer_user_id,full_qualified_at);
