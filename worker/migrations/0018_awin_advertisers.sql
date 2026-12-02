CREATE TABLE IF NOT EXISTS awin_advertisers (
  publisher_id TEXT NOT NULL,
  advertiser_id TEXT NOT NULL,
  advertiser_name TEXT NOT NULL,
  partnership_status TEXT NOT NULL,
  status_updated_at TEXT,
  logo_url TEXT,
  last_synced_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (publisher_id, advertiser_id)
);
CREATE INDEX IF NOT EXISTS idx_awin_advertisers_status
  ON awin_advertisers(publisher_id, partnership_status);
CREATE INDEX IF NOT EXISTS idx_awin_advertisers_name
  ON awin_advertisers(advertiser_name);
