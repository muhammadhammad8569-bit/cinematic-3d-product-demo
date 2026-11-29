CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  email_status TEXT NOT NULL DEFAULT 'pending',
  crm_status TEXT NOT NULL DEFAULT 'pending'
);
--> statement-breakpoint

CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX rate_limits_expiry ON rate_limits (expires_at);
--> statement-breakpoint

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  email TEXT NOT NULL,
  quote TEXT NOT NULL,
  checkout_id TEXT UNIQUE,
  checkout_url TEXT,
  created_at TEXT NOT NULL,
  mail_status TEXT NOT NULL DEFAULT 'pending'
);
--> statement-breakpoint
