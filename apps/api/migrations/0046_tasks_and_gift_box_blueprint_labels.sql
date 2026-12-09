-- Restore the exact tier names and task wording agreed for the initial Tasks catalogue.
UPDATE mystery_box_tiers
SET display_name=CASE tier_key
  WHEN 'basic' THEN 'Basic'
  WHEN 'plus' THEN 'Plus'
  WHEN 'premium' THEN 'Premium'
  WHEN 'elite' THEN 'Elite'
END,
updated_at=CURRENT_TIMESTAMP;

UPDATE tasks
SET title='Join the official TONBYT Telegram community',
    description='Join the official TONBYT Telegram community.',
    instructions='Open the official TONBYT Telegram community link and join. Submit a short confirmation for review.',
    updated_at=CURRENT_TIMESTAMP
WHERE task_key='social_telegram_group';
