CREATE TABLE IF NOT EXISTS awin_commission_groups (
  publisher_id TEXT NOT NULL,
  advertiser_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  group_code TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT '',
  commission_type TEXT NOT NULL CHECK (commission_type IN ('percentage','fix')),
  percentage REAL,
  amount REAL,
  currency TEXT,
  rates_start TEXT,
  rates_end TEXT,
  conditions_json TEXT NOT NULL DEFAULT '[]',
  is_current INTEGER NOT NULL DEFAULT 1,
  last_synced_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (publisher_id, advertiser_id, group_id)
);
CREATE INDEX IF NOT EXISTS idx_awin_commission_groups_current
  ON awin_commission_groups(publisher_id, advertiser_id, is_current);
CREATE TABLE IF NOT EXISTS awin_commission_sync_state (
  publisher_id TEXT NOT NULL,
  advertiser_id TEXT NOT NULL,
  advertiser_name TEXT NOT NULL DEFAULT '',
  last_synced_at TEXT,
  last_attempt_at TEXT,
  group_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  PRIMARY KEY (publisher_id, advertiser_id)
);
CREATE INDEX IF NOT EXISTS idx_awin_commission_sync_due
  ON awin_commission_sync_state(publisher_id, last_synced_at);
