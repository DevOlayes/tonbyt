-- Use direct action labels for weekly challenge objectives.
UPDATE challenge_objectives
SET title=CASE objective_key
  WHEN 'daily-checkins' THEN 'Check in on 3 days'
  WHEN 'verified-tasks' THEN 'Complete 2 tasks'
  WHEN 'core-collections' THEN 'Collect Core rewards 3 times'
  ELSE title
END,
description=''
WHERE challenge_id=(SELECT id FROM challenge_campaigns WHERE challenge_key='weekly-tonbyt-momentum-2026-12-09');
