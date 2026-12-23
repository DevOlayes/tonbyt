-- Retire Growth Sprint. Preserve the 0.45 GRAM already credited and move its unclaimed allocation to Referral Milestones.
UPDATE gram_campaign_pools
SET allocated_nano=4499550000000,
    title='Referral milestones',
    updated_at=CURRENT_TIMESTAMP
WHERE campaign_key='milestones';

UPDATE gram_campaign_pools
SET allocated_nano=450000000,
    title='Retired Growth Sprint rewards',
    status='paused',
    updated_at=CURRENT_TIMESTAMP
WHERE campaign_key='growth_sprint';
