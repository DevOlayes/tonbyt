-- Accept TONBYT anywhere in the Telegram first or last name.
UPDATE tasks SET
 title='Add TONBYT to your name',
 description='Add TONBYT anywhere in your Telegram profile name.',
 instructions='Add TONBYT anywhere in your Telegram first or last name. It can be at the beginning or end, or joined to another part of the name. Save your Telegram profile, return to TONBYT, and tap Verify. Your one-time reward is credited only once after successful verification.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='add_tonbyt_to_telegram_name';
