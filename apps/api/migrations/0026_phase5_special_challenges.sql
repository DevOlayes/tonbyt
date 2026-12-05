-- Phase 5: challenge campaigns, verified objective definitions, progress and once-only reward claims.
CREATE TABLE IF NOT EXISTS challenge_campaigns (
 id TEXT PRIMARY KEY NOT NULL,
 challenge_key TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 challenge_type TEXT NOT NULL CHECK(challenge_type IN ('weekly','monthly','seasonal','limited_time','founding_member')),
 starts_at TEXT NOT NULL,
 ends_at TEXT NOT NULL,
 tonbyt_reward INTEGER NOT NULL CHECK(tonbyt_reward>=0),
 byt_points_reward INTEGER NOT NULL CHECK(byt_points_reward>=0),
 featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_by TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(ends_at>starts_at),
 FOREIGN KEY(created_by) REFERENCES admin_users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_challenge_single_featured ON challenge_campaigns(featured) WHERE featured=1 AND enabled=1;
CREATE INDEX IF NOT EXISTS idx_challenge_window ON challenge_campaigns(enabled,starts_at,ends_at);
CREATE TABLE IF NOT EXISTS challenge_objectives (
 id TEXT PRIMARY KEY NOT NULL,
 challenge_id TEXT NOT NULL,
 objective_key TEXT NOT NULL,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 event_type TEXT NOT NULL CHECK(event_type IN ('checkin_completed','task_completed','core_cycle_collected')),
 required_count INTEGER NOT NULL CHECK(required_count>0),
 sort_order INTEGER NOT NULL DEFAULT 0,
 FOREIGN KEY(challenge_id) REFERENCES challenge_campaigns(id) ON DELETE CASCADE,
 UNIQUE(challenge_id,objective_key)
);
CREATE TABLE IF NOT EXISTS challenge_claims (
 id TEXT PRIMARY KEY NOT NULL,
 challenge_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 tonbyt_amount INTEGER NOT NULL CHECK(tonbyt_amount>=0),
 byt_points_amount INTEGER NOT NULL CHECK(byt_points_amount>=0),
 claimed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(challenge_id,user_id),
 FOREIGN KEY(challenge_id) REFERENCES challenge_campaigns(id),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_challenge_claims_leaderboard ON challenge_claims(challenge_id,claimed_at);
