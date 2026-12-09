-- Use the requested concise, branded wording for the two Telegram community tasks.
UPDATE tasks
SET title='Join the TONBYT official channel',
    updated_at=CURRENT_TIMESTAMP
WHERE task_key='join_official_channel';

UPDATE tasks
SET title='Join the TONBYT group',
    updated_at=CURRENT_TIMESTAMP
WHERE task_key='social_telegram_group';
