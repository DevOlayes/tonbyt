-- Align the D1 event-type constraint with the server-side activity event union.
-- Preserve every existing event and restore both lookup indexes after the rebuild.
CREATE TABLE activity_events_new (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'account_created',
    'onboarding_completed',
    'checkin_completed',
    'task_completed',
    'referral_qualified',
    'core_cycle_activated',
    'core_cycle_collected'
  )),
  source_type TEXT NOT NULL,
  source_reference TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
INSERT INTO activity_events_new(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at,created_at)
SELECT id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at,created_at
FROM activity_events;
DROP TABLE activity_events;
ALTER TABLE activity_events_new RENAME TO activity_events;
CREATE INDEX IF NOT EXISTS idx_activity_events_user_time ON activity_events(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_type_time ON activity_events(event_type, occurred_at DESC);
