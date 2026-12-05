-- Referral invitation sharing becomes claimable once Phase 6 tracked referral links are available.
UPDATE tasks SET enabled=0,updated_at=CURRENT_TIMESTAMP
WHERE task_key='first_referral_share';
