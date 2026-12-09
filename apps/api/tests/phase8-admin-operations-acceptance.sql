-- Phase 8 SQL acceptance: platform controls, immutable history, risk review and support disputes.
CREATE TABLE IF NOT EXISTS phase8_assertions(ok INTEGER NOT NULL);
DELETE FROM phase8_assertions;
INSERT OR IGNORE INTO admin_users(id,email,password_hash,role) VALUES('phase8-admin','phase8@example.test','test-hash','owner');
INSERT OR IGNORE INTO users(id,telegram_id,first_name) VALUES('phase8-user','990000000081','Phase Eight Tester');

INSERT INTO phase8_assertions SELECT CASE WHEN COUNT(*)=8 THEN 1 ELSE 0 END FROM admin_platform_controls;
INSERT INTO phase8_assertions SELECT CASE WHEN (SELECT enabled FROM admin_platform_controls WHERE control_key='platform_paused')=0 AND (SELECT MIN(enabled) FROM admin_platform_controls WHERE control_key NOT IN ('platform_paused','telegram_profile_name_monitor_enabled'))=1 AND (SELECT enabled FROM admin_platform_controls WHERE control_key='telegram_profile_name_monitor_enabled')=0 THEN 1 ELSE 0 END;

UPDATE admin_platform_controls SET enabled=1,updated_by='phase8-admin',updated_at=CURRENT_TIMESTAMP WHERE control_key='platform_paused';
INSERT INTO admin_config_history(admin_id,config_key,previous_value,new_value,reason) VALUES('phase8-admin','platform_paused','0','1','Acceptance test emergency pause release');
INSERT INTO admin_audit_log(admin_id,action,resource_type,resource_id) VALUES('phase8-admin','platform.control.update','platform_control','platform_paused');
INSERT INTO phase8_assertions SELECT CASE WHEN (SELECT enabled FROM admin_platform_controls WHERE control_key='platform_paused')=1 AND (SELECT COUNT(*) FROM admin_config_history WHERE config_key='platform_paused')=1 AND (SELECT COUNT(*) FROM admin_audit_log WHERE resource_id='platform_paused')=1 THEN 1 ELSE 0 END;

INSERT INTO admin_risk_reviews(id,subject_type,subject_id,reason,created_by) VALUES('phase8-risk-1','user','phase8-user','Acceptance test risk review','phase8-admin');
INSERT OR IGNORE INTO admin_risk_reviews(id,subject_type,subject_id,reason,created_by) VALUES('phase8-risk-duplicate','user','phase8-user','Duplicate acceptance review','phase8-admin');
INSERT INTO phase8_assertions SELECT CASE WHEN COUNT(*)=1 THEN 1 ELSE 0 END FROM admin_risk_reviews WHERE subject_type='user' AND subject_id='phase8-user' AND status='open';
UPDATE admin_risk_reviews SET status='cleared',resolution='Reviewed and cleared in acceptance test',resolved_by='phase8-admin',resolved_at=CURRENT_TIMESTAMP WHERE id='phase8-risk-1' AND status='open';
INSERT INTO phase8_assertions SELECT CASE WHEN status='cleared' AND resolved_by='phase8-admin' AND resolved_at IS NOT NULL THEN 1 ELSE 0 END FROM admin_risk_reviews WHERE id='phase8-risk-1';

INSERT INTO admin_support_cases(id,user_id,category,subject,description) VALUES('phase8-case-1','phase8-user','reward','Reward discrepancy','Acceptance test support dispute description');
UPDATE admin_support_cases SET status='in_progress',assigned_to='phase8-admin',updated_at=CURRENT_TIMESTAMP WHERE id='phase8-case-1' AND status='open';
UPDATE admin_support_cases SET status='resolved',resolution='Resolved during acceptance test',resolved_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id='phase8-case-1' AND status='in_progress';
INSERT INTO phase8_assertions SELECT CASE WHEN status='resolved' AND assigned_to='phase8-admin' AND resolved_at IS NOT NULL THEN 1 ELSE 0 END FROM admin_support_cases WHERE id='phase8-case-1';

INSERT INTO phase8_assertions SELECT CASE WHEN COUNT(*)=6 THEN 1 ELSE 0 END FROM admin_platform_controls WHERE control_key IN ('core_enabled','checkins_enabled','tasks_enabled','referrals_enabled','mystery_vaults_enabled','notifications_enabled');
INSERT INTO admin_access_reviews(id,admin_id,reviewed_by,decision,notes) VALUES('phase8-access-review-1','phase8-admin','phase8-admin','retained','Acceptance access review confirms role remains appropriate');
INSERT INTO phase8_assertions SELECT CASE WHEN COUNT(*)=1 THEN 1 ELSE 0 END FROM admin_access_reviews WHERE admin_id='phase8-admin' AND decision='retained';

INSERT INTO admin_notification_campaigns(id,title,message,created_by) VALUES('phase8-campaign-1','Acceptance notice','This is an acceptance-only campaign draft.','phase8-admin');
INSERT INTO admin_notification_deliveries(id,campaign_id,user_id,telegram_id,status,error) VALUES('phase8-delivery-1','phase8-campaign-1','phase8-user','990000000081','sent',NULL);
UPDATE admin_notification_campaigns SET status='completed',delivered_count=1,completed_at=CURRENT_TIMESTAMP WHERE id='phase8-campaign-1';
INSERT INTO phase8_assertions SELECT CASE WHEN status='completed' AND delivered_count=1 AND (SELECT COUNT(*) FROM admin_notification_deliveries WHERE campaign_id='phase8-campaign-1' AND status='sent')=1 THEN 1 ELSE 0 END FROM admin_notification_campaigns WHERE id='phase8-campaign-1';

INSERT INTO admin_risk_signals(id,signal_key,signal_type,subject_type,subject_id,severity,details) VALUES('phase8-signal-1','phase8-signal-key','repeated_rejected_tasks','user','phase8-user','medium','Acceptance-only review signal');
UPDATE admin_risk_signals SET status='reviewed',reviewed_by='phase8-admin',reviewed_at=CURRENT_TIMESTAMP,review_notes='Reviewed; no automatic penalty applied' WHERE id='phase8-signal-1' AND status='open';
INSERT INTO phase8_assertions SELECT CASE WHEN status='reviewed' AND reviewed_by='phase8-admin' AND reviewed_at IS NOT NULL THEN 1 ELSE 0 END FROM admin_risk_signals WHERE id='phase8-signal-1';

SELECT rowid AS assertion_number,ok FROM phase8_assertions ORDER BY rowid;
SELECT CASE WHEN COUNT(*)=10 AND MIN(ok)=1 THEN 'PHASE8_ACCEPTANCE_OK' ELSE 'PHASE8_ACCEPTANCE_FAILED' END AS phase8_result FROM phase8_assertions;
CREATE TABLE IF NOT EXISTS phase8_assert_guard(ok INTEGER NOT NULL CHECK(ok=1));
DELETE FROM phase8_assert_guard;
INSERT INTO phase8_assert_guard SELECT CASE WHEN COUNT(*)=10 AND MIN(ok)=1 THEN 1 ELSE 0 END FROM phase8_assertions;
