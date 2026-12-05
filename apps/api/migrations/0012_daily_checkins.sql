CREATE TABLE IF NOT EXISTS checkin_state (
 user_id TEXT PRIMARY KEY NOT NULL,
 current_streak INTEGER NOT NULL DEFAULT 0 CHECK(current_streak>=0),
 last_checkin_date TEXT,
 grace_days INTEGER NOT NULL DEFAULT 0 CHECK(grace_days BETWEEN 0 AND 1),
 successes_since_grace INTEGER NOT NULL DEFAULT 0 CHECK(successes_since_grace>=0),
 version INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS daily_checkins (
 id TEXT PRIMARY KEY NOT NULL DEFAULT(lower(hex(randomblob(16)))),
 user_id TEXT NOT NULL,
 checkin_date TEXT NOT NULL,
 streak_day INTEGER NOT NULL CHECK(streak_day>0),
 schedule_day INTEGER NOT NULL CHECK(schedule_day BETWEEN 1 AND 7),
 tonbyt_reward INTEGER NOT NULL CHECK(tonbyt_reward>=0),
 byt_points_reward INTEGER NOT NULL CHECK(byt_points_reward>=0),
 milestone_tonbyt INTEGER NOT NULL DEFAULT 0 CHECK(milestone_tonbyt>=0),
 milestone_byt_points INTEGER NOT NULL DEFAULT 0 CHECK(milestone_byt_points>=0),
 grace_day_used INTEGER NOT NULL DEFAULT 0 CHECK(grace_day_used IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,checkin_date),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date ON daily_checkins(user_id,checkin_date DESC);
