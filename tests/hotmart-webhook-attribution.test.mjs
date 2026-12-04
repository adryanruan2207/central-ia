import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../worker/migrations/0025_hotmart_webhook_attribution.sql", import.meta.url), "utf8");

test("Hotmart purchase webhook requires the official Hottok header", () => {
  for (const value of [
    'url.pathname === "/webhooks/hotmart/purchase"',
    "X-HOTMART-HOTTOK", "HOTMART_WEBHOOK_HOTTOK", "Webhook não autorizado"
  ]) assert.ok(worker.includes(value), "webhook must include " + value);
});

test("Hotmart webhook stores attribution fields without buyer personal data", () => {
  for (const value of ["purchase.transaction", "origin.sck", "origin.src", "origin.xcode", "hotmart_webhook_events"]) {
    assert.ok(worker.includes(value), "webhook must include " + value);
  }
  assert.doesNotMatch(migration, /buyer_email|buyer_name|buyer_phone|document|address/i);
});

test("Hotmart webhook validates payload size and event shape and deduplicates event IDs", () => {
  assert.ok(worker.includes("65536"));
  assert.ok(worker.includes("PURCHASE_"));
  assert.ok(worker.includes("ON CONFLICT(event_id) DO UPDATE"));
  assert.ok(migration.includes("event_id TEXT PRIMARY KEY"));
});

test("Hotmart webhook migration defines the required event fields and lookup indexes", () => {
  for (const value of [
    "CREATE TABLE IF NOT EXISTS hotmart_webhook_events",
    "idx_hotmart_webhook_transaction", "idx_hotmart_webhook_origin_sck", "idx_hotmart_webhook_origin_src"
  ]) assert.ok(migration.includes(value), "migration must include " + value);
});
