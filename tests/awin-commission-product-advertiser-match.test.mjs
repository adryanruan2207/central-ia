import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf('if (url.pathname === "/integrations/awin/verify-product-commission"');
const end = worker.indexOf('if (url.pathname === "/integrations/awin/commission-groups"', start);
assert.ok(start >= 0 && end > start, "Awin product commission verification route must exist");
const route = worker.slice(start, end);

test("Awin commission verification requires the product's exact mapped advertiser", () => {
  assert.match(route, /p\.awin_advertiser_id/);
  assert.match(route, /String\(product\.awin_advertiser_id \|\| ""\) !== advertiserId/);
  assert.match(route, /não corresponde ao anunciante Awin vinculado a este produto/);
});

test("advertiser mismatch is rejected before calling Awin or updating commission", () => {
  const mismatch = route.indexOf("String(product.awin_advertiser_id || \"\") !== advertiserId");
  const upstream = route.indexOf("await fetch(endpoint.toString()");
  const update = route.indexOf("UPDATE affiliate_products SET commission_rate");
  assert.ok(mismatch >= 0 && upstream > mismatch && update > upstream);
  assert.match(route.slice(mismatch, upstream), /return json\(\{ error:/);
});
