import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const schemaWorkflow = await readFile(new URL("../.github/workflows/apply-awin-advertisers-schema.yml", import.meta.url), "utf8");
const manualWorkflow = await readFile(new URL("../.github/workflows/apply-d1-migrations-manual.yml", import.meta.url), "utf8");

test("Awin schema workflow detects mapping columns before replaying non-idempotent ALTER migrations", () => {
  assert.ok(schemaWorkflow.includes('PRAGMA table_info(affiliate_products)'));
  assert.ok(schemaWorkflow.includes('migrations/0012_commission_source.sql'));
  assert.ok(schemaWorkflow.includes('Migration 0012 já aplicada'));
  assert.ok(schemaWorkflow.includes('Migration 0021 já aplicada'));
  assert.ok(schemaWorkflow.includes('migrations/0022_awin_feed_sync_state.sql'));
});

test("Awin schema workflow verifies all commercial product columns and feed tables after migrations", () => {
  for (const column of [
    "id", "name", "marketplace", "product_url", "affiliate_url", "affiliate_program_id",
    "commission_rate", "commission_source_url", "notes", "status", "created_at", "updated_at",
    "awin_advertiser_id", "awin_feed_product_id", "source_image_url", "source_price",
    "source_currency", "source_availability", "source_brand", "source_gtin"
  ]) {
    assert.ok(schemaWorkflow.includes(column), "workflow must verify " + column);
  }
  for (const table of [
    "awin_advertisers", "awin_feed_products", "awin_commission_groups",
    "awin_commission_sync_state", "awin_feed_sync_state"
  ]) {
    assert.ok(schemaWorkflow.includes(table), "workflow must verify " + table);
  }
  assert.match(schemaWorkflow, /sqlite_master/);
  assert.match(schemaWorkflow, /Schema comercial Awin validado/);
  assert.match(schemaWorkflow, /0012_commission_source\.sql/);
});

test("Generic D1 migration workflow remains manual and does not race the dedicated Awin schema workflow", () => {
  assert.ok(manualWorkflow.includes("workflow_dispatch:"));
  assert.ok(!manualWorkflow.includes("\n  push:"));
});
