-- Phase 8: system-generated, review-only operational risk signals.
CREATE TABLE IF NOT EXISTS admin_risk_signals (
 id TEXT PRIMARY KEY NOT NULL,
 signal_key TEXT NOT NULL UNIQUE,
 signal_type TEXT NOT NULL CHECK(signal_type IN ('repeated_rejected_tasks','referral_burst')),
 subject_type TEXT NOT NULL CHECK(subject_type IN ('user','referrer')),
 subject_id TEXT NOT NULL,
 severity TEXT NOT NULL CHECK(severity IN ('low','medium','high')),
 details TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_by TEXT,
 reviewed_at TEXT,
 review_notes TEXT,
 FOREIGN KEY(reviewed_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_risk_signals_status ON admin_risk_signals(status,created_at DESC);
