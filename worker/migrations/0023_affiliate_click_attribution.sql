-- Idempotent schema: safe to re-run during deployment verification.
CREATE TABLE IF NOT EXISTS affiliate_tracking_links (
  id TEXT PRIMARY KEY,
  publication_id TEXT NOT NULL UNIQUE,
  product_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_affiliate_tracking_links_product_platform
ON affiliate_tracking_links(product_id, platform);

CREATE TABLE IF NOT EXISTS affiliate_click_events (
  id TEXT PRIMARY KEY,
  tracking_link_id TEXT NOT NULL,
  clicked_at TEXT NOT NULL,
  FOREIGN KEY (tracking_link_id) REFERENCES affiliate_tracking_links(id)
);

CREATE INDEX IF NOT EXISTS idx_affiliate_click_events_link_clicked
ON affiliate_click_events(tracking_link_id, clicked_at DESC);

-- Verification workflow uses structured D1 query counts.

-- Re-run D1 verification after supporting Wrangler result field variants.

-- Verify schema with direct table and index queries.
