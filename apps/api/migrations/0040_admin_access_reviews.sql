-- Phase 8: auditable periodic administrator access reviews.
CREATE TABLE IF NOT EXISTS admin_access_reviews (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 admin_id TEXT NOT NULL,
 reviewed_by TEXT NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('retained','follow_up_required')),
 notes TEXT NOT NULL,
 reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(admin_id) REFERENCES admin_users(id),
 FOREIGN KEY(reviewed_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_admin_access_reviews_admin_date ON admin_access_reviews(admin_id,reviewed_at DESC);
