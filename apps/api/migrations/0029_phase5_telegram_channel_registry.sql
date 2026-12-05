-- Track channel chats where the TONBYT bot has administrator access, including private channels.
CREATE TABLE IF NOT EXISTS telegram_channel_chats (
 chat_id TEXT PRIMARY KEY NOT NULL,
 username TEXT,
 title TEXT,
 bot_status TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
