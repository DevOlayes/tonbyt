-- Keep the weekly challenge concise and avoid a duplicate Telegram channel task.
UPDATE challenge_campaigns
SET title='Weekly Momentum',
    description='Complete all 3 objectives within 7 days.',
    updated_at=CURRENT_TIMESTAMP
WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09';

UPDATE challenge_objectives
SET description=CASE objective_key
  WHEN 'daily-checkins' THEN 'Check in on 3 days.'
  WHEN 'verified-tasks' THEN 'Complete 2 tasks.'
  WHEN 'core-collections' THEN 'Collect Core rewards 3 times.'
  ELSE description
END
WHERE challenge_id=(SELECT id FROM challenge_campaigns WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09');

-- The official channel task is join_official_channel and is configured through
-- the Admin social-task setting telegram_channel. Retire the duplicate legacy
-- social_telegram_group entry so it cannot render as a second channel task.
UPDATE tasks
SET enabled=0, updated_at=CURRENT_TIMESTAMP
WHERE task_key='social_telegram_group';
