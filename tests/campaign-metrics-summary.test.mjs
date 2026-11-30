import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const html = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");

test("campaign dashboard summarizes only persisted API records", () => {
  assert.match(html, /id="campaign-metrics-summary"/);
  assert.match(html, /function renderCampaignMetricsSummary\(rows\)/);
  assert.match(html, /Array\.isArray\(data\.campaigns\)\?data\.campaigns:\[\]/);
  assert.match(html, /Consolidação dos '\+rows\.length\+' registros mais recentes/);
  assert.match(html, /const ctr=total\.impressions\?total\.clicks\/total\.impressions\*100:0/);
  assert.match(html, /const roas=total\.spend>0\?total\.revenue\/total\.spend:null/);
});

test("campaign summary labels revenue and spend as reported values, not net profit", () => {
  assert.match(html, /Receita informada/);
  assert.match(html, /Gasto informado/);
  assert.match(html, /não representam lucro líquido/);
});
