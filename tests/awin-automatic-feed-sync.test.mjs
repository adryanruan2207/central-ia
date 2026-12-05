import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../worker/migrations/0022_awin_feed_sync_state.sql", import.meta.url), "utf8");

test("Awin product feeds are discovered automatically for active advertisers after recent commission sync", () => {
  assert.match(worker, /async function syncNextAwinProductFeed/);
  assert.match(worker, /a\.partnership_status = 'ACTIVE'/);
  assert.match(worker, /c\.last_synced_at >= \?/);
  assert.match(worker, /syncNextAwinProductFeed\(env, now\)/);
  assert.match(worker, /locale: "pt_BR"/);
  assert.match(worker, /!\/\^\[0-9\]\+\$\/.test/);
  assert.ok(worker.includes("raw.split(/\\r?\\n/)"));
});

test("Automatic Awin feed sync is limited to one advertiser per five-minute cron and retries after 24 hours", () => {
  assert.match(worker, /LIMIT 1/);
  assert.match(worker, /24 \* 60 \* 60 \* 1000/);
  assert.match(worker, /retry_after: "24h"/);
  assert.match(migration, /last_attempt_at TEXT/);
  assert.match(migration, /last_success_at TEXT/);
  assert.match(migration, /last_error TEXT/);
});

test("Automatic Awin feed sync reuses the authenticated feed importer and records results", () => {
  assert.match(worker, /central-ia\.internal\/integrations\/awin\/product-feed\/sync/);
  assert.match(worker, /"Authorization": "Bearer " \+ env\.API_TOKEN/);
  assert.match(worker, /awin_product_feed_auto_sync_success/);
  assert.match(worker, /awin_product_feed_auto_sync_failed/);
});


test("Automatic Awin feed sync accepts Data Feed API credentials without Publisher API token", () => {
  const syncStart = worker.indexOf("async function syncNextAwinProductFeed");
  const syncEnd = worker.indexOf("async function syncAwinCommissionGroups", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart, "feed sync function should exist");
  const syncFunction = worker.slice(syncStart, syncEnd);
  assert.match(syncFunction, /!env\.AWIN_API_TOKEN\s*&&\s*!env\.AWIN_DATAFEED_API_KEY/);
});


test("Data Feed mode bypasses commission cache even when Publisher API token is also configured", () => {
  const syncStart = worker.indexOf("async function syncNextAwinProductFeed");
  const syncEnd = worker.indexOf("async function syncAwinCommissionGroups", syncStart);
  const syncFunction = worker.slice(syncStart, syncEnd);
  assert.match(syncFunction, /const advertiser = env\.AWIN_API_TOKEN && !env\.AWIN_DATAFEED_API_KEY[\s\S]*?a\.partnership_status = 'ACTIVE'/);
  assert.match(syncFunction, /no_due_active_advertiser_for_datafeed/);

});

test("scheduled Awin feed sync runs with either Publisher API token or Data Feed API key", () => {
  const scheduledStart = worker.indexOf("async scheduled(event, env, ctx)");
  assert.ok(scheduledStart >= 0, "scheduled handler should exist");
  const scheduled = worker.slice(scheduledStart);
  assert.match(
    scheduled,
    /if \(\(env\.AWIN_API_TOKEN \|\| env\.AWIN_DATAFEED_API_KEY\) && env\.AWIN_PUBLISHER_ID && env\.API_TOKEN\) \{[\s\S]{0,300}syncNextAwinProductFeed\(env, now\)/,
    "the cron gate must accept either Awin credential supported by the feed importer"
  );
});
