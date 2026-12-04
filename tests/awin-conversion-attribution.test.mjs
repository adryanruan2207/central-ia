import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../worker/migrations/0024_affiliate_conversion_events.sql", import.meta.url), "utf8");
const syncStart = worker.indexOf("async function syncAwinTransactionSnapshot");
const syncEnd = worker.indexOf("async function runMinuteHealthAudit", syncStart);
const sync = worker.slice(syncStart, syncEnd);
const campaignStart = worker.indexOf('if (url.pathname === "/affiliates/campaign-kit"');
const campaignEnd = worker.indexOf('if (url.pathname === "/affiliates/', campaignStart + 10);
const campaign = worker.slice(campaignStart, campaignEnd > campaignStart ? campaignEnd : campaignStart + 20000);

test("conversion schema stores only attribution and accounting fields with network transaction idempotency", () => {
  for (const value of [
    "CREATE TABLE IF NOT EXISTS affiliate_conversion_events",
    "PRIMARY KEY (network, transaction_id)",
    "clickref TEXT", "product_id TEXT", "commission_status TEXT NOT NULL",
    "paid_to_publisher INTEGER NOT NULL DEFAULT 0",
    "idx_affiliate_conversion_product_platform", "idx_affiliate_conversion_clickref"
  ]) assert.ok(migration.includes(value), "migration must include " + value);
  assert.doesNotMatch(migration, /customer|email|phone|ip_address|user_agent/i);
});

test("Awin campaign links use a unique lowercase ClickRef through the official Link Builder API", () => {
  for (const value of [
    "api.awin.com/publishers", "linkbuilder/generate",
    'parameters: { campaign: "mundo-util", clickref: candidateTrackingId }',
    "affiliateDestinationUrl = payload.url", "ON CONFLICT(publication_id) DO NOTHING",
    "SELECT id, product_id, platform, destination_url FROM affiliate_tracking_links WHERE publication_id",
    "[trackingUrl, item.affiliate_url, trackingLink.destination_url].includes"
  ]) assert.ok(campaign.includes(value), "campaign implementation must include " + value);
});

test("Awin sync maps only matching 48-character ClickRefs to known tracked campaigns", () => {
  for (const value of [
    "item.clickRefs?.clickRef ?? item.clickRef", "^[a-f0-9]{48}$",
    "FROM affiliate_tracking_links WHERE id = ? LIMIT 1",
    "INSERT INTO affiliate_conversion_events", "ON CONFLICT(network, transaction_id) DO UPDATE",
    "paid_to_publisher", "mapped_conversion_count"
  ]) assert.ok(sync.includes(value), "sync implementation must include " + value);
});

test("conversion reporting separates pending, approved, and paid commission values", () => {
  for (const value of [
    'url.pathname === "/affiliates/tracking/conversions"',
    "pending_commission", "approved_unpaid_commission", "paid_commission", "paidToPublisher=true"
  ]) assert.ok(worker.includes(value), "reporting must include " + value);
});

test("health audit checks the attributed conversion table", () => {
  assert.ok(worker.includes("affiliate_conversion_events_table"));
});
