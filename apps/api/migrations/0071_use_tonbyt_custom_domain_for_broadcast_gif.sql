-- Correct the welcome GIF URL to TONBYT's custom domain.
UPDATE admin_channel_broadcasts
SET media_url = 'https://tonbyt.xyz/welcome.gif'
WHERE status = 'draft'
  AND media_type = 'animation'
  AND (
    lower(media_url) LIKE '%/welcome.gif'
    OR title = 'TONBYT — Official introduction'
  );
