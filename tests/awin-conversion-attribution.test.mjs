import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../worker/migrations/0024_affiliate_conversion_events.sql", import.meta.url), "utf8");
const schemaWorkflow = readFileSync(new URL("../.github/workflows/apply-affiliate-click-schema.yml", import.meta.url), "utf8");
const syncStart = worker.indexOf("async function syncAwinTransactionSnapshot");
const syncEnd = worker.indexOf("async function runMinuteHealthAudit", syncStart);
const sync = worker.slice(syncStart, syncEnd);
const campaignStart = worker.indexOf('if (url.pathname === "/affiliates/campaign-kit"');
const campaignEnd = worker.indexOf('if (url.pathname === "/affiliates/', campaignStart + 10);
const campaign = worker.slice(campaignStart, campaignEnd > campaignStart ? campaignEnd : campaignStart + 20000);

test("conversion schema stores only attribution and accounting fields with network transaction idempotency", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS affiliate_conversion_events/);
  assert.match(migration, /PRIMARY KEY \(network, transaction_id\)/);
  assert.match(migration, /clickref TEXT/);
  assert.match(migration, /product_id TEXT/);
  assert.match(migration, /commission_status TEXT NOT NULL/);
  assert.match(migration, /paid_to_publisher INTEGER NOT NULL DEFAULT 0/);
  assert.match(migration, /idx_affiliate_conversion_product_platform/);
  assert.match(migration, /idx_affiliate_conversion_clickref/);
  assert.doesNotMatch(migration, /customer|email|phone|ip_address|user_agent/i);
});

test("Awin campaign links use a unique lowercase ClickRef through the official Link Builder API", () => {
  assert.match(campaign, /api\.awin\.com\/publishers/);
  assert.match(campaign, /linkbuilder\/generate/);
  assert.match(campaign, /parameters: \{ campaign: "mundo-util", clickref: candidateTrackingId \}/);
  assert.match(campaign, /affiliateDestinationUrl = payload\.url/);
  assert.match(campaign, /ON CONFLICT\(publication_id\) DO NOTHING/);
  assert.match(campaign, /SELECT id, product_id, platform, destination_url FROM affiliate_tracking_links WHERE publication_id/);
  assert.match(campaign, /\[trackingUrl, item\.affiliate_url, trackingLink\.destination_url\]\.includes/);
});

test("Awin sync maps only matching 48-character ClickRefs to known tracked campaigns", () => {
  assert.match(sync, /item\.clickRefs\?\.clickRef \?\? item\.clickRef/);
  assert.match(sync, /\^\[a-f0-9\]\{48\}\$/);
  assert.match(sync, /FROM affiliate_tracking_links WHERE id = \? LIMIT 1/);
  assert.match(sync, /INSERT INTO affiliate_conversion_events/);
  assert.match(sync, /ON CONFLICT\(network, transaction_id\) DO UPDATE/);
  assert.match(sync, /paid_to_publisher/);
  assert.match(sync, /mapped_conversion_count/);
});

test("conversion reporting separates pending, approved, and paid commission values", () => {
  assert.match(worker, /url\.pathname === "\/affiliates\/tracking\/conversions"/);
  assert.match(worker, /pending_commission/);
  assert.match(worker, /approved_unpaid_commission/);
  assert.match(worker, /paid_commission/);
  assert.match(worker, /paidToPublisher=true/);
});

test("D1 schema workflow applies and verifies conversion attribution migration", () => {
  assert.match(schemaWorkflow, /worker\/migrations\/0024_affiliate_conversion_events\.sql/);
  assert.match(schemaWorkflow, /--file=migrations\/0024_affiliate_conversion_events\.sql/);
  assert.match(schemaWorkflow, /SELECT network, transaction_id, clickref/);
});

test("health audit checks the attributed conversion table", () => {
  assert.match(worker, /affiliate_conversion_events_table/);
});
