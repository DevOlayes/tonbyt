-- Keep the saved TONBYT welcome broadcast pointed at the approved public GIF URL.
UPDATE admin_channel_broadcasts
SET media_url = 'https://tonbyt-api-dev.kyledicks2002.workers.dev/welcome.gif'
WHERE status = 'draft'
  AND media_type = 'animation'
  AND (
    lower(media_url) LIKE '%/welcome.gif'
    OR title = 'TONBYT — Official introduction'
  );
