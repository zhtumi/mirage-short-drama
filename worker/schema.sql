CREATE TABLE IF NOT EXISTS kv_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  member_no TEXT UNIQUE,
  expires_at TEXT,
  joined_at TEXT NOT NULL,
  patron_message TEXT NOT NULL DEFAULT '',
  tickets INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'member',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_label TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, created_at);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  external_id TEXT UNIQUE,
  user_id TEXT,
  email TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 30,
  amount_cny REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CNY',
  status TEXT NOT NULL DEFAULT 'confirmed',
  label TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS redeem_codes (
  code TEXT PRIMARY KEY,
  grant_type TEXT NOT NULL DEFAULT 'membership',
  tier_id TEXT NOT NULL,
  volume_id TEXT,
  volume_label TEXT,
  ticket_count INTEGER NOT NULL DEFAULT 0,
  duration_days INTEGER NOT NULL DEFAULT 30,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  redeemed_by_user_id TEXT,
  redeemed_by_email TEXT,
  redeemed_at TEXT
);

CREATE TABLE IF NOT EXISTS user_volumes (
  user_id TEXT NOT NULL,
  volume_id TEXT NOT NULL,
  volume_label TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'redeem-card',
  code TEXT,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, volume_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_products (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  author TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  member_no TEXT,
  date TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  option_id TEXT NOT NULL,
  voted_at TEXT NOT NULL,
  PRIMARY KEY (poll_id, user_id)
);

CREATE TABLE IF NOT EXISTS patrons (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  member_no TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tier TEXT NOT NULL,
  months INTEGER NOT NULL DEFAULT 1,
  since TEXT NOT NULL,
  message TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coffees (
  id TEXT PRIMARY KEY,
  order_id TEXT UNIQUE,
  name TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  provider TEXT NOT NULL DEFAULT 'weidian',
  date TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
