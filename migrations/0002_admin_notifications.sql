PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admin_notification_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  event_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  sent_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_notification_outbox_event_key_uniq
  ON admin_notification_outbox(event_key);

CREATE INDEX IF NOT EXISTS admin_notification_outbox_status_retry_idx
  ON admin_notification_outbox(status, next_retry_at, created_at);

CREATE TABLE IF NOT EXISTS stock_alert_state (
  product_id TEXT PRIMARY KEY,
  is_alerting INTEGER NOT NULL DEFAULT 0,
  alert_round INTEGER NOT NULL DEFAULT 0,
  last_available INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
