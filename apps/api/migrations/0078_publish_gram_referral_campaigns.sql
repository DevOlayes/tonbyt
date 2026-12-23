UPDATE gram_campaign_pools
SET status='active', updated_at=CURRENT_TIMESTAMP
WHERE campaign_key IN ('referral','milestones') AND status='preview';
