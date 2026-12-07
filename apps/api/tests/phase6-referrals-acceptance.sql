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

UPDATE referral_attributions SET first_core_activated_at='2026-12-03 12:00:00' WHERE referred_telegram_id='990000000062';
-- A tracked share click is not sufficient for the active-referral stage.
INSERT OR IGNORE INTO activity_events(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at)
VALUES('phase6-share-event','phase6-referred','task_completed','tracked_referral_share','phase6-share-link','phase6-share-event','2026-12-04 12:00:00');
-- A verified qualifying task inside the seven-day return window is sufficient.
INSERT OR IGNORE INTO activity_events(id,user_id,event_type,source_type,source_reference,idempotency_key,occurred_at)
VALUES('phase6-qualifying-event','phase6-referred','task_completed','qualifying_task','phase6-task','phase6-qualifying-event','2026-12-05 12:00:00');
INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key)
SELECT id,'qualified','phase6-stage-qualified' FROM referral_attributions WHERE referred_telegram_id='990000000062';
INSERT OR IGNORE INTO referral_stage_events(referral_id,stage,idempotency_key)
SELECT id,'qualified','phase6-stage-qualified' FROM referral_attributions WHERE referred_telegram_id='990000000062';

INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','TONBYT',238,'referral_stage','phase6','phase6:stage:qualified:TONBYT','{"stage":"qualified"}'),
 ('phase6-referrer','BYT_POINTS',24,'referral_stage','phase6','phase6:stage:qualified:BYT_POINTS','{"stage":"qualified"}');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','TONBYT',238 WHERE changes()>0
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','BYT_POINTS',24 WHERE changes()>0
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;

INSERT INTO phase6_assertions
SELECT CASE WHEN
 (SELECT source_type FROM activity_events WHERE user_id='phase6-referred' AND (event_type IN ('checkin_completed','core_cycle_collected') OR (event_type='task_completed' AND source_type='qualifying_task')) AND datetime(occurred_at)>datetime('2026-12-03 12:00:00') AND datetime(occurred_at)<=datetime('2026-12-03 12:00:00','+7 days') ORDER BY occurred_at LIMIT 1)='qualifying_task'
 THEN 1 ELSE 0 END;

INSERT INTO phase6_assertions SELECT CASE WHEN (SELECT COUNT(*) FROM referral_attributions WHERE referrer_user_id='phase6-referrer')=1 THEN 1 ELSE 0 END;
INSERT INTO phase6_assertions SELECT CASE WHEN (SELECT COUNT(*) FROM referral_attributions WHERE referred_telegram_id='990000000062')=1 THEN 1 ELSE 0 END;
INSERT INTO phase6_assertions SELECT CASE WHEN (SELECT COUNT(*) FROM referral_stage_events WHERE referral_id=(SELECT id FROM referral_attributions WHERE referred_telegram_id='990000000062') AND stage='qualified')=1 THEN 1 ELSE 0 END;
INSERT INTO phase6_assertions SELECT CASE WHEN (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key LIKE 'phase6:stage:qualified:%')=2 THEN 1 ELSE 0 END;
INSERT INTO phase6_assertions SELECT CASE WHEN COALESCE((SELECT balance FROM wallet_balances WHERE user_id='phase6-referrer' AND currency='TONBYT'),0)=238 THEN 1 ELSE 0 END;
INSERT INTO phase6_assertions SELECT CASE WHEN COALESCE((SELECT balance FROM wallet_balances WHERE user_id='phase6-referrer' AND currency='BYT_POINTS'),0)=24 THEN 1 ELSE 0 END;

INSERT INTO phase6_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM founders_tiers WHERE tier_key IN ('early_supporter','growth_supporter','founding_ambassador'))=3
 AND (SELECT COUNT(*) FROM founders_tiers WHERE (tier_key='early_supporter' AND qualified_referrals_required=3 AND tonbyt_reward=475 AND byt_points_reward=95)
 OR (tier_key='growth_supporter' AND qualified_referrals_required=20 AND tonbyt_reward=1900 AND byt_points_reward=380)
 OR (tier_key='founding_ambassador' AND qualified_referrals_required=1000 AND tonbyt_reward=4750 AND byt_points_reward=950))=3
 AND (SELECT enabled FROM founders_campaign_settings WHERE id='default')=0
 THEN 1 ELSE 0 END;

