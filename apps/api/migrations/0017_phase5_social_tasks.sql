-- Seed optional social follow tasks. They stay hidden until the owner adds a destination URL and enables them.
INSERT OR IGNORE INTO tasks(id,task_key,category,title,description,instructions,tonbyt_reward,byt_points_reward,frequency,verification_method,qualifying_for_core,sort_order)
VALUES
 ('task_social_telegram_group','social_telegram_group','social','Join the TONBYT community group','Join the official TONBYT Telegram community.','Open the official Telegram community link and join. Submit a short confirmation for review.',95,0,'once','manual',1,140),
 ('task_social_instagram','social_instagram','social','Follow TONBYT on Instagram','Follow the official TONBYT Instagram account.','Open the official Instagram profile, follow it, then submit your public profile link or other evidence for review.',95,0,'once','manual',1,150),
 ('task_social_youtube','social_youtube','social','Subscribe to TONBYT on YouTube','Subscribe to the official TONBYT YouTube channel.','Open the official YouTube channel, subscribe, then submit evidence for review.',95,0,'once','manual',1,160),
 ('task_social_tiktok','social_tiktok','social','Follow TONBYT on TikTok','Follow the official TONBYT TikTok account.','Open the official TikTok profile, follow it, then submit evidence for review.',95,0,'once','manual',1,170);
