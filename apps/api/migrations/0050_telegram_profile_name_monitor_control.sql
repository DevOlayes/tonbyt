-- Owner-controlled Telegram profile-name monitoring. Safe default: disabled.
INSERT OR IGNORE INTO admin_platform_controls(control_key,enabled,description) VALUES
 ('telegram_profile_name_monitor_enabled',0,'Scheduled checks for previously rewarded Telegram profile-name tasks and any associated reward recovery. Disabled by default; no monitoring or reversals run until the owner enables it.');
