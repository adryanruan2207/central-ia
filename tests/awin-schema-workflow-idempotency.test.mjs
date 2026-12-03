import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const schemaWorkflow = await readFile(new URL("../.github/workflows/apply-awin-advertisers-schema.yml", import.meta.url), "utf8");
const manualWorkflow = await readFile(new URL("../.github/workflows/apply-d1-migrations-manual.yml", import.meta.url), "utf8");
test("Awin schema workflow detects mapping columns before replaying the non-idempotent ALTER migration", () => {
  assert.ok(schemaWorkflow.includes('PRAGMA table_info(affiliate_products)'));
  assert.ok(schemaWorkflow.includes('migrations/0012_commission_source.sql'));
  assert.ok(schemaWorkflow.includes('Migration 0012 já aplicada'));
  assert.ok(schemaWorkflow.includes('Migration 0021 já aplicada'));
  assert.ok(schemaWorkflow.includes('migrations/0022_awin_feed_sync_state.sql'));
});
test("Generic D1 migration workflow remains manual and does not race the dedicated Awin schema workflow", () => {
  assert.ok(manualWorkflow.includes("workflow_dispatch:"));
  assert.ok(!manualWorkflow.includes("\n  push:"));
});
