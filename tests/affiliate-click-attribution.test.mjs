import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const worker = fs.readFileSync(path.join(process.cwd(), "worker/src/index.js"), "utf8");
const migration = fs.readFileSync(path.join(process.cwd(), "worker/migrations/0023_affiliate_click_attribution.sql"), "utf8");

test("affiliate tracking migration links each publication to one product and platform", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS affiliate_tracking_links/);
  assert.match(migration, /publication_id TEXT NOT NULL UNIQUE/);
  assert.match(migration, /product_id TEXT NOT NULL/);
  assert.match(migration, /platform TEXT NOT NULL/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS affiliate_click_events/);
  assert.match(migration, /FOREIGN KEY \(tracking_link_id\) REFERENCES affiliate_tracking_links\(id\)/);
});

test("public tracked redirect validates opaque IDs and only redirects to HTTPS destinations", () => {
  const redirectStart = worker.indexOf('if (url.pathname.startsWith("/r/") && request.method === "GET")');
  const authStart = worker.indexOf('const auth = request.headers.get("Authorization") || "";');
  assert.ok(redirectStart >= 0 && redirectStart < authStart, "redirect route must be public and precede session auth");
  const redirectRoute = worker.slice(redirectStart, authStart);
  assert.match(redirectRoute, /\^\[a-f0-9\]\{48\}\$/);
  assert.match(redirectRoute, /destination\.protocol !== "https:"/);
  assert.match(redirectRoute, /INSERT INTO affiliate_click_events/);
  assert.match(redirectRoute, /Referrer-Policy/);
  assert.doesNotMatch(redirectRoute, /request\.headers\.get\(["'](?:CF-Connecting-IP|X-Forwarded-For|User-Agent)/i);
});

test("campaign kits create Awin ClickRefs and reuse the same tracked link on retries", () => {
  assert.match(worker, /parameters: \{ campaign: "mundo-util", clickref: candidateTrackingId \}/);
  assert.match(worker, /const awinCampaign =/);
  assert.match(worker, /SELECT id, product_id, platform, destination_url FROM affiliate_tracking_links WHERE publication_id/);
  assert.match(worker, /ON CONFLICT\(publication_id\) DO NOTHING/);
  assert.match(worker, /const trackingUrl = new URL\("\/r\/" \+ trackingLink\.id/);
  assert.match(worker, /affiliate_url: trackingUrl/);
  assert.match(worker, /tracking_url: trackingUrl/);
});

test("authenticated tracking summary reports measured clicks without claiming confirmed sales", () => {
  assert.match(worker, /url\.pathname === "\/affiliates\/tracking\/summary"/);
  assert.match(worker, /COUNT\(e\.id\) AS clicks/);
  assert.match(worker, /Cliques não equivalem a visitantes únicos/);
});

test("health audit includes affiliate click attribution tables", () => {
  assert.match(worker, /"affiliate_tracking_links","affiliate_click_events"/);
});
