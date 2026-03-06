PRAGMA foreign_keys = ON;

-- Products
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description_md TEXT,
  description_html TEXT,
  image_url TEXT,
  price_cents INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS products_active_sort_idx
  ON products(is_active, sort_order, created_at);

-- Cards (stock)
CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  card_key TEXT NOT NULL,
  is_used INTEGER NOT NULL DEFAULT 0,
  reserved_order_id TEXT,
  reserved_at INTEGER,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS cards_product_available_idx
  ON cards(product_id, is_used, reserved_at);

CREATE INDEX IF NOT EXISTS cards_reserved_order_idx
  ON cards(reserved_order_id);

CREATE UNIQUE INDEX IF NOT EXISTS cards_product_key_uniq
  ON cards(product_id, card_key);

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  order_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  payment_attempt_id TEXT NOT NULL,
  trade_no TEXT,
  card_keys TEXT,
  created_at INTEGER NOT NULL,
  paid_at INTEGER,
  delivered_at INTEGER,
  cancelled_at INTEGER
);

CREATE INDEX IF NOT EXISTS orders_user_created_idx
  ON orders(user_id, created_at);

CREATE INDEX IF NOT EXISTS orders_status_created_idx
  ON orders(status, created_at);

CREATE INDEX IF NOT EXISTS orders_payment_attempt_idx
  ON orders(payment_attempt_id);
