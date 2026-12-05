-- TON Connect authentication challenges and verified wallet ownership.
CREATE TABLE IF NOT EXISTS ton_proof_nonces (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 payload_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL,
 consumed_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_ton_proof_nonce_user ON ton_proof_nonces(user_id,expires_at,consumed_at);
CREATE TABLE IF NOT EXISTS ton_wallet_connections (
 user_id TEXT PRIMARY KEY NOT NULL,
 wallet_address TEXT NOT NULL UNIQUE,
 network TEXT NOT NULL,
 app_name TEXT NOT NULL,
 verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
