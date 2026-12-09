-- Clarify that TONBYT must be appended to the user's existing Telegram name.
UPDATE tasks SET
 title='Add TONBYT after your Telegram name',
 description='Add the exact word TONBYT after your existing Telegram profile name.',
 instructions='Your Telegram profile name must end with the exact word TONBYT. Example: Kyle becomes Kyle TONBYT; Kyle Smith becomes Kyle Smith TONBYT. Tap Add to copy your required name and open Telegram settings. Edit and save your Telegram profile name yourself, then return to TONBYT and tap Verify. The bot checks your current Telegram profile name automatically. Your one-time reward is credited only once after successful verification.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='add_tonbyt_to_telegram_name';
