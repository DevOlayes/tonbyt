-- Track each required sharing destination independently. Keep legacy share events for history.
CREATE TABLE IF NOT EXISTS task_share_progress (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 task_key TEXT NOT NULL CHECK(task_key IN ('first_identity_share','first_referral_share')),
 share_method TEXT NOT NULL CHECK(share_method IN ('status','contacts','groups','external')),
 share_link_id TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,task_key,share_method),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_task_share_progress_user_task ON task_share_progress(user_id,task_key);
UPDATE tasks SET title='Share your TONBYT identity with friends',description='Complete all 4 sharing methods to earn 125 TONBYT.',instructions='Share your identity card to your Telegram Story/Status, Telegram contacts, Telegram groups or channels, and another social platform. Complete all four methods to unlock your reward.',tonbyt_reward=125,byt_points_reward=0,updated_at=CURRENT_TIMESTAMP WHERE task_key='first_identity_share';
UPDATE tasks SET title='Share your TONBYT referral with friends',description='Complete all 3 sharing methods to earn 95 TONBYT.',instructions='Share your personal referral invitation with Telegram contacts, Telegram groups or channels, and another social platform. Complete all three methods to unlock your reward.',tonbyt_reward=95,byt_points_reward=0,updated_at=CURRENT_TIMESTAMP WHERE task_key='first_referral_share';
