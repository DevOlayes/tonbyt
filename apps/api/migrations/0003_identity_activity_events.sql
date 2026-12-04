-- Server-confirmed TONBYT activity ledger for Identity Discovery.
-- Events are append-only by application convention; corrections use explicit compensating events.
CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'account_created',
    'onboarding_completed',
    'checkin_completed',
    'task_completed',
    'referral_qualified',
    'core_cycle_collected'
  )),
  source_type TEXT NOT NULL,
  source_reference TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_activity_events_user_time ON activity_events(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_type_time ON activity_events(event_type, occurred_at DESC);
