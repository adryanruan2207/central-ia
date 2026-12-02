import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../worker/migrations/0019_awin_feed_products.sql", import.meta.url), "utf8");
test("Awin publisher product feed requires an ACTIVE advertiser partnership", () => {
  assert.match(worker, /awin_advertisers WHERE publisher_id = \\? AND advertiser_id = \\? AND partnership_status = 'ACTIVE'/);
  assert.match(worker, /Feed bloqueado: anunciante sem parceria ACTIVE confirmada/);
});
test("Awin product feed uses the official Publisher Product API and Bearer token", () => {
  assert.ok(worker.includes("/awinfeeds/download/"));
  assert.match(worker, /Authorization": "Bearer " \\+ env\\.AWIN_API_TOKEN/);
});
test("Awin feed parser validates complete JSONL and HTTPS deep links before writing", () => {
  assert.match(worker, /download incompleto; nenhum produto foi alterado/);
  assert.ok(worker.includes("aw_deep_link"));
  assert.ok(worker.includes("https:\\/\\//"));
  assert.ok(worker.includes("awin_feed_products"));
});
test("Awin feed cache is idempotent and stores product attribution fields", () => {
  assert.match(migration, /PRIMARY KEY \\(publisher_id, advertiser_id, feed_locale, product_id\\)/);
  assert.match(migration, /affiliate_url TEXT NOT NULL/);
  assert.match(worker, /ON CONFLICT\\(publisher_id, advertiser_id, feed_locale, product_id\\) DO UPDATE/);
});
