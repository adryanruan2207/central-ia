CREATE TABLE IF NOT EXISTS advertiser_leads (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT '',
  brand_name TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_url TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  campaign_type TEXT NOT NULL DEFAULT '',
  estimated_budget REAL,
  status TEXT NOT NULL DEFAULT 'researching' CHECK (status IN ('researching','qualified','proposal_ready','proposal_sent','negotiating','contracted','lost')),
  source_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_advertiser_leads_status_updated
  ON advertiser_leads(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_advertiser_leads_brand
  ON advertiser_leads(brand_name, company_name);
