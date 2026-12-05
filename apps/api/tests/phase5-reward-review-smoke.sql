PRAGMA foreign_keys=ON;

CREATE TABLE phase5_test_assertions(ok INTEGER NOT NULL CHECK(ok=1));

INSERT INTO users(id,telegram_id,first_name) VALUES('phase5-test-user','990000000001','Phase Five Test');
INSERT INTO admin_users(id,email,password_hash,role) VALUES('phase5-test-admin','phase5-test@example.invalid','not-a-login-hash','owner');

-- Manual review: one approved feedback submission credits 181 TONBYT and 23 BYT Points.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at)
VALUES('phase5-manual-sub','phase5-test-user','task_feedback','under_review','phase5-manual-test',CURRENT_TIMESTAMP);
UPDATE task_submissions SET status='approved',reviewed_by='phase5-test-admin' WHERE id='phase5-manual-sub';
INSERT INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
VALUES('phase5-test-user','task_feedback','phase5-manual-sub','TONBYT',181,'phase5-manual-sub:TONBYT')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',181 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;
INSERT INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
VALUES('phase5-test-user','task_feedback','phase5-manual-sub','BYT_POINTS',23,'phase5-manual-sub:BYT_POINTS')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','BYT_POINTS',23 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;
UPDATE task_submissions SET status='reward_credited' WHERE id='phase5-manual-sub';

-- Rejection preserves the moderator reason and must never create a reward ledger entry.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at)
VALUES('phase5-rejected-sub','phase5-test-user','task_feedback','submitted','phase5-rejected-test',CURRENT_TIMESTAMP);
UPDATE task_submissions SET status='rejected',review_reason='Evidence was not reproducible'
WHERE id='phase5-rejected-sub';

-- Replaying an approval must not credit either currency twice.
INSERT INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
VALUES('phase5-test-user','task_feedback','phase5-manual-sub','TONBYT',181,'phase5-manual-sub:TONBYT')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',181 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- Daily automatic reward: a second activation event on the same day must not credit again.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-auto-sub-1','phase5-test-user','task_core_activate','reward_credited','automatic-task:phase5-test-user:activate_core_daily:'||date('now'),CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_daily_claims(user_id,task_id,claim_date,submission_id)
SELECT 'phase5-test-user','task_core_activate',date('now'),'phase5-auto-sub-1' WHERE changes()=1;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_core_activate','phase5-auto-sub-1','TONBYT',46,'automatic-task:phase5-test-user:activate_core_daily:'||date('now')||':TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-auto-sub-1' AND idempotency_key='automatic-task:phase5-test-user:activate_core_daily:'||date('now'));
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',46 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-auto-sub-2','phase5-test-user','task_core_activate','reward_credited','automatic-task:phase5-test-user:activate_core_daily:'||date('now'),CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_daily_claims(user_id,task_id,claim_date,submission_id)
SELECT 'phase5-test-user','task_core_activate',date('now'),'phase5-auto-sub-2' WHERE changes()=1;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_core_activate','phase5-auto-sub-2','TONBYT',46,'automatic-task:phase5-test-user:activate_core_daily:'||date('now')||':TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-auto-sub-2' AND idempotency_key='automatic-task:phase5-test-user:activate_core_daily:'||date('now'));
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',46 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- TON Connect wallet task: one successful session receives 90 TONBYT (95 x 0.95, rounded).
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-wallet-sub','phase5-test-user','task_wallet','reward_credited','automatic-task:phase5-test-user:connect_ton_wallet',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_wallet','phase5-wallet-sub','TONBYT',90,'automatic-task:phase5-test-user:connect_ton_wallet:TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-wallet-sub' AND idempotency_key='automatic-task:phase5-test-user:connect_ton_wallet');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',90 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- A repeated wallet-connect event must not create another submission or reward.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-wallet-sub-retry','phase5-test-user','task_wallet','reward_credited','automatic-task:phase5-test-user:connect_ton_wallet',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_wallet','phase5-wallet-sub-retry','TONBYT',90,'automatic-task:phase5-test-user:connect_ton_wallet:TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-wallet-sub-retry' AND idempotency_key='automatic-task:phase5-test-user:connect_ton_wallet');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',90 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- Tracked referral sharing: unique Telegram visitors count once; self-clicks are excluded by the handler.
INSERT INTO referral_share_links(id,user_id,token_hash) VALUES('phase5-ref-link','phase5-test-user','phase5-test-token-hash');
INSERT OR IGNORE INTO referral_share_clicks(share_link_id,visitor_telegram_id)
VALUES('phase5-ref-link','990000000002');
UPDATE referral_share_links SET click_count=click_count+1
WHERE id='phase5-ref-link' AND changes()=1;
INSERT OR IGNORE INTO referral_share_clicks(share_link_id,visitor_telegram_id)
VALUES('phase5-ref-link','990000000002');
UPDATE referral_share_links SET click_count=click_count+1
WHERE id='phase5-ref-link' AND changes()=1;

