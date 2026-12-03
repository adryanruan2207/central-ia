CREATE TABLE IF NOT EXISTS hotmart_webhook_events (
  event_id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  product_id TEXT,
  origin_sck TEXT,
  origin_src TEXT,
  origin_xcode TEXT,
  sale_amount REAL,
  sale_currency TEXT,
  event_created_at TEXT,
  received_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_hotmart_webhook_transaction
ON hotmart_webhook_events(transaction_id, received_at);

CREATE INDEX IF NOT EXISTS idx_hotmart_webhook_origin_sck
ON hotmart_webhook_events(origin_sck);

CREATE INDEX IF NOT EXISTS idx_hotmart_webhook_origin_src
ON hotmart_webhook_events(origin_src);
