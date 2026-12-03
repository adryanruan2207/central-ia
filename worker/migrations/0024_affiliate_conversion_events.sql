CREATE TABLE IF NOT EXISTS affiliate_conversion_events (
  network TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  clickref TEXT,
  tracking_link_id TEXT,
  product_id TEXT,
  publication_id TEXT,
  platform TEXT,
  advertiser_id TEXT,
  commission_status TEXT NOT NULL,
  sale_amount REAL,
  sale_currency TEXT,
  commission_amount REAL,
  commission_currency TEXT,
  paid_to_publisher INTEGER NOT NULL DEFAULT 0,
  transaction_at TEXT,
  validation_at TEXT,
  synced_at TEXT NOT NULL,
  PRIMARY KEY (network, transaction_id)
);

CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_product_platform
ON affiliate_conversion_events(product_id, platform, commission_status);

CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_clickref
ON affiliate_conversion_events(clickref);
