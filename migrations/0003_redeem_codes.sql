PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS redeem_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  expires_at INTEGER,
  note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS redeem_codes_active_expiry_idx
  ON redeem_codes(is_active, expires_at);

CREATE TABLE IF NOT EXISTS redeem_units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code_id INTEGER NOT NULL REFERENCES redeem_codes(id) ON DELETE CASCADE,
  unit_text TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  claimed_by_user_id TEXT,
  claimed_by_username TEXT,
  claimed_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS redeem_units_code_available_idx
  ON redeem_units(code_id, claimed_at, sort_order, id);

CREATE INDEX IF NOT EXISTS redeem_units_claim_user_idx
  ON redeem_units(claimed_by_user_id, claimed_at);

CREATE UNIQUE INDEX IF NOT EXISTS redeem_units_code_user_uniq
  ON redeem_units(code_id, claimed_by_user_id)
  WHERE claimed_by_user_id IS NOT NULL;