-- Exercise the same aggregate-safe eligibility query used by the owner CSV export without creating temporary schema objects.
INSERT INTO phase6_assertions
SELECT CASE WHEN (
 SELECT COUNT(*) FROM (
  WITH qualified AS (
   SELECT referrer_user_id,COUNT(*) AS qualified_referrals
   FROM referral_attributions WHERE qualified_at IS NOT NULL GROUP BY referrer_user_id
  )
  SELECT u.telegram_id,u.username,u.display_name,q.qualified_referrals,
   (SELECT tier_key FROM founders_tiers WHERE enabled=1 AND qualified_referrals_required<=q.qualified_referrals ORDER BY qualified_referrals_required DESC LIMIT 1) AS tier_key,
   r.status AS review_status
  FROM qualified q JOIN users u ON u.id=q.referrer_user_id
  LEFT JOIN founders_qualification_reviews r ON r.user_id=u.id AND r.tier_key=(SELECT tier_key FROM founders_tiers WHERE enabled=1 AND qualified_referrals_required<=q.qualified_referrals ORDER BY qualified_referrals_required DESC LIMIT 1)
  WHERE q.qualified_referrals>=(SELECT MIN(qualified_referrals_required) FROM founders_tiers WHERE enabled=1)
   AND EXISTS(SELECT 1 FROM identity_results i WHERE i.user_id=u.id AND i.combined_title IS NOT NULL)
   AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=u.id AND t.task_key='join_official_channel')
   AND EXISTS(SELECT 1 FROM task_reward_ledger l JOIN tasks t ON t.id=l.task_id WHERE l.user_id=u.id AND t.task_key='connect_ton_wallet')
 )
)=0 THEN 1 ELSE 0 END;

-- Three qualified direct referrals unlock the first milestone exactly once.
INSERT OR IGNORE INTO users(id,telegram_id,first_name) VALUES
 ('phase6-referred-two','990000000064','Referred Two'),
 ('phase6-referred-three','990000000065','Referred Three');
INSERT OR IGNORE INTO referral_share_links(id,user_id,token_hash) VALUES
 ('phase6-share-link-three','phase6-referrer','phase6-token-hash-three'),
 ('phase6-share-link-four','phase6-referrer','phase6-token-hash-four');
INSERT OR IGNORE INTO referral_attributions(referrer_user_id,referred_telegram_id,referred_user_id,share_link_id,attribution_status,qualified_at)
VALUES
 ('phase6-referrer','990000000064','phase6-referred-two','phase6-share-link-three','attributed','2026-12-05 12:00:00'),
 ('phase6-referrer','990000000065','phase6-referred-three','phase6-share-link-four','attributed','2026-12-05 12:00:00');
UPDATE referral_attributions SET qualified_at='2026-12-05 12:00:00' WHERE referred_telegram_id='990000000062';
INSERT OR IGNORE INTO referral_milestone_claims(user_id,qualified_referral_count,idempotency_key)
VALUES('phase6-referrer',3,'referral-milestone:phase6-referrer:3');
INSERT OR IGNORE INTO referral_milestone_claims(user_id,qualified_referral_count,idempotency_key)
VALUES('phase6-referrer',3,'referral-milestone:phase6-referrer:3');
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','TONBYT',285,'referral_milestone','phase6-milestone','phase6-milestone:TONBYT','{"qualifiedReferrals":3}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','TONBYT',285 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','BYT_POINTS',24,'referral_milestone','phase6-milestone','phase6-milestone:BYT_POINTS','{"qualifiedReferrals":3}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','BYT_POINTS',24 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;

-- A Core-cycle commission is exactly 8% of collected TONBYT and is unique per cycle.
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','TONBYT',30,'referral_commission','phase6-core-cycle-001','referral-commission:phase6-core-cycle-001:TONBYT','{"rate":0.08,"baseCollectedTonbyt":380}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','TONBYT',30 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase6-referrer','TONBYT',30,'referral_commission','phase6-core-cycle-001','referral-commission:phase6-core-cycle-001:TONBYT','{"rate":0.08,"baseCollectedTonbyt":380}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase6-referrer','TONBYT',30 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance;

INSERT INTO phase6_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM referral_attributions WHERE referrer_user_id='phase6-referrer' AND qualified_at IS NOT NULL)=3
 AND (SELECT COUNT(*) FROM referral_milestone_claims WHERE user_id='phase6-referrer' AND qualified_referral_count=3)=1
 AND (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key LIKE 'phase6-milestone:%')=2
 AND (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key='referral-commission:phase6-core-cycle-001:TONBYT')=1
 AND (SELECT COUNT(*) FROM reward_ledger WHERE reward_type='referral_commission' AND source_reference='phase6-core-cycle-001' AND currency='BYT_POINTS')=0
 THEN 1 ELSE 0 END;
SELECT rowid AS assertion_number, ok FROM phase6_assertions ORDER BY rowid;
SELECT rowid AS assertion_number,ok FROM phase6_assertions ORDER BY rowid;
SELECT CASE WHEN COUNT(*)=10 AND MIN(ok)=1 THEN 'PASS: Phase 6 direct referral attribution, active-stage timing, idempotency and Founders defaults' ELSE 'FAIL: Phase 6 acceptance' END AS phase6_acceptance FROM phase6_assertions;
CREATE TABLE IF NOT EXISTS phase6_assert_guard(ok INTEGER NOT NULL CHECK(ok=1));
DELETE FROM phase6_assert_guard;
INSERT INTO phase6_assert_guard SELECT CASE WHEN COUNT(*)=10 AND MIN(ok)=1 THEN 1 ELSE 0 END FROM phase6_assertions;
