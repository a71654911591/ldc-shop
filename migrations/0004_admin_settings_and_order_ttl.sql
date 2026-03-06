PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admin_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS order_ttl_overrides (
  order_id TEXT PRIMARY KEY,
  ttl_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

