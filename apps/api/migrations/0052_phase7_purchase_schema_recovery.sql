-- Recover the Phase 7 purchase migration whose 0039 prefix collided with the Phase 8 migration.
-- The unique 0052 prefix ensures the purchase/unwrapping schema is applied by D1.
ALTER TABLE mystery_box_openings ADD COLUMN purchase_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_mystery_box_openings_purchase ON mystery_box_openings(purchase_id) WHERE purchase_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS mystery_box_purchases(
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 tier_key TEXT NOT NULL,
 price_byt_points INTEGER NOT NULL CHECK(price_byt_points>0),
 status TEXT NOT NULL DEFAULT 'sealed' CHECK(status IN ('sealed','opened')),
 idempotency_key TEXT NOT NULL UNIQUE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 opened_at TEXT,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(tier_key) REFERENCES mystery_box_tiers(tier_key)
);
CREATE INDEX IF NOT EXISTS idx_mystery_box_purchases_user_created ON mystery_box_purchases(user_id,created_at DESC);
