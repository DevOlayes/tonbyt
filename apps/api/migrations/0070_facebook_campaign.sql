CREATE TABLE IF NOT EXISTS facebook_campaign_accounts (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('personal','page')),
  external_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  encrypted_access_token TEXT NOT NULL,
  token_iv TEXT NOT NULL,
  token_expires_at TEXT,
  connected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(owner_admin_id,account_type,external_id)
);
CREATE TABLE IF NOT EXISTS facebook_campaign_pages (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES facebook_campaign_accounts(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL UNIQUE,
  page_name TEXT NOT NULL,
  category TEXT,
  tasks_json TEXT NOT NULL DEFAULT '[]',
  encrypted_access_token TEXT NOT NULL,
  token_iv TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(account_id,page_id)
);
CREATE TABLE IF NOT EXISTS facebook_campaign_oauth_states (
  state TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_oauth_expiry ON facebook_campaign_oauth_states(expires_at);
CREATE TABLE IF NOT EXISTS facebook_campaign_groups (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Uncategorized',
  member_count INTEGER,
  promotion_status TEXT NOT NULL DEFAULT 'unknown' CHECK (promotion_status IN ('permitted','approval_required','unknown','prohibited')),
  posting_identity TEXT NOT NULL DEFAULT 'profile' CHECK (posting_identity IN ('profile','page')),
  notes TEXT,
  last_verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(owner_admin_id,url)
);
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_groups_owner ON facebook_campaign_groups(owner_admin_id,name);
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_groups_eligibility ON facebook_campaign_groups(owner_admin_id,promotion_status);
CREATE TABLE IF NOT EXISTS facebook_campaign_assets (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp','image/gif')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 1500000),
  alt_text TEXT,
  analysis_text TEXT,
  content BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_assets_owner ON facebook_campaign_assets(owner_admin_id,created_at DESC);
CREATE TABLE IF NOT EXISTS facebook_campaign_templates (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  links_json TEXT NOT NULL DEFAULT '[]',
  tone TEXT NOT NULL DEFAULT 'Natural',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS facebook_campaigns (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  objective TEXT NOT NULL DEFAULT '',
  source_text TEXT NOT NULL DEFAULT '',
  template_ids_json TEXT NOT NULL DEFAULT '[]',
  asset_ids_json TEXT NOT NULL DEFAULT '[]',
  source_links_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','ready','active','paused','completed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_facebook_campaigns_owner ON facebook_campaigns(owner_admin_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS facebook_campaign_variants (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES facebook_campaigns(id) ON DELETE CASCADE,
  variant_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  cta TEXT,
  link_url TEXT,
  asset_id TEXT,
  angle TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(campaign_id,variant_number)
);
CREATE TABLE IF NOT EXISTS facebook_campaign_destinations (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES facebook_campaigns(id) ON DELETE CASCADE,
  destination_type TEXT NOT NULL CHECK (destination_type IN ('group','page')),
  group_id TEXT REFERENCES facebook_campaign_groups(id) ON DELETE RESTRICT,
  page_id TEXT REFERENCES facebook_campaign_pages(page_id) ON DELETE RESTRICT,
  variant_id TEXT NOT NULL REFERENCES facebook_campaign_variants(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','scheduled','published','failed','skipped')),
  scheduled_for TEXT,
  published_at TEXT,
  external_post_id TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((destination_type='group' AND group_id IS NOT NULL AND page_id IS NULL) OR (destination_type='page' AND page_id IS NOT NULL AND group_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_facebook_campaign_dest_group ON facebook_campaign_destinations(campaign_id,group_id) WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_facebook_campaign_dest_page ON facebook_campaign_destinations(campaign_id,page_id) WHERE page_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_dest_schedule ON facebook_campaign_destinations(status,scheduled_for);
CREATE TABLE IF NOT EXISTS facebook_campaign_events (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES facebook_campaigns(id) ON DELETE CASCADE,
  destination_id TEXT REFERENCES facebook_campaign_destinations(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_facebook_campaign_events_campaign ON facebook_campaign_events(campaign_id,event_type,created_at DESC);
