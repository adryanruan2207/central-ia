import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Automatic affiliate campaign drafts reuse the same readiness gate as manual campaigns", () => {
  assert.match(worker, /async function createNextAffiliateCampaignDraft/);
  assert.match(worker, /campaign-readiness/);
  assert.match(worker, /campaign-kit/);
  assert.match(worker, /campaign_status === "ready"/);
  assert.match(worker, /automatic_affiliate_campaign_draft_completed/);
});

test("Automatic campaign drafts use spaced attempts and do not duplicate a product variation", () => {
  assert.match(worker, /160 \* 60 \* 1000/);
  assert.match(worker, /10 \* 60 \* 1000/);
  assert.match(worker, /affiliate_campaign_kit_created/);
  assert.match(worker, /no_ready_undrafted_product_for_campaign_slot/);
  assert.match(worker, /item\.product_id === product\.id && item\.platform === platform && item\.variation_index === variationIndex/);
});

test("Automatic campaign scheduler covers Instagram, TikTok and YouTube Shorts with a daily cap", () => {
  assert.match(worker, /const platforms = \["instagram", "tiktok", "youtube_shorts"\]/);
  assert.match(worker, /daily_limit: 9/);
  assert.match(worker, /per_platform_limit: 3/);
  assert.match(worker, /counts\[item\] < 3/);
  assert.match(worker, /\[1, 2, 3\]/);
  assert.match(worker, /idempotency_key: idempotencyKey/);
});

test("Automatic campaign creation saves a draft only and never publishes externally", () => {
  assert.match(worker, /published_externally: false/);
  assert.match(worker, /status: "draft_ready_for_automation"/);
  assert.match(worker, /Nenhuma publicação externa foi feita/);
});

test("Campaign copy receives the actual Awin API verification timestamp and avoids earnings guarantees", () => {
  assert.match(worker, /Comissão percentual confirmada pela API oficial Awin/);
  assert.match(worker, /não prometa recebimento nem comissão em toda venda/);
});

test("Automatic affiliate draft insert safely ignores a concurrent insert with the same deterministic ID", () => {
  const start = worker.indexOf('const publicationKey = "affiliate-draft:"');
  const end = worker.indexOf('if (Number(insertedDraft?.meta?.changes || 0) === 1)', start);
  assert.ok(start > -1 && end > start);
  const insert = worker.slice(start, end);
  assert.match(insert, /makeIdempotentId\("publication", publicationKey\)/);
  assert.match(insert, /INSERT INTO publication_queue[\s\S]*ON CONFLICT\(id\) DO NOTHING/);
});


test("The legacy direct-draft scheduler is disabled unless explicitly enabled", () => {
  assert.match(worker, /createNextAffiliateCampaignDraft\(env, now\)/);
  assert.match(worker, /if \(env\.LEGACY_AFFILIATE_DRAFTS_ENABLED === "true"\)/);
  assert.match(worker, /160 \* 60 \* 1000/);
  assert.match(worker, /campaign-readiness/);
  assert.match(worker, /campaign-kit/);
});


test("Campaign completion events are idempotent across overlapping cron executions", () => {
  assert.match(worker, /async function recordAffiliateCampaignDraftOnce/);
  assert.match(worker, /INSERT INTO activity_log \\(event, details, created_at\\)/);
  assert.match(worker, /SELECT \\?, \\?, \\? WHERE NOT EXISTS/);
  assert.match(worker, /json_extract\(details, '\$\.campaign_day'\)/);
  assert.match(worker, /json_extract\(details, '\$\.product_id'\)/);
  assert.match(worker, /json_extract\(details, '\$\.platform'\)/);
  assert.match(worker, /json_extract\(details, '\$\.variation_index'\)/);
  assert.match(worker, /duplicate_completion_event: !completionRecorded/);
  assert.match(worker, /existingCampaignKeys = new Set\(\)/);
});
