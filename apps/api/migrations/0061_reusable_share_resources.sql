-- Reusable share resources. Raw deep-link tokens are stored only as authenticated ciphertext.
ALTER TABLE referral_share_links ADD COLUMN token_ciphertext TEXT;
ALTER TABLE referral_share_links ADD COLUMN token_iv TEXT;
ALTER TABLE identity_share_links ADD COLUMN token_ciphertext TEXT;
ALTER TABLE identity_share_links ADD COLUMN token_iv TEXT;

UPDATE referral_share_links AS old
SET revoked_at=CURRENT_TIMESTAMP
WHERE old.revoked_at IS NULL
  AND EXISTS (
    SELECT 1 FROM referral_share_links AS newer
    WHERE newer.user_id=old.user_id AND newer.revoked_at IS NULL
      AND (newer.created_at>old.created_at OR (newer.created_at=old.created_at AND newer.id>old.id))
  );

UPDATE identity_share_links AS old
SET revoked_at=CURRENT_TIMESTAMP
WHERE old.revoked_at IS NULL
  AND EXISTS (
    SELECT 1 FROM identity_share_links AS newer
    WHERE newer.user_id=old.user_id
      AND newer.identity_result_id=old.identity_result_id
      AND newer.card_type=old.card_type
      AND newer.revoked_at IS NULL
      AND (newer.created_at>old.created_at OR (newer.created_at=old.created_at AND newer.id>old.id))
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_share_one_active_per_user
  ON referral_share_links(user_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_identity_share_one_active_variant
  ON identity_share_links(user_id,identity_result_id,card_type) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS share_preparations (
  id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  prepared_message_id TEXT NOT NULL,
  media_url TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id,fingerprint),
  FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_share_preparations_expiry ON share_preparations(expires_at);
