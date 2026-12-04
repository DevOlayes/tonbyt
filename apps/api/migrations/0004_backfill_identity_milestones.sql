-- Preserve lifecycle milestones for accounts that existed before the activity ledger.
-- These are sourced from existing server-maintained user timestamps, not inferred engagement.
INSERT OR IGNORE INTO activity_events
  (id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at)
SELECT lower(hex(randomblob(16))), id, 'account_created', 'migration_backfill', id,
       'account_created:' || id, created_at
FROM users;

INSERT OR IGNORE INTO activity_events
  (id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at)
SELECT lower(hex(randomblob(16))), id, 'onboarding_completed', 'migration_backfill', id,
       'onboarding_completed:' || id, onboarding_completed_at
FROM users
WHERE onboarding_completed_at IS NOT NULL;
