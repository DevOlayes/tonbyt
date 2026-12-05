-- Enforce one live Auto-Claim pass per user, including concurrent purchase requests.
CREATE UNIQUE INDEX IF NOT EXISTS idx_core_one_active_auto_claim
 ON core_auto_claims(user_id) WHERE status='active';
