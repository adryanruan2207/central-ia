import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf("const commissionVerificationCutoff = new Date(Date.parse(now)");
const end = worker.indexOf("const rankedProducts =", start);
assert.ok(start >= 0 && end > start, "autonomous affiliate selection query must exist");
const selection = worker.slice(start, end);

test("autonomous affiliate drafts require a fresh official Awin commission verification", () => {
  assert.match(selection, /LOWER\(a\.name\) LIKE '%awin%'/);
  assert.match(selection, /v\.event = 'awin_product_commission_verified'/);
  assert.match(selection, /json_valid\(v\.details\)/);
  assert.match(selection, /json_extract\(v\.details, '\$\.product_id'\) = p\.id/);
  assert.match(selection, /CAST\(json_extract\(v\.details, '\$\.commission_rate'\) AS REAL\) = p\.commission_rate/);
  assert.match(selection, /v\.created_at >= \? AND v\.created_at <= \?/);
  assert.match(selection, /\.bind\(String\(env\.AWIN_PUBLISHER_ID \|\| ""\), commissionVerificationCutoff, now\)\.all\(\)/);
});

test("unverified products, inactive partnerships, and mismatched advertisers cannot enter autonomous draft ranking", () => {
  assert.match(selection, /AND LOWER\(a\.name\) LIKE '%awin%'/);
  assert.match(selection, /p\.awin_advertiser_id IS NOT NULL AND p\.awin_feed_product_id IS NOT NULL/);
  assert.match(selection, /aa\.publisher_id = \? AND aa\.advertiser_id = p\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(selection, /json_extract\(v\.details, '\$\.advertiser_id'\) = p\.awin_advertiser_id/);
  assert.ok(selection.indexOf("AND EXISTS (SELECT 1 FROM activity_log v") < selection.indexOf(").bind(String(env.AWIN_PUBLISHER_ID || \"\"), commissionVerificationCutoff, now).all()"));
});

const promotionStart = worker.indexOf("const promotedProducts = await env.DB.prepare(");
const promotionEnd = worker.indexOf("const campaignDay =", promotionStart);
assert.ok(promotionStart >= 0 && promotionEnd > promotionStart, "automatic ready promotion query must exist");
const promotion = worker.slice(promotionStart, promotionEnd);

test("automatic ready promotion uses the fresh commission, active partnership, and exact advertiser binding", () => {
  assert.match(promotion, /LOWER\(name\) LIKE '%awin%'/);
  assert.match(promotion, /v\.event = 'awin_product_commission_verified'/);
  assert.match(promotion, /json_extract\(v\.details, '\$\.product_id'\) = affiliate_products\.id/);
  assert.match(promotion, /json_extract\(v\.details, '\$\.advertiser_id'\) = affiliate_products\.awin_advertiser_id/);
  assert.match(promotion, /CAST\(json_extract\(v\.details, '\$\.commission_rate'\) AS REAL\) = affiliate_products\.commission_rate/);
  assert.match(promotion, /v\.created_at >= \? AND v\.created_at <= \?/);
  assert.match(promotion, /awin_advertiser_id IS NOT NULL AND awin_feed_product_id IS NOT NULL/);
  assert.match(promotion, /aa\.publisher_id = \? AND aa\.advertiser_id = affiliate_products\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(promotion, /\.bind\(now, String\(env\.AWIN_PUBLISHER_ID \|\| ""\), commissionVerificationCutoff, now\)\.run\(\)/);
});
