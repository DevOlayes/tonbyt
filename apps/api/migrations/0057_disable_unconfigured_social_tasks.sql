-- Hide social follow tasks until their official destinations are configured and ready.
UPDATE tasks
SET enabled=0, updated_at=CURRENT_TIMESTAMP
WHERE task_key IN ('social_instagram','social_facebook','social_youtube','social_tiktok');

UPDATE social_task_settings
SET enabled=0, updated_at=CURRENT_TIMESTAMP
WHERE setting_key IN ('instagram','facebook','youtube','tiktok');
