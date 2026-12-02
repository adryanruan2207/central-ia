CREATE TABLE IF NOT EXISTS awin_feed_sync_state (
  publisher_id TEXT NOT NULL,
  advertiser_id TEXT NOT NULL,
  feed_locale TEXT NOT NULL,
  last_attempt_at TEXT,
  last_success_at TEXT,
  products_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (publisher_id, advertiser_id, feed_locale)
);
CREATE INDEX IF NOT EXISTS idx_awin_feed_sync_state_attempt
  ON awin_feed_sync_state(publisher_id, feed_locale, last_attempt_at);
