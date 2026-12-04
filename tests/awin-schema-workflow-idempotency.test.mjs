import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readMigration = (name) => readFile(new URL("../worker/migrations/" + name, import.meta.url), "utf8");

test("non-idempotent Awin ALTER migrations remain explicit and are not replayed by a deleted workflow", async () => {
  const commissionSource = await readMigration("0012_commission_source.sql");
  const mapping = await readMigration("0021_awin_affiliate_product_mapping.sql");
  assert.match(commissionSource, /ALTER TABLE affiliate_products ADD COLUMN commission_source_url TEXT/);
  for (const column of ["awin_advertiser_id", "awin_feed_product_id", "source_image_url", "source_price", "source_currency", "source_availability", "source_brand", "source_gtin"]) {
    assert.match(mapping, new RegExp("ADD COLUMN " + column));
  }
  assert.match(mapping, /CREATE UNIQUE INDEX IF NOT EXISTS idx_affiliate_products_awin_source/);
});

test("Awin advertiser, product feed, commission and feed-sync migrations define their required tables", async () => {
  const [advertisers, products, groups, feedState] = await Promise.all([
    readMigration("0018_awin_advertisers.sql"),
    readMigration("0019_awin_feed_products.sql"),
    readMigration("0020_awin_commission_groups.sql"),
    readMigration("0022_awin_feed_sync_state.sql")
  ]);
  for (const [sql, table] of [
    [advertisers, "awin_advertisers"],
    [products, "awin_feed_products"],
    [groups, "awin_commission_groups"],
    [groups, "awin_commission_sync_state"],
    [feedState, "awin_feed_sync_state"]
  ]) assert.match(sql, new RegExp("CREATE TABLE IF NOT EXISTS " + table));
});
