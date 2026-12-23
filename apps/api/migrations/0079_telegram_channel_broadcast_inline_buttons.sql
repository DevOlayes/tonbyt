ALTER TABLE admin_channel_broadcasts ADD COLUMN button_text TEXT NOT NULL DEFAULT '💎 JOIN THE CONTEST';
ALTER TABLE admin_channel_broadcasts ADD COLUMN button_url TEXT NOT NULL DEFAULT 'https://t.me/Tonbytbot?startapp=gram-contest';
ALTER TABLE admin_channel_broadcasts ADD COLUMN button_style TEXT NOT NULL DEFAULT 'primary';
