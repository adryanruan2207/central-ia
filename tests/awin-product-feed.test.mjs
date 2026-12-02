import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../worker/migrations/0019_awin_feed_products.sql", import.meta.url), "utf8");
test("Awin publisher product feed requires an ACTIVE advertiser partnership", () => {
  assert.ok(worker.includes("partnership_status = 'ACTIVE'"));
  assert.ok(worker.includes("Feed bloqueado: anunciante sem parceria ACTIVE confirmada"));
});
test("Awin product feed uses the official Publisher Product API and Bearer token", () => {
  assert.ok(worker.includes("/awinfeeds/download/"));
  assert.ok(worker.includes('Authorization": "Bearer " + env.AWIN_API_TOKEN'));
});
test("Awin feed parser validates complete JSONL and HTTPS deep links before writing", () => {
  assert.ok(worker.includes("download incompleto; nenhum produto foi alterado"));
  assert.ok(worker.includes("aw_deep_link"));
  assert.ok(worker.includes('startsWith("https://")'));
  assert.ok(worker.includes("awin_feed_products"));
});
test("Awin feed cache is idempotent and stores product attribution fields", () => {
  assert.ok(migration.includes("PRIMARY KEY (publisher_id, advertiser_id, feed_locale, product_id)"));
  assert.ok(migration.includes("affiliate_url TEXT NOT NULL"));
  assert.ok(migration.includes("image_url TEXT"));
  assert.ok(worker.includes("ON CONFLICT(publisher_id, advertiser_id, feed_locale, product_id) DO UPDATE"));
});

test("Awin feed research snapshots preserve only real BRL prices for Brazilian ranking", () => {
  assert.match(worker, /observed_price:\s*product\.price !== null && product\.currency === "BRL" \? product\.price : null/);
  assert.match(worker, /observed_currency:\s*product\.currency/);
  assert.match(worker, /LOWER\(p\.marketplace\) <> 'awin' OR p\.source_currency = 'BRL'/);
  assert.match(worker, /Produto Awin sem preço confirmado em reais \(BRL\) no feed brasileiro/);
});
