-- Persist explicit opt-in to the standard GRAM referral campaign.
-- A member must have five fully qualified referrals before joining.
-- Only qualification progress achieved at/after joining can earn standard referral GRAM.
ALTER TABLE gram_referral_qualifications ADD COLUMN three_of_four_at TEXT;

UPDATE gram_referral_qualifications
SET three_of_four_at=updated_at
WHERE requirements_met>=3 AND three_of_four_at IS NULL;

CREATE TABLE IF NOT EXISTS gram_referral_campaign_enrollments (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id),
 joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 baseline_qualified_referrals INTEGER NOT NULL CHECK(baseline_qualified_referrals>=5)
);
