-- Seed the first live weekly challenge using the Phase 5 blueprint rules.
-- Weekly challenges run for seven days, use 2–3 objectives and award the
-- configured weekly completion bonus only after server-verified completion.
-- Preserve the one-featured-challenge invariant by replacing any older feature.
UPDATE challenge_campaigns SET featured=0,updated_at=CURRENT_TIMESTAMP WHERE featured=1;

INSERT OR IGNORE INTO challenge_campaigns (
  id, challenge_key, title, description, challenge_type,
  starts_at, ends_at, tonbyt_reward, byt_points_reward,
  featured, enabled, created_by
) VALUES (
  'tonbyt-weekly-momentum-2026-12-09',
  'weekly-tonbyt-momentum-2026-12-09',
  'TONBYT Weekly Momentum',
  'Build your TONBYT rhythm this week. Complete the three verified objectives before the challenge closes to unlock the weekly bonus.',
  'weekly',
  strftime('%Y-%m-%dT%H:%M:%fZ','now'),
  strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days'),
  475,
  95,
  1,
  1,
  NULL
);

INSERT OR IGNORE INTO challenge_objectives (
  id, challenge_id, objective_key, title, description,
  event_type, required_count, sort_order
)
SELECT
  'tonbyt-weekly-momentum-checkins',
  id,
  'daily-checkins',
  'Stay consistent with check-ins',
  'Complete 3 daily check-ins during this seven-day challenge.',
  'checkin_completed',
  3,
  1
FROM challenge_campaigns
WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09';

INSERT OR IGNORE INTO challenge_objectives (
  id, challenge_id, objective_key, title, description,
  event_type, required_count, sort_order
)
SELECT
  'tonbyt-weekly-momentum-tasks',
  id,
  'verified-tasks',
  'Make progress on your tasks',
  'Complete 2 TONBYT tasks during this challenge. Only recorded task-completion events count.',
  'task_completed',
  2,
  2
FROM challenge_campaigns
WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09';

INSERT OR IGNORE INTO challenge_objectives (
  id, challenge_id, objective_key, title, description,
  event_type, required_count, sort_order
)
SELECT
  'tonbyt-weekly-momentum-core',
  id,
  'core-collections',
  'Collect your TONBYT Core rewards',
  'Collect your completed Core rewards 3 times during this challenge.',
  'core_cycle_collected',
  3,
  3
FROM challenge_campaigns
WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09';
