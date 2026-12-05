-- Phase 7 follow-up: owner-configurable opening limits; NULL means no configured cap (no arbitrary default is invented).
ALTER TABLE mystery_box_settings ADD COLUMN per_user_daily_limit INTEGER CHECK(per_user_daily_limit IS NULL OR per_user_daily_limit>0);
ALTER TABLE mystery_box_settings ADD COLUMN global_daily_limit INTEGER CHECK(global_daily_limit IS NULL OR global_daily_limit>0);
