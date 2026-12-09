-- Audited reward reversals and one-time retry grants for previously credited tasks.
CREATE TABLE IF NOT EXISTS task_reward_reversals (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 submission_id TEXT NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount>0),
 reason TEXT NOT NULL,
 admin_id TEXT NOT NULL,
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(submission_id,currency),
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(task_id) REFERENCES tasks(id),
 FOREIGN KEY(submission_id) REFERENCES task_submissions(id),
 FOREIGN KEY(admin_id) REFERENCES admin_users(id)
);

CREATE TABLE IF NOT EXISTS task_retry_grants (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 revoked_submission_id TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','used')),
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 used_at TEXT,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(task_id) REFERENCES tasks(id),
 FOREIGN KEY(revoked_submission_id) REFERENCES task_submissions(id),
 FOREIGN KEY(created_by) REFERENCES admin_users(id)
);

CREATE INDEX IF NOT EXISTS idx_task_retry_grants_pending
 ON task_retry_grants(user_id,task_id,status,created_at);
