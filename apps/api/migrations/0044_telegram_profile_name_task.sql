-- Add a one-time, manually verified Telegram profile-name task.
-- Exact reward is intentionally exempt from the global 5% task reduction.
INSERT OR IGNORE INTO tasks(
 id,task_key,category,title,description,instructions,
 tonbyt_reward,byt_points_reward,frequency,verification_method,
 qualifying_for_core,destination_url,enabled,sort_order
) VALUES (
 'task_telegram_profile_name',
 'add_tonbyt_to_telegram_name',
 'community',
 'Add TONBYT to your Telegram profile name',
 'Add the exact word TONBYT to your Telegram display name so the community can identify your participation.',
 'Update your Telegram profile name to include the exact text TONBYT. Then submit a clear screenshot showing your Telegram profile name. The TONBYT team will manually verify the screenshot. Your one-time reward is credited only after approval.',
 550,150,'once','automatic',0,NULL,1,145
);

UPDATE tasks SET
 category='community',
 title='Add TONBYT to your Telegram profile name',
 description='Add the exact word TONBYT to your Telegram display name so the community can identify your participation.',
 instructions='Update your Telegram profile name to include the exact text TONBYT. Then submit a clear screenshot showing your Telegram profile name. The TONBYT team will manually verify the screenshot. Your one-time reward is credited only after approval.',
 tonbyt_reward=550,
 byt_points_reward=150,
 frequency='once',
 verification_method='automatic',
 qualifying_for_core=0,
 enabled=1,
 sort_order=145,
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='add_tonbyt_to_telegram_name';
