-- Keep the agreed five social tasks visible even before official URLs are configured.
-- Their action buttons remain unavailable until an official destination is supplied.
UPDATE tasks
SET enabled=1,updated_at=CURRENT_TIMESTAMP
WHERE task_key IN (
  'social_telegram_group',
  'social_facebook',
  'social_instagram',
  'social_youtube',
  'social_tiktok'
);
