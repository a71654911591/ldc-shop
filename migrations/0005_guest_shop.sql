PRAGMA foreign_keys = ON;

-- Guests (游客用户)
CREATE TABLE IF NOT EXISTS guests (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  ip TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  last_checkin_date TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS guests_fingerprint_uniq ON guests(fingerprint);
CREATE INDEX IF NOT EXISTS guests_ip_idx ON guests(ip);

-- Checkins (签到记录)
CREATE TABLE IF NOT EXISTS checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  checkin_date TEXT NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS checkins_guest_date_uniq ON checkins(guest_id, checkin_date);
CREATE INDEX IF NOT EXISTS checkins_guest_idx ON checkins(guest_id, created_at);

-- Add product_type and fixed_link to products
ALTER TABLE products ADD COLUMN product_type TEXT NOT NULL DEFAULT 'account';
ALTER TABLE products ADD COLUMN fixed_link TEXT;

-- Add email, admin_status, admin_note to orders
ALTER TABLE orders ADD COLUMN email TEXT;
ALTER TABLE orders ADD COLUMN admin_status TEXT;
ALTER TABLE orders ADD COLUMN admin_note TEXT;
