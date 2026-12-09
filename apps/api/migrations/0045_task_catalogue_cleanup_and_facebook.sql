-- Keep the Mini App task catalogue focused on the approved sharing and social actions.
-- Getting Started remains part of Founders; Core activation/collection remain in Core;
-- legacy community submissions are not offered as active Tasks.
UPDATE tasks SET enabled=0,updated_at=CURRENT_TIMESTAMP
WHERE task_key IN (
 'complete_onboarding','identity_discovery','join_official_channel','connect_ton_wallet',
 'activate_core_daily','collect_core_daily','community_discussion','official_question_poll',
 'useful_feedback','community_challenge','reproduced_bug_report'
);

-- Social destinations are configured by the owner before these tasks become visible.
INSERT OR IGNORE INTO social_task_settings(setting_key,display_name,destination_url,enabled)
VALUES ('facebook','TONBYT Facebook',NULL,0);

INSERT OR IGNORE INTO tasks(
 id,task_key,category,title,description,instructions,tonbyt_reward,byt_points_reward,
 frequency,verification_method,qualifying_for_core,sort_order
) VALUES (
 'task_social_facebook','social_facebook','social','Follow TONBYT on Facebook',
 'Follow the official TONBYT Facebook page.',
 'Open the official TONBYT Facebook page, follow it, then submit your public profile link or other evidence for review.',
 95,0,'once','manual',1,155
);

UPDATE tasks SET
 title='Add TONBYT to your Telegram profile name',
 instructions='Add the exact word TONBYT to your Telegram first or last name. Return here and tap Verify Telegram profile name. TONBYT checks the current name automatically and credits the one-time reward immediately after a successful match.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='add_tonbyt_to_telegram_name';
