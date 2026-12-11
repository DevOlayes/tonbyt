-- Daily leaderboard snapshots keep ranking queries off the user request path.
CREATE TABLE IF NOT EXISTS leaderboard_snapshot_meta (
  id INTEGER PRIMARY KEY CHECK(id=1),
  refreshed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS leaderboard_rank_snapshots (
  board_key TEXT NOT NULL CHECK(board_key IN ('weekly_community','challenge_achievements')),
  user_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  rank INTEGER NOT NULL,
  participant_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(board_key,user_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshot_board_rank
  ON leaderboard_rank_snapshots(board_key,rank);
