ALTER TABLE affiliate_products ADD COLUMN awin_advertiser_id TEXT;
ALTER TABLE affiliate_products ADD COLUMN awin_feed_product_id TEXT;
ALTER TABLE affiliate_products ADD COLUMN source_image_url TEXT;
ALTER TABLE affiliate_products ADD COLUMN source_price REAL;
ALTER TABLE affiliate_products ADD COLUMN source_currency TEXT;
ALTER TABLE affiliate_products ADD COLUMN source_availability TEXT;
ALTER TABLE affiliate_products ADD COLUMN source_brand TEXT;
ALTER TABLE affiliate_products ADD COLUMN source_gtin TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_affiliate_products_awin_source
  ON affiliate_products(awin_advertiser_id, awin_feed_product_id)
  WHERE awin_advertiser_id IS NOT NULL AND awin_feed_product_id IS NOT NULL;
