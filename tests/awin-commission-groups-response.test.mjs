import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Awin commission group parser accepts current plural and legacy singular response fields", () => {
  assert.match(worker, /function getAwinCommissionGroups\(payload\)/);
  assert.match(worker, /Array\.isArray\(payload\?\.commissionGroups\)\) return payload\.commissionGroups/);
  assert.match(worker, /Array\.isArray\(payload\?\.commissionGroup\)\) return payload\.commissionGroup/);
  assert.equal((worker.match(/getAwinCommissionGroups\(payload\)/g) || []).length, 3);
});

test("both Awin commission endpoints use the compatible response parser", () => {
  assert.equal((worker.match(/const groups = getAwinCommissionGroups\(payload\);/g) || []).length, 2);
  assert.match(worker, /const group = groups\.find\(item => String\(item\.groupId \?\? ""\) === commissionGroupId\)/);
});


test("Awin advertiser partnerships route reads official partnership statuses without mutating approvals", () => {
  assert.match(worker, /url\.pathname === "\/integrations\/awin\/advertisers"/);
  assert.match(worker, /https:\/\/api\.awin\.com\/v1\/publishers\//);
  assert.match(worker, /Array\.isArray\(payload\.results\)/);
  assert.match(worker, /partnership\.status/);
  assert.match(worker, /awin_advertiser_partnerships_synced/);
  assert.match(worker, /não envia candidaturas, não aceita convites e não altera aprovações/);
});


test("Awin partnerships route validates numeric IDs and safe HTTPS logos", () => {
  assert.ok(worker.includes('/^[0-9]+$/.test(String(env.AWIN_PUBLISHER_ID || ""))'));
  assert.ok(worker.includes('item.logoUrl.startsWith("https://")'));
});

test("Awin partnerships route follows official pagination and reports incomplete results", () => {
  assert.match(worker, /endpoint\.searchParams\.set\("limit", String\(pageLimit\)\)/);
  assert.match(worker, /endpoint\.searchParams\.set\("offset", String\(offset\)\)/);
  assert.match(worker, /payload\.total/);
  assert.match(worker, /const truncated = total !== null && normalizedAdvertisers\.length < total/);
  assert.match(worker, /pagesFetched >= 11/);
  assert.match(worker, /requestedStatuses\.join\(","\)/);
});

test("Awin advertiser partnership sync is scheduled, idempotent, and persists by stable advertiser ID", () => {
  assert.match(worker, /async function syncAwinAdvertiserPartnerships\(env, nowIso\)/);
  assert.match(worker, /ON CONFLICT\(publisher_id, advertiser_id\) DO UPDATE/);
  assert.match(worker, /awin_advertiser_partnerships_auto_sync_success/);
  assert.match(worker, /syncAwinAdvertiserPartnerships\(env, now\)/);
  assert.match(worker, /\/integrations\/awin\/advertisers\/cache/);
  assert.match(worker, /truncated/);
});

test("Awin tracking links use the documented Publisher Link Builder API, not the advertiser API", () => {
  assert.ok(worker.includes("api.awin.com/publishers/") && worker.includes('"/linkbuilder/generate"'));
  assert.match(worker, /advertiserId: Number\(advertiserId\)/);
  assert.match(worker, /destinationUrl,/);
  assert.match(worker, /Awin Publisher Link Builder API/);
  assert.doesNotMatch(worker, /\/v1\/advertisers\/.*\/tracking-links/);
});
