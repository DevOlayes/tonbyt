-- Phase 5: task catalogue, submissions, review and configurable social destinations.
CREATE TABLE IF NOT EXISTS tasks (
 id TEXT PRIMARY KEY NOT NULL,
 task_key TEXT NOT NULL UNIQUE,
 category TEXT NOT NULL CHECK(category IN ('getting_started','daily_engagement','community','sharing','social')),
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 instructions TEXT NOT NULL,
 tonbyt_reward INTEGER NOT NULL DEFAULT 0 CHECK(tonbyt_reward>=0),
 byt_points_reward INTEGER NOT NULL DEFAULT 0 CHECK(byt_points_reward>=0),
 frequency TEXT NOT NULL CHECK(frequency IN ('once','daily','repeatable')),
 verification_method TEXT NOT NULL CHECK(verification_method IN ('automatic','manual','tracked_link')),
 qualifying_for_core INTEGER NOT NULL DEFAULT 0 CHECK(qualifying_for_core IN (0,1)),
 destination_url TEXT,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS task_submissions (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('available','started','submitted','under_review','approved','reward_credited','rejected')),
 submission_text TEXT,
 review_reason TEXT,
 idempotency_key TEXT NOT NULL UNIQUE,
 submitted_at TEXT,
 reviewed_at TEXT,
 reviewed_by TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(task_id) REFERENCES tasks(id),
 FOREIGN KEY(reviewed_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_task_submissions_user ON task_submissions(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_submissions_review ON task_submissions(status,submitted_at);
CREATE TABLE IF NOT EXISTS task_reward_ledger (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 submission_id TEXT NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('TONBYT','BYT_POINTS')),
 amount INTEGER NOT NULL CHECK(amount>0),
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(task_id) REFERENCES tasks(id),
 FOREIGN KEY(submission_id) REFERENCES task_submissions(id)
);
CREATE TABLE IF NOT EXISTS task_daily_claims (
 user_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 claim_date TEXT NOT NULL,
 submission_id TEXT NOT NULL,
 PRIMARY KEY(user_id,task_id,claim_date),
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(task_id) REFERENCES tasks(id),
 FOREIGN KEY(submission_id) REFERENCES task_submissions(id)
);
CREATE TABLE IF NOT EXISTS social_task_settings (
 setting_key TEXT PRIMARY KEY NOT NULL,
 display_name TEXT NOT NULL,
 destination_url TEXT,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO social_task_settings(setting_key,display_name,destination_url,enabled) VALUES
 ('telegram_channel','Official TONBYT Telegram channel',NULL,0),
 ('telegram_group','Official TONBYT Telegram community',NULL,0),
 ('instagram','TONBYT Instagram',NULL,0),
 ('youtube','TONBYT YouTube',NULL,0),
 ('tiktok','TONBYT TikTok',NULL,0);
INSERT OR IGNORE INTO tasks(id,task_key,category,title,description,instructions,tonbyt_reward,byt_points_reward,frequency,verification_method,qualifying_for_core,sort_order) VALUES
 ('task_onboarding','complete_onboarding','getting_started','Complete onboarding','Finish setting up your TONBYT profile.','Complete the TONBYT onboarding flow.',48,0,'once','automatic',1,10),
 ('task_identity','identity_discovery','getting_started','Complete identity discovery','Reveal your TONBYT identity result.','Complete identity discovery and receive an available identity result.',238,24,'once','automatic',1,20),
 ('task_channel','join_official_channel','getting_started','Join the official TONBYT channel','Join the official Telegram channel.','Open the official channel link and join. Admin must configure the destination link.','95',0,'once','manual',1,30),
 ('task_wallet','connect_ton_wallet','getting_started','Connect a TON wallet','Connect your TON wallet to TONBYT.','Connect and verify a TON wallet. Wallet connection is enabled when the wallet integration is available.',95,0,'once','manual',1,40),
 ('task_core_activate','activate_core_daily','daily_engagement','Activate TONBYT Core','Activate your Core cycle once per day.','Activate at least one Core cycle today.',48,0,'daily','automatic',0,50),
 ('task_core_collect','collect_core_daily','daily_engagement','Collect TONBYT Core','Collect a completed Core cycle once per day.','Collect at least one Core cycle today.',48,0,'daily','automatic',0,60),
 ('task_discussion','community_discussion','community','Approved community discussion','Make a useful contribution to the TONBYT community.','Submit a link or description of your contribution for moderator review.',95,0,'repeatable','manual',1,70),
 ('task_poll','official_question_poll','community','Official question or poll','Participate in an official TONBYT question or poll.','Submit the poll or question reference for review.',48,0,'repeatable','manual',1,80),
 ('task_feedback','useful_feedback','community','Useful feedback accepted','Share actionable feedback that is accepted by the team.','Describe your feedback and its impact. Admin review is required.',190,24,'repeatable','manual',1,90),
 ('task_challenge','community_challenge','community','Community challenge','Complete an official TONBYT community challenge.','Provide the challenge entry or completion reference.',143,10,'repeatable','manual',1,100),
 ('task_bug','reproduced_bug_report','community','Genuine reproduced bug report','Report a reproducible product issue.','Include clear reproduction steps and expected versus actual behaviour.',475,71,'repeatable','manual',1,110),
 ('task_share_identity','first_identity_share','sharing','Share your identity card','Create your first tracked identity-card share link.','Create a tracked TONBYT identity-card share link.',48,0,'once','automatic',0,120),
 ('task_share_referral','first_referral_share','sharing','Share your referral invitation','Share your first tracked referral invitation.','Create a tracked TONBYT referral invitation share.',48,0,'once','automatic',0,130);
