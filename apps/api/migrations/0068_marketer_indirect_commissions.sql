-- Add the indirect referral commission tier and retain each sale's referral depth.
ALTER TABLE marketing_program_settings
  ADD COLUMN indirect_intro_rate_bps INTEGER NOT NULL DEFAULT 500
  CHECK(indirect_intro_rate_bps BETWEEN 0 AND 10000);
ALTER TABLE marketing_program_settings
  ADD COLUMN indirect_standard_rate_bps INTEGER NOT NULL DEFAULT 200
  CHECK(indirect_standard_rate_bps BETWEEN 0 AND 10000);

ALTER TABLE marketing_sales
  ADD COLUMN referral_depth INTEGER NOT NULL DEFAULT 1
  CHECK(referral_depth BETWEEN 1 AND 100);
