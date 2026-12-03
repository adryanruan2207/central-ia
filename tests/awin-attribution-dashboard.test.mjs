import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("Awin attribution dashboard exposes separate status, totals, rows and disclosure regions", () => {
  assert.match(html, /id="awin-attribution-panel"/);
  assert.match(html, /id="awin-attribution-status"/);
  assert.match(html, /id="awin-attribution-totals"/);
  assert.match(html, /id="awin-attribution-rows"/);
  assert.match(html, /id="awin-attribution-note"/);
});

test("Awin attribution dashboard reads authenticated click and conversion summaries", () => {
  assert.match(html, /async function loadAwinCampaignAttribution\(\)/);
  assert.match(html, /\/affiliates\/tracking\/summary\?limit=200/);
  assert.match(html, /\/affiliates\/tracking\/conversions\?limit=200/);
  assert.match(html, /'Authorization':'Bearer '\+sessionToken/);
});

test("Awin attribution dashboard separates currencies and does not imply bank settlement", () => {
  assert.match(html, /paid_commission/);
  assert.match(html, /paidToPublisher=true/);
  assert.match(html, /Moedas não são somadas entre si/);
  assert.match(html, /não confirmação bancária/);
});

test("Awin attribution dashboard refreshes automatically with the existing panels", () => {
  assert.match(html, /loadAwinCampaignAttribution\(\)/);
  assert.match(html, /Promise\.allSettled\(\[loadAutomationStatus\(\),loadAwinFinanceSummary\(\),loadAwinCampaignAttribution\(\)/);
});
