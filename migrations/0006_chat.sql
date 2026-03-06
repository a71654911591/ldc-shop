PRAGMA foreign_keys = ON;

-- Chat messages (游客与管理员的私信)
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id TEXT NOT NULL,
  sender TEXT NOT NULL,  -- 'guest' | 'admin'
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS chat_guest_created_idx ON chat_messages(guest_id, created_at);

-- Conversations summary (最近活跃会话加速查询)
CREATE TABLE IF NOT EXISTS chat_conversations (
  guest_id TEXT PRIMARY KEY,
  last_message TEXT NOT NULL DEFAULT '',
  last_sender TEXT NOT NULL DEFAULT 'guest',
  last_message_at INTEGER NOT NULL,
  unread_admin INTEGER NOT NULL DEFAULT 0,
  unread_guest INTEGER NOT NULL DEFAULT 0
);
