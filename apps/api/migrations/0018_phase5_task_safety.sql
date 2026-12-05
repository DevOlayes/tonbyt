-- Prevent duplicate payouts for milestones already credited by the onboarding and identity engines.
UPDATE tasks SET tonbyt_reward=0,byt_points_reward=0,updated_at=CURRENT_TIMESTAMP
WHERE task_key IN ('complete_onboarding','identity_discovery');
-- Social destinations are opt-in and remain unavailable until configured by the owner.
UPDATE tasks SET enabled=0,updated_at=CURRENT_TIMESTAMP
WHERE task_key IN ('join_official_channel','social_telegram_group','social_instagram','social_youtube','social_tiktok');
