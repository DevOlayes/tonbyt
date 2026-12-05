-- Phase 3: immutable, effective-dated initial reward policy overrides.
CREATE TABLE IF NOT EXISTS reward_policy_versions (
 id TEXT PRIMARY KEY NOT NULL,
 reward_type TEXT NOT NULL CHECK(reward_type IN ('onboarding_completed','identity_discovery_completed')),
 currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount > 0),
 effective_from TEXT NOT NULL,
 effective_until TEXT,
 created_by TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(effective_until IS NULL OR datetime(effective_until) > datetime(effective_from)),
 FOREIGN KEY(created_by) REFERENCES admin_users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reward_policy_version_start
 ON reward_policy_versions(reward_type,currency,effective_from);
CREATE INDEX IF NOT EXISTS idx_reward_policy_active
 ON reward_policy_versions(reward_type,currency,effective_from,effective_until);

-- Policy versions are append-only so historical reward decisions remain auditable.
CREATE TRIGGER IF NOT EXISTS trg_reward_policy_versions_no_update
BEFORE UPDATE ON reward_policy_versions
BEGIN
 SELECT RAISE(ABORT,'reward policy versions are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_reward_policy_versions_no_delete
BEFORE DELETE ON reward_policy_versions
BEGIN
 SELECT RAISE(ABORT,'reward policy versions are immutable');
END;
