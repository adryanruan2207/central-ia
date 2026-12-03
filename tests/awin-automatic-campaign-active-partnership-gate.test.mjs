import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const promotionStart = worker.indexOf("const promotedProducts = await env.DB.prepare(");
const promotionEnd = worker.indexOf("if (Number(promotedProducts", promotionStart);
const eligibleStart = worker.indexOf("const eligibleRows = await env.DB.prepare(", promotionEnd);
const eligibleEnd = worker.indexOf("const rankedProducts", eligibleStart);
assert.ok(promotionStart >= 0 && promotionEnd > promotionStart);
assert.ok(eligibleStart > promotionEnd && eligibleEnd > eligibleStart);
const promotion = worker.slice(promotionStart, promotionEnd);
const eligible = worker.slice(eligibleStart, eligibleEnd);

test("scheduled Awin auto-ready promotion requires feed IDs, active publisher partnership, and matching commission advertiser", () => {
  assert.match(promotion, /awin_advertiser_id IS NOT NULL AND awin_feed_product_id IS NOT NULL/);
  assert.match(promotion, /source_image_url LIKE 'https:\/\/%'/);
  assert.match(promotion, /aa\.publisher_id = \? AND aa\.advertiser_id = affiliate_products\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(promotion, /json_extract\(v\.details, '\$\.advertiser_id'\) = affiliate_products\.awin_advertiser_id/);
  assert.match(promotion, /\.bind\(now, String\(env\.AWIN_PUBLISHER_ID \|\| ""\), commissionVerificationCutoff, now\)\.run\(\)/);
});

test("scheduled automatic campaign selection repeats the same exact advertiser and active partnership gate", () => {
  assert.match(eligible, /p\.awin_advertiser_id, p\.awin_feed_product_id/);
  assert.match(eligible, /p\.source_image_url/);
  assert.match(eligible, /p\.source_image_url LIKE 'https:\/\/%'/);
  assert.match(eligible, /aa\.publisher_id = \? AND aa\.advertiser_id = p\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(eligible, /json_extract\(v\.details, '\$\.advertiser_id'\) = p\.awin_advertiser_id/);
  assert.match(worker, /A URL da imagem é uma referência de origem, não uma autorização de uso/);
  assert.match(eligible, /\.bind\(String\(env\.AWIN_PUBLISHER_ID \|\| ""\), commissionVerificationCutoff, now\)\.all\(\)/);
});
