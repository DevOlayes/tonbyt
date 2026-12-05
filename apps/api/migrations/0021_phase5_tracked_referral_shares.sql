-- Phase 5: tracked referral invitation links and unique Telegram click attribution.
CREATE TABLE IF NOT EXISTS referral_share_links (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 click_count INTEGER NOT NULL DEFAULT 0 CHECK(click_count>=0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 revoked_at TEXT,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_referral_share_links_user ON referral_share_links(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS referral_share_clicks (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 share_link_id TEXT NOT NULL,
 visitor_telegram_id TEXT NOT NULL,
 clicked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(share_link_id,visitor_telegram_id),
 FOREIGN KEY(share_link_id) REFERENCES referral_share_links(id)
);
CREATE INDEX IF NOT EXISTS idx_referral_share_clicks_link ON referral_share_clicks(share_link_id,clicked_at DESC);
-- The share task is now backed by a real Telegram deep-link click event.
UPDATE tasks SET enabled=1,verification_method='automatic',
 description='Create a tracked TONBYT referral invitation. The first unique visit through your invitation earns the task reward.',
 instructions='Create your personal tracked invitation link and share it with a friend. The first unique Telegram user who opens the link is recorded; self-clicks do not count.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='first_referral_share';