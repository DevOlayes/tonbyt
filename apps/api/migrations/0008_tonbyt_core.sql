CREATE TABLE IF NOT EXISTS core_cycles (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('Starter','Active','Advanced','Elite','Master','Legend / OG')),
 rate_per_cycle INTEGER NOT NULL CHECK(rate_per_cycle>0),
 activated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 completes_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('active','ready','collected')),
 collected_amount INTEGER,
 collected_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_core_one_open_cycle
 ON core_cycles(user_id) WHERE status IN ('active','ready');
CREATE INDEX IF NOT EXISTS idx_core_cycles_user_created
 ON core_cycles(user_id,created_at DESC);
