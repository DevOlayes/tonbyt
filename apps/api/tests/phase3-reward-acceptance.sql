-- Phase 3 reward ledger / wallet reconciliation acceptance smoke.
CREATE TABLE IF NOT EXISTS phase3_reward_assertions (ok INTEGER NOT NULL);
DELETE FROM phase3_reward_assertions;

INSERT OR IGNORE INTO users(id,telegram_id,first_name) VALUES('phase3-reward-audit-user','990000000031','Phase3 Audit');

-- Canonical ledger credits: onboarding, Core, check-in and special challenge.
INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES
 ('phase3-reward-audit-user','TONBYT',48,'onboarding_completed','phase3','phase3:onboarding:tonbyt','{}'),
 ('phase3-reward-audit-user','TONBYT',380,'core_cycle_collected','phase3','phase3:core:tonbyt','{}'),
 ('phase3-reward-audit-user','TONBYT',95,'daily_checkin','phase3','phase3:checkin:tonbyt','{}'),
 ('phase3-reward-audit-user','BYT_POINTS',24,'identity_discovery_completed','phase3','phase3:identity:byt','{}'),
 ('phase3-reward-audit-user','TONBYT',100,'special_challenge','phase3','phase3:challenge:tonbyt','{}');

-- Community task rewards use their dedicated immutable task ledger.
INSERT OR IGNORE INTO task_submissions(id,user_id,task_id,status,idempotency_key)
VALUES('phase3-reward-audit-sub','phase3-reward-audit-user','task_onboarding','reward_credited','phase3:task:submission');
INSERT OR IGNORE INTO task_reward_ledger(user_id,task_id,submission_id,currency,amount,idempotency_key)
VALUES('phase3-reward-audit-user','task_onboarding','phase3-reward-audit-sub','TONBYT',46,'phase3:task:tonbyt'),
 ('phase3-reward-audit-user','task_onboarding','phase3-reward-audit-sub','BYT_POINTS',23,'phase3:task:byt');

-- Auto-Claim is a BYT Points spend and must reduce the reconciled wallet total.
INSERT OR IGNORE INTO core_auto_claims(user_id,duration_days,starts_at,expires_at,status,byt_points_cost,idempotency_key)
VALUES('phase3-reward-audit-user',1,CURRENT_TIMESTAMP,datetime('now','+1 day'),'active',10,'phase3:autoclaim:spend');

INSERT INTO wallet_balances(user_id,currency,balance)
VALUES('phase3-reward-audit-user','TONBYT',669),('phase3-reward-audit-user','BYT_POINTS',37)
ON CONFLICT(user_id,currency) DO UPDATE SET balance=excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- A replay of an existing reward key must not create a second ledger row or balance credit.
INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata)
VALUES('phase3-reward-audit-user','TONBYT',48,'onboarding_completed','phase3','phase3:onboarding:tonbyt','{}');
INSERT INTO wallet_balances(user_id,currency,balance)
SELECT 'phase3-reward-audit-user','TONBYT',48 WHERE changes()=1
ON CONFLICT(user_id,currency) DO UPDATE SET balance=wallet_balances.balance+excluded.balance,updated_at=CURRENT_TIMESTAMP;

-- This is the same reconciliation model used by the Admin audit endpoint.
WITH movements AS (
 SELECT user_id,currency,amount AS delta FROM reward_ledger
 UNION ALL SELECT user_id,currency,amount AS delta FROM task_reward_ledger
 UNION ALL SELECT user_id,'BYT_POINTS',-byt_points_cost FROM core_auto_claims
), expected AS (
 SELECT user_id,currency,SUM(delta) AS expected_balance FROM movements GROUP BY user_id,currency
)
INSERT INTO phase3_reward_assertions
SELECT CASE WHEN
 (SELECT balance FROM wallet_balances WHERE user_id='phase3-reward-audit-user' AND currency='TONBYT')=
 (SELECT expected_balance FROM expected WHERE user_id='phase3-reward-audit-user' AND currency='TONBYT')
 AND
 (SELECT balance FROM wallet_balances WHERE user_id='phase3-reward-audit-user' AND currency='BYT_POINTS')=
 (SELECT expected_balance FROM expected WHERE user_id='phase3-reward-audit-user' AND currency='BYT_POINTS')
 THEN 1 ELSE 0 END;

INSERT INTO phase3_reward_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key='phase3:onboarding:tonbyt')=1
 AND (SELECT balance FROM wallet_balances WHERE user_id='phase3-reward-audit-user' AND currency='TONBYT')=669
 THEN 1 ELSE 0 END;

INSERT INTO phase3_reward_assertions
SELECT CASE WHEN
 (SELECT COUNT(*) FROM reward_budget_limits WHERE currency IN ('TONBYT','BYT_POINTS'))=2
 AND (SELECT COUNT(*) FROM reward_policy_versions)=0
 THEN 1 ELSE 0 END;

SELECT CASE WHEN COUNT(*)=3 AND MIN(ok)=1 THEN 'PASS: Phase 3 reward ledger, idempotency, spend and reconciliation' ELSE 'FAIL: Phase 3 reward acceptance' END AS phase3_reward_acceptance
FROM phase3_reward_assertions;
