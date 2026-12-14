-- Marketing programme: marketer access, eligible settled sales, commission ledger and manual payouts.
CREATE TABLE IF NOT EXISTS marketing_program_settings (
  id TEXT PRIMARY KEY NOT NULL CHECK(id='default'),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  intro_rate_bps INTEGER NOT NULL DEFAULT 8000 CHECK(intro_rate_bps BETWEEN 0 AND 10000),
  standard_rate_bps INTEGER NOT NULL DEFAULT 3500 CHECK(standard_rate_bps BETWEEN 0 AND 10000),
  intro_window_hours INTEGER NOT NULL DEFAULT 24 CHECK(intro_window_hours BETWEEN 1 AND 168),
  intro_window_mode TEXT CHECK(intro_window_mode IN ('marketer_activation','programme_launch')),
  programme_started_at TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(updated_by) REFERENCES admin_users(id)
);
INSERT OR IGNORE INTO marketing_program_settings(id) VALUES('default');

CREATE TABLE IF NOT EXISTS marketing_members (
  id TEXT PRIMARY KEY NOT NULL,
  telegram_id TEXT NOT NULL UNIQUE,
  user_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended')),
  added_by TEXT NOT NULL,
  activated_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(added_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_marketing_members_status ON marketing_members(status,created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_sales (
  id TEXT PRIMARY KEY NOT NULL,
  customer_user_id TEXT NOT NULL,
  marketer_user_id TEXT NOT NULL,
  feature_key TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL,
  decimals INTEGER NOT NULL CHECK(decimals BETWEEN 0 AND 12),
  external_reference TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'settled' CHECK(status IN ('settled','refunded','void')),
  settled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(customer_user_id) REFERENCES users(id),
  FOREIGN KEY(marketer_user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_marketing_sales_marketer ON marketing_sales(marketer_user_id,settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketing_sales_customer ON marketing_sales(customer_user_id,settled_at DESC);

CREATE TABLE IF NOT EXISTS marketing_commissions (
  id TEXT PRIMARY KEY NOT NULL,
  marketer_user_id TEXT NOT NULL,
  sale_id TEXT NOT NULL UNIQUE,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL,
  decimals INTEGER NOT NULL CHECK(decimals BETWEEN 0 AND 12),
  rate_bps INTEGER NOT NULL CHECK(rate_bps BETWEEN 0 AND 10000),
  commission_window TEXT NOT NULL CHECK(commission_window IN ('intro','standard')),
  status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','pending','reversed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(marketer_user_id) REFERENCES users(id),
  FOREIGN KEY(sale_id) REFERENCES marketing_sales(id)
);
CREATE INDEX IF NOT EXISTS idx_marketing_commissions_marketer ON marketing_commissions(marketer_user_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_payouts (
  id TEXT PRIMARY KEY NOT NULL,
  marketer_user_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL,
  decimals INTEGER NOT NULL CHECK(decimals BETWEEN 0 AND 12),
  destination_wallet TEXT NOT NULL,
  transaction_hash TEXT NOT NULL UNIQUE,
  paid_by TEXT NOT NULL,
  note TEXT,
  paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(marketer_user_id) REFERENCES users(id),
  FOREIGN KEY(paid_by) REFERENCES admin_users(id)
);
CREATE INDEX IF NOT EXISTS idx_marketing_payouts_marketer ON marketing_payouts(marketer_user_id,paid_at DESC);

CREATE TABLE IF NOT EXISTS marketing_payout_allocations (
  id TEXT PRIMARY KEY NOT NULL,
  payout_id TEXT NOT NULL,
  commission_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(payout_id,commission_id),
  FOREIGN KEY(payout_id) REFERENCES marketing_payouts(id),
  FOREIGN KEY(commission_id) REFERENCES marketing_commissions(id)
);
CREATE INDEX IF NOT EXISTS idx_marketing_allocations_commission ON marketing_payout_allocations(commission_id);
