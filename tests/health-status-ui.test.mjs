import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ui = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("monitor público distingue integração verificada de apenas configurada", () => {
  assert.match(ui, /data\.health_audit_fresh&&data\.components\?\.\[name\]\?'verificado'/);
  assert.match(ui, /configured\?'configurado • aguardando verificação':'não configurado'/);
  assert.match(ui, /data\.health_audit_fresh\?'auditoria recente':'auditoria ausente ou desatualizada'/);
  assert.match(ui, /data\.health_checked_at/);
});

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("health diagnostics include all Awin feed and commission schema tables", () => {
  for (const table of ["awin_advertisers","awin_feed_products","awin_commission_groups","awin_commission_sync_state","awin_feed_sync_state"]) {
    assert.ok(worker.includes('"'+table+'"'), "health endpoint must check "+table);
    assert.ok(worker.includes("FROM "+table), "scheduled audit must query "+table);
  }
});


test("health diagnostics verify every column required by the affiliate products list", () => {
  const columns = ["id","name","marketplace","product_url","affiliate_url","affiliate_program_id","commission_rate","commission_source_url","notes","status","created_at","updated_at","awin_advertiser_id","awin_feed_product_id","source_image_url","source_price","source_currency","source_availability","source_brand","source_gtin"];
  for (const column of columns) {
    assert.ok(worker.includes('"'+column+'"'), "health endpoint must verify "+column);
  }
  assert.match(worker, /PRAGMA table_info\(affiliate_products\)/);
  assert.match(worker, /missing_product_columns/);
  assert.match(worker, /SELECT id, name, marketplace, product_url, affiliate_url, affiliate_program_id, commission_rate, notes, status, created_at, updated_at FROM affiliate_products LIMIT 1/);
});

test("auditoria e monitores usam consultas limitadas em vez de COUNT(*) integral", () => {
  const auditStart = worker.indexOf("async function runMinuteHealthAudit");
  const auditEnd = worker.indexOf("\nasync function ", auditStart + 20);
  const audit = worker.slice(auditStart, auditEnd);
  assert.doesNotMatch(audit, /COUNT\(\*\)/i);
  assert.match(audit, /SELECT id FROM tasks WHERE status = 'processing'.*LIMIT 1/);
  assert.match(audit, /SELECT id FROM tasks WHERE status = 'queued'.*LIMIT 1/);
  assert.match(audit, /ok:!taskFlow\.stale_processing && !taskFlow\.queued_over_24h/);
  assert.match(worker, /SELECT id FROM publication_queue WHERE status = 'queued'.*LIMIT 1/);
  assert.match(worker, /SELECT id FROM tasks WHERE status IN \('queued', 'processing'\) LIMIT 1/);
  assert.match(worker, /SELECT id FROM publication_queue WHERE title LIKE \? LIMIT 9/);
  assert.ok(worker.includes("SELECT COUNT(*) FROM (SELECT id FROM publication_queue WHERE title LIKE ? LIMIT 9)"));
});

test("lista de produtos informa indisponibilidade por limite D1 sem mascarar a causa", () => {
  const start = worker.indexOf('if (url.pathname === "/affiliates/products" && request.method === "GET")');
  const end = worker.indexOf('if (url.pathname === "/affiliates/products" && request.method === "POST")', start);
  const route = worker.slice(start, end);
  assert.match(route, /D1_DAILY_READ_LIMIT/);
  assert.match(route, /quotaExceeded/);
  assert.match(route, /503/);
});


test("auditoria de saúde respeita intervalo de dez minutos apesar do cron de cinco minutos", () => {
  const start = worker.indexOf("async function runMinuteHealthAudit");
  const end = worker.indexOf("\nasync function ", start + 20);
  const audit = worker.slice(start, end);
  assert.match(audit, /const auditIntervalMs = 10 \* 60 \* 1000/);
  assert.match(audit, /SELECT checked_at FROM system_health_checks ORDER BY checked_at DESC LIMIT 1/);
  assert.match(audit, /reason:"health_audit_recent"/);
  assert.match(audit, /Date\.parse\(checkedAt\) - lastAuditAt < auditIntervalMs/);
});
