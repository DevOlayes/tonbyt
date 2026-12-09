-- Rename the existing TONBYT Telegram group task; do not create a second channel task.
UPDATE tasks
SET title='Join the TONBYT official channel',
    description='Join the official TONBYT Telegram channel.',
    instructions='Open the official TONBYT Telegram channel link and join. Submit a short confirmation for review.',
    updated_at=CURRENT_TIMESTAMP
WHERE task_key='social_telegram_group';

-- Keep the separate getting-started channel task unchanged.
UPDATE tasks
SET title='Join the official TONBYT channel',
    updated_at=CURRENT_TIMESTAMP
WHERE task_key='join_official_channel';
