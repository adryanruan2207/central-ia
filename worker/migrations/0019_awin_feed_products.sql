CREATE TABLE IF NOT EXISTS awin_feed_products (
  publisher_id TEXT NOT NULL, advertiser_id TEXT NOT NULL, feed_locale TEXT NOT NULL, product_id TEXT NOT NULL,
  title TEXT NOT NULL, description TEXT, product_url TEXT NOT NULL, affiliate_url TEXT NOT NULL, image_url TEXT,
  price REAL, currency TEXT, availability TEXT, brand TEXT, gtin TEXT, synced_at TEXT NOT NULL,
  PRIMARY KEY (publisher_id, advertiser_id, feed_locale, product_id)
);
CREATE INDEX IF NOT EXISTS idx_awin_feed_products_advertiser ON awin_feed_products(publisher_id, advertiser_id, feed_locale);
CREATE INDEX IF NOT EXISTS idx_awin_feed_products_title ON awin_feed_products(title);
