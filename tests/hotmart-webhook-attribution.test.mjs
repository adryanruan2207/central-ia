import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../worker/migrations/0025_hotmart_webhook_attribution.sql", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/apply-affiliate-click-schema.yml", import.meta.url), "utf8");

test("Hotmart purchase webhook requires the official Hottok header", () => {
  assert.match(worker, /url\.pathname === "\/webhooks\/hotmart\/purchase"/);
  assert.match(worker, /X-HOTMART-HOTTOK/);
  assert.match(worker, /HOTMART_WEBHOOK_HOTTOK/);
  assert.match(worker, /Webhook não autorizado/);
});

test("Hotmart webhook stores attribution fields without buyer personal data", () => {
  assert.match(worker, /purchase\.transaction/);
  assert.match(worker, /origin\.sck/);
  assert.match(worker, /origin\.src/);
  assert.match(worker, /origin\.xcode/);
  assert.match(worker, /hotmart_webhook_events/);
  assert.doesNotMatch(migration, /buyer_email|buyer_name|buyer_phone|document|address/i);
});

test("Hotmart webhook validates payload size and event shape and deduplicates event IDs", () => {
  assert.match(worker, /65536/);
  assert.match(worker, /PURCHASE_/);
  assert.match(worker, /ON CONFLICT\(event_id\) DO UPDATE/);
  assert.match(migration, /event_id TEXT PRIMARY KEY/);
});

test("D1 workflow applies and verifies Hotmart webhook attribution schema", () => {
  assert.match(workflow, /0025_hotmart_webhook_attribution\.sql/);
  assert.match(workflow, /hotmart_webhook_events LIMIT 0/);
  assert.match(workflow, /idx_hotmart_webhook_origin_sck/);
});
