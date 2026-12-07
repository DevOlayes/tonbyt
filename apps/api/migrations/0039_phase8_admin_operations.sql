-- Phase 8: auditable platform controls and operational support records.
CREATE TABLE IF NOT EXISTS admin_platform_controls (
 control_key TEXT PRIMARY KEY NOT NULL,
 enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
 description TEXT NOT NULL,
 updated_by TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(updated_by) REFERENCES admin_users(id)
);
INSERT OR IGNORE INTO admin_platform_controls(control_key,enabled,description) VALUES
 ('platform_paused',0,'Emergency pause for member reward-bearing actions'),
 ('core_enabled',1,'TONBYT Core activation and collection'),
 ('checkins_enabled',1,'Daily check-in claims'),
 ('tasks_enabled',1,'Task starts, submissions and automatic task rewards'),
 ('referrals_enabled',1,'Referral sharing and referral qualification rewards'),
 ('mystery_vaults_enabled',1,'Mystery Vault opening; legal review gate remains independently enforced'),
 ('notifications_enabled',1,'Operational notification dispatch permission');

CREATE TABLE IF NOT EXISTS admin_config_history (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 admin_id TEXT NOT NULL,
 config_key TEXT NOT NULL,
 previous_value TEXT,
 new_value TEXT NOT NULL,
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(admin_id) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_config_history_created ON admin_config_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created ON admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_action ON admin_audit_log(action,created_at DESC);

CREATE TABLE IF NOT EXISTS admin_risk_reviews (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 subject_type TEXT NOT NULL CHECK(subject_type IN ('user','referral','task_submission','reward')),
 subject_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','cleared','actioned')),
 reason TEXT NOT NULL,
 resolution TEXT,
 created_by TEXT NOT NULL,
 resolved_by TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 resolved_at TEXT,
 FOREIGN KEY(created_by) REFERENCES admin_users(id),
 FOREIGN KEY(resolved_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_risk_reviews_status ON admin_risk_reviews(status,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_risk_reviews_open_subject ON admin_risk_reviews(subject_type,subject_id) WHERE status='open';

CREATE TABLE IF NOT EXISTS admin_support_cases (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('account','reward','task','referral','vault','other')),
 subject TEXT NOT NULL,
 description TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),
 assigned_to TEXT,
 resolution TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 resolved_at TEXT,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(assigned_to) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_support_cases_status ON admin_support_cases(status,created_at DESC);

ALTER TABLE admin_audit_log ADD COLUMN resource_id TEXT;
