import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf("const campaignDay = getBrazilianContentDateKey(new Date(now));");
const end = worker.indexOf("// Processa no máximo uma tarefa segura por ciclo", start);
assert.ok(start >= 0 && end > start, "daily autonomous campaign cycle must exist");
const cycle = worker.slice(start, end);

test("autonomous affiliate content is capped at nine drafts per São Paulo calendar day", () => {
  assert.match(cycle, /WHERE title LIKE \? LIMIT 9/);
  assert.match(cycle, /campaignDraftsToday < 9/);
  assert.match(cycle, /getBrazilianContentDateKey/);
  assert.match(cycle, /SELECT COUNT\(\*\) FROM \(SELECT id FROM publication_queue WHERE title LIKE \? LIMIT 9\)\) < 9/);
  assert.ok(cycle.includes("scheduled_at, status, created_at, updated_at) SELECT ?, ?, ?, ?, ?, ?, 'draft'"));
});

test("nine daily drafts are distributed three times each across TikTok, Instagram Reels, and YouTube Shorts", () => {
  assert.match(cycle, /\{ id: "tiktok", channel: "tiktok", label: "TikTok" \}/);
  assert.match(cycle, /\{ id: "instagram", channel: "instagram", label: "Instagram Reels" \}/);
  assert.match(cycle, /\{ id: "youtube_shorts", channel: "youtube", label: "YouTube Shorts" \}/);
  assert.match(cycle, /const platform = platforms\[campaignDraftsToday % 3\]/);
  assert.ok(cycle.includes("const variationIndex = Math.floor(campaignDraftsToday / 3) + 1"));
});

test("the automated cycle creates internal drafts only; it does not claim to render or publish videos", () => {
  assert.match(cycle, /status: "draft"/);
  assert.match(cycle, /getNextContentSlot/);
  assert.ok(cycle.includes("scheduled_at, status, created_at, updated_at) SELECT ?, ?, ?, ?, ?, ?, 'draft'"));
  assert.doesNotMatch(cycle, /published_at|external_post_id|publishVideoTo|uploadVideoTo/);
});
