-- Phase 8: owner-authored operational notification campaigns and per-recipient delivery audit.
CREATE TABLE IF NOT EXISTS admin_notification_campaigns (
 id TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL,
 message TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sending','completed','completed_with_errors','failed')),
 created_by TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 dispatched_at TEXT,
 completed_at TEXT,
 delivered_count INTEGER NOT NULL DEFAULT 0,
 failed_count INTEGER NOT NULL DEFAULT 0,
 FOREIGN KEY(created_by) REFERENCES admin_users(id)
);
CREATE TABLE IF NOT EXISTS admin_notification_deliveries (
 id TEXT PRIMARY KEY NOT NULL,
 campaign_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 telegram_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('sent','failed')),
 error TEXT,
 sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(campaign_id,user_id),
 FOREIGN KEY(campaign_id) REFERENCES admin_notification_campaigns(id),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_notification_campaigns_created ON admin_notification_campaigns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_notification_deliveries_campaign ON admin_notification_deliveries(campaign_id,status);
