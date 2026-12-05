-- Phase 6 acceptance smoke: direct attribution, idempotency, reward types and blueprint defaults.
CREATE TABLE IF NOT EXISTS phase6_assertions(ok INTEGER NOT NULL);
DELETE FROM phase6_assertions;

INSERT OR IGNORE INTO users(id,telegram_id,first_name) VALUES
 ('phase6-referrer','990000000061','Referrer'),
 ('phase6-referrer-two','990000000063','Second Referrer'),
 ('phase6-referred','990000000062','Referred');

INSERT OR IGNORE INTO referral_share_links(id,user_id,token_hash) VALUES
 ('phase6-share-link','phase6-referrer','phase6-token-hash'),
 ('phase6-share-link-two','phase6-referrer-two','phase6-token-hash-two');

INSERT OR IGNORE INTO referral_attributions(referrer_user_id,referred_telegram_id,referred_user_id,share_link_id,attribution_status)
VALUES('phase6-referrer','990000000062','phase6-referred','phase6-share-link','attributed');

-- Self-referral is rejected at the database boundary.
INSERT OR IGNORE INTO referral_attributions(referrer_user_id,referred_telegram_id,referred_user_id,share_link_id,attribution_status)
VALUES('phase6-referrer','990000000061','phase6-referrer','phase6-share-link','attributed');
-- First attribution wins; a second referrer cannot claim the same Telegram account.
INSERT OR IGNORE INTO referral_attributions(referrer_user_id,referred_telegram_id,referred_user_id,share_link_id,attribution_status)
VALUES('phase6-referrer-two','990000000062','phase6-referred','phase6-share-link-two','attributed');

INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key)
SELECT id,'qualified','phase6-stage-qualified' FROM referral_attributions WHERE referred_telegram_id='990000000062';
INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key)
SELECT id,'qualified','phase6-stage-qualified' FROM referral_attributions WHERE referred_telegram_id='990000000062';

INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','TONBYT',238,'referral_stage','phase6','phase6:stage:qualified:TONBYT','{"stage":"qualified"}'),
 ('phase6-referrer','BYT_POINTS',24,'referral_stage','phase6','phase6:stage:qualified:BYT_POINTS','{"stage":"qualified"}');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','TONBYT',238 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','BYT_POINTS',24 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;

INSERT INTO phase6_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM referral_attributions WHERE referrer_user_id='phase6-referrer')=1
 AND (SELECT COUNT(*) FROM referral_attributions WHERE referred_telegram_id='990000000062')=1
 AND (SELECT COUNT(*) FROM referral_stage_events WHERE referral_id=(SELECT id FROM referral_attributions WHERE referred_telegram_id='990000000062') AND stage='qualified')=1
 AND (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key LIKE 'phase6:stage:qualified:%')=2
 AND (SELECT balance FROM wallet_balances WHERE user_id='phase6-referrer' AND currency='TONBYT')=238
 AND (SELECT balance FROM wallet_balances WHERE user_id='phase6-referrer' AND currency='BYT_POINTS')=24
 THEN 1 ELSE 0 END;

INSERT INTO phase6_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM founders_tiers WHERE tier_key IN ('early_supporter','growth_supporter','founding_ambassador'))=3
 AND (SELECT COUNT(*) FROM founders_tiers WHERE (tier_key='early_supporter' AND qualified_referrals_required=3 AND tonbyt_reward=475 AND byt_points_reward=95)
 OR (tier_key='growth_supporter' AND qualified_referrals_required=20 AND tonbyt_reward=1900 AND byt_points_reward=380)
 OR (tier_key='founding_ambassador' AND qualified_referrals_required=1000 AND tonbyt_reward=4750 AND byt_points_reward=950))=3
 AND (SELECT enabled FROM founders_campaign_settings WHERE id='default')=0
 THEN 1 ELSE 0 END;

SELECT CASE WHEN COUNT(*)=2 AND MIN(ok)=1 THEN 'PASS: Phase 6 direct referral attribution, idempotency and Founders defaults' ELSE 'FAIL: Phase 6 acceptance' END AS phase6_acceptance FROM phase6_assertions;
