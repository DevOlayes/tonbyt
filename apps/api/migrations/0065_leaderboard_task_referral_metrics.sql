ALTER TABLE leaderboard_rank_snapshots ADD COLUMN tasks_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE leaderboard_rank_snapshots ADD COLUMN referrals_count INTEGER NOT NULL DEFAULT 0;
