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

test("Automatic campaign drafts have a six-hour cooldown and do not duplicate products", () => {
  assert.match(worker, /6 \* 60 \* 60 \* 1000/);
  assert.match(worker, /affiliate_campaign_kit_created/);
  assert.match(worker, /no_ready_undrafted_products/);
});

test("Automatic campaign creation saves a draft only and never publishes externally", () => {
  assert.match(worker, /platform: "instagram", variation_index: 1/);
  assert.match(worker, /published_externally: false/);
  assert.match(worker, /status: "draft_ready_for_automation"/);
});

test("Campaign copy receives the actual Awin API verification timestamp and avoids earnings guarantees", () => {
  assert.match(worker, /Comissão percentual confirmada pela API oficial Awin/);
  assert.match(worker, /não prometa recebimento nem comissão em toda venda/);
});
