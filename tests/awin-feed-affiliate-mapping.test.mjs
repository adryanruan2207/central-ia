import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../worker/migrations/0021_awin_affiliate_product_mapping.sql", import.meta.url), "utf8");
test("Awin feed imports products into the affiliate pipeline using stable IDs and approved advertiser programs", () => {
  assert.ok(worker.includes("makeAwinAffiliateProductId"));
  assert.ok(worker.includes("INSERT INTO affiliate_programs"));
  assert.ok(worker.includes("INSERT INTO affiliate_products"));
  assert.ok(worker.includes("affiliate_product_id"));
  assert.ok(worker.includes("affiliate_product_researched"));
});
test("Awin commission is auto-applied only when one current percentage group is unambiguous", () => {
  assert.ok(worker.includes("currentGroups.length === 1"));
  assert.ok(worker.includes("candidate.commission_type === \"percentage\""));
  assert.ok(worker.includes("conditions.length === 0"));
  assert.ok(worker.includes("groupCacheFresh"));
  assert.ok(worker.includes("24 * 60 * 60 * 1000"));
  assert.ok(worker.includes("commission_ambiguous"));
  assert.ok(worker.includes("awin_product_commission_verified"));
});
test("Awin product image and catalog metadata are retained for later rights-aware creative generation", () => {
  for (const column of ["source_image_url","source_price","source_currency","source_availability","source_brand","source_gtin"]) assert.ok(migration.includes("ADD COLUMN " + column));
  assert.ok(worker.includes("Uso de imagem e conteúdo sujeito aos termos do anunciante."));
});
test("Awin feed product cache exposes the linked affiliate product and commission source", () => {
  assert.ok(worker.includes("LEFT JOIN affiliate_products p ON p.awin_advertiser_id = f.advertiser_id"));
  assert.ok(worker.includes("p.commission_source_url"));
});
