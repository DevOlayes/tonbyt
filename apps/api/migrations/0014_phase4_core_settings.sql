-- Correct the legacy plural Auto-Claim seed keys from migration 0010.
DELETE FROM core_settings
WHERE setting_key IN (
  'auto_claim_price_1_days',
  'auto_claim_price_2_days',
  'auto_claim_price_3_days',
  'auto_claim_price_4_days'
);

INSERT OR IGNORE INTO core_settings(setting_key, setting_value) VALUES
  ('auto_claim_price_1_day', ''),
  ('auto_claim_price_2_day', ''),
  ('auto_claim_price_3_day', ''),
  ('auto_claim_price_4_day', ''),
  ('checkin_day_1_tonbyt', '95'),
  ('checkin_day_1_byt_points', '0'),
  ('checkin_day_2_tonbyt', '119'),
  ('checkin_day_2_byt_points', '0'),
  ('checkin_day_3_tonbyt', '143'),
  ('checkin_day_3_byt_points', '24'),
  ('checkin_day_4_tonbyt', '119'),
  ('checkin_day_4_byt_points', '0'),
  ('checkin_day_5_tonbyt', '143'),
  ('checkin_day_5_byt_points', '0'),
  ('checkin_day_6_tonbyt', '166'),
  ('checkin_day_6_byt_points', '0'),
  ('checkin_day_7_tonbyt', '190'),
  ('checkin_day_7_byt_points', '95'),
  ('checkin_milestone_14_tonbyt', '285'),
  ('checkin_milestone_14_byt_points', '143'),
  ('checkin_milestone_30_tonbyt', '713'),
  ('checkin_milestone_30_byt_points', '285');