-- The first tracked invitation click triggers the one-time 46 TONBYT reward.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-ref-sub','phase5-test-user','task_share_referral','reward_credited','automatic-task:phase5-test-user:first_referral_share',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_share_referral','phase5-ref-sub','TONBYT',46,'automatic-task:phase5-test-user:first_referral_share:TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-ref-sub' AND idempotency_key='automatic-task:phase5-test-user:first_referral_share');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',46 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- Replaying the same referral completion (for example after a Telegram webhook retry)
-- must not create another submission, ledger entry, or wallet credit.
INSERT INTO task_submissions(id,user_id,task_id,status,idempotency_key,submitted_at,reviewed_at)
VALUES('phase5-ref-sub-retry','phase5-test-user','task_share_referral','reward_credited','automatic-task:phase5-test-user:first_referral_share',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
SELECT 'phase5-test-user','task_share_referral','phase5-ref-sub-retry','TONBYT',46,'automatic-task:phase5-test-user:first_referral_share:TONBYT'
WHERE EXISTS(SELECT 1 FROM task_submissions WHERE id='phase5-ref-sub-retry' AND idempotency_key='automatic-task:phase5-test-user:first_referral_share');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',46 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- Assertions fail the CI command if the task catalogue SQL, migration gates, or credit totals are wrong.
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT status FROM task_submissions WHERE id='phase5-rejected-sub')='rejected'
 AND (SELECT review_reason FROM task_submissions WHERE id='phase5-rejected-sub')='Evidence was not reproducible'
 AND NOT EXISTS(SELECT 1 FROM task_reward_ledger WHERE submission_id='phase5-rejected-sub') THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT balance FROM wallet_balances WHERE user_id='phase5-test-user' AND currency='TONBYT')=363 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT balance FROM wallet_balances WHERE user_id='phase5-test-user' AND currency='BYT_POINTS')=23 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT COUNT(*) FROM task_reward_ledger WHERE user_id='phase5-test-user' AND currency='TONBYT')=4 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT COUNT(*) FROM task_daily_claims WHERE user_id='phase5-test-user')=1 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT click_count FROM referral_share_links WHERE id='phase5-ref-link')=1 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT enabled FROM tasks WHERE task_key='connect_ton_wallet')=1 AND (SELECT verification_method FROM tasks WHERE task_key='connect_ton_wallet')='automatic' THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT enabled FROM tasks WHERE task_key='first_referral_share')=1 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT amount FROM task_reward_ledger WHERE submission_id='phase5-wallet-sub' AND currency='TONBYT')=90
 AND (SELECT COUNT(*) FROM task_submissions WHERE user_id='phase5-test-user' AND task_id='task_wallet' AND status='reward_credited')=1 THEN 1 ELSE 0 END;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT COUNT(*) FROM tasks WHERE enabled=1 AND (category!='social' OR (destination_url IS NOT NULL AND trim(destination_url)!='')))>0 THEN 1 ELSE 0 END;

-- Special challenge: blueprint weekly reward is reduced once and the claim is unique per user.
INSERT INTO challenge_campaigns(id,challenge_key,title,description,challenge_type,starts_at,ends_at,tonbyt_reward,byt_points_reward,featured,enabled,created_by)
VALUES('phase5-challenge','phase5-weekly','Phase 5 Weekly','Smoke test challenge','weekly',datetime('now','-1 day'),datetime('now','+6 days'),475,95,1,1,'phase5-test-admin');
INSERT INTO challenge_objectives(id,challenge_id,objective_key,title,description,event_type,required_count,sort_order)
VALUES('phase5-objective-1','phase5-challenge','objective-1','Tasks','Complete verified tasks','task_completed',2,0);
INSERT INTO challenge_claims(id,challenge_id,user_id,tonbyt_amount,byt_points_amount)
VALUES('phase5-challenge-claim','phase5-challenge','phase5-test-user',451,90)
ON CONFLICT(challenge_id,user_id) DO NOTHING;
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase5-test-user','TONBYT',451,'special_challenge','phase5-challenge','challenge:phase5-challenge:phase5-test-user:TONBYT','{}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','TONBYT',451 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase5-test-user','BYT_POINTS',90,'special_challenge','phase5-challenge','challenge:phase5-challenge:phase5-test-user:BYT_POINTS','{}')
ON CONFLICT(idempotency_key) DO NOTHING;
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase5-test-user','BYT_POINTS',90 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;
INSERT INTO challenge_claims(id,challenge_id,user_id,tonbyt_amount,byt_points_amount)
VALUES('phase5-challenge-claim-retry','phase5-challenge','phase5-test-user',451,90)
ON CONFLICT(challenge_id,user_id) DO NOTHING;
INSERT INTO phase5_test_assertions
SELECT CASE WHEN (SELECT COUNT(*) FROM challenge_claims WHERE challenge_id='phase5-challenge' AND user_id='phase5-test-user')=1
 AND (SELECT amount FROM reward_ledger WHERE idempotency_key='challenge:phase5-challenge:phase5-test-user:TONBYT')=451
 AND (SELECT amount FROM reward_ledger WHERE idempotency_key='challenge:phase5-challenge:phase5-test-user:BYT_POINTS')=90 THEN 1 ELSE 0 END;

SELECT 'PHASE5_D1_REWARD_REVIEW_SMOKE_OK' AS result, COUNT(*) AS assertions_passed FROM phase5_test_assertions;

DELETE FROM task_reward_ledger WHERE user_id='phase5-test-user';
DELETE FROM reward_ledger WHERE user_id='phase5-test-user' AND reward_type='special_challenge';
DELETE FROM challenge_claims WHERE challenge_id='phase5-challenge';
DELETE FROM challenge_objectives WHERE challenge_id='phase5-challenge';
DELETE FROM challenge_campaigns WHERE id='phase5-challenge';
DELETE FROM task_daily_claims WHERE user_id='phase5-test-user';
DELETE FROM task_submissions WHERE user_id='phase5-test-user';
DELETE FROM referral_share_clicks WHERE share_link_id='phase5-ref-link';
DELETE FROM referral_share_links WHERE id='phase5-ref-link';
DELETE FROM wallet_balances WHERE user_id='phase5-test-user';
DELETE FROM admin_users WHERE id='phase5-test-admin';
DELETE FROM users WHERE id='phase5-test-user';
DROP TABLE phase5_test_assertions;
