-- Phase 7 SQL acceptance: blueprint tiers, exact probabilities, debit, prize ledger and replay protection.
CREATE TABLE IF NOT EXISTS phase7_assertions(ok INTEGER NOT NULL);
DELETE FROM phase7_assertions;
INSERT OR IGNORE INTO users(id,telegram_id,first_name) VALUES('phase7-box-user','990000000071','Box Tester');
INSERT OR REPLACE INTO wallet_balances(user_id,currency,balance) VALUES('phase7-box-user','BYT_POINTS',2500);
INSERT INTO phase7_assertions SELECT CASE WHEN COUNT(*)=4 THEN 1 ELSE 0 END FROM mystery_box_tiers;
INSERT INTO phase7_assertions SELECT CASE WHEN COUNT(*)=4 AND MIN(total)=100 AND MAX(total)=100 THEN 1 ELSE 0 END FROM (SELECT tier_key,SUM(probability_percent) total FROM mystery_box_outcomes GROUP BY tier_key);
INSERT INTO phase7_assertions SELECT CASE WHEN (SELECT price_byt_points FROM mystery_box_tiers WHERE tier_key='basic')=1000 AND (SELECT price_byt_points FROM mystery_box_tiers WHERE tier_key='plus')=2500 AND (SELECT price_byt_points FROM mystery_box_tiers WHERE tier_key='premium')=5000 AND (SELECT price_byt_points FROM mystery_box_tiers WHERE tier_key='elite')=10000 THEN 1 ELSE 0 END;
UPDATE wallet_balances SET balance=balance-1000 WHERE user_id='phase7-box-user' AND currency='BYT_POINTS' AND balance>=1000;
INSERT INTO mystery_box_openings(id,user_id,tier_key,price_byt_points,outcome_key,probability_percent,prize_tonbyt,idempotency_key) VALUES('phase7-opening','phase7-box-user','basic',1000,'small',45,70,'phase7-idem');
INSERT INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key,metadata) VALUES('phase7-box-user','TONBYT',70,'mystery_box_prize','phase7-opening','phase7-prize-idem','{"tier":"basic","outcome":"small"}');
INSERT INTO wallet_balances(user_id,currency,balance) VALUES('phase7-box-user','TONBYT',70) ON CONFLICT(user_id,currency) DO UPDATE SET balance=balance+70;
INSERT INTO phase7_assertions SELECT CASE WHEN (SELECT balance FROM wallet_balances WHERE user_id='phase7-box-user' AND currency='BYT_POINTS')=1500 THEN 1 ELSE 0 END;
INSERT INTO phase7_assertions SELECT CASE WHEN (SELECT balance FROM wallet_balances WHERE user_id='phase7-box-user' AND currency='TONBYT')=70 AND (SELECT COUNT(*) FROM mystery_box_openings WHERE idempotency_key='phase7-idem')=1 THEN 1 ELSE 0 END;
INSERT OR IGNORE INTO mystery_box_openings(id,user_id,tier_key,price_byt_points,outcome_key,probability_percent,prize_tonbyt,idempotency_key) VALUES('phase7-opening-duplicate','phase7-box-user','basic',1000,'jackpot',2,900,'phase7-idem');
INSERT OR IGNORE INTO reward_ledger(user_id,currency,amount,reward_type,source_reference,idempotency_key) VALUES('phase7-box-user','TONBYT',900,'mystery_box_prize','phase7-opening-duplicate','phase7-prize-idem');
INSERT INTO phase7_assertions SELECT CASE WHEN (SELECT COUNT(*) FROM mystery_box_openings WHERE idempotency_key='phase7-idem')=1 AND (SELECT COUNT(*) FROM reward_ledger WHERE idempotency_key='phase7-prize-idem')=1 THEN 1 ELSE 0 END;
INSERT INTO phase7_assertions SELECT CASE WHEN (SELECT enabled FROM mystery_box_tiers WHERE tier_key='basic')=0 AND (SELECT legal_reviewed FROM mystery_box_settings WHERE id='default')=0 THEN 1 ELSE 0 END;
SELECT CASE WHEN MIN(ok)=1 AND COUNT(*)=7 THEN 'PHASE7_ACCEPTANCE_OK' ELSE 'PHASE7_ACCEPTANCE_FAILED' END AS phase7_result FROM phase7_assertions;
