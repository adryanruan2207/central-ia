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
    assert.ok(worker.includes("name = '" + table + "'"), "scheduled audit must check the schema entry for " + table);
  }
});


test("health diagnostics verify every column required by the affiliate products list", () => {
  const columns = ["id","name","marketplace","product_url","affiliate_url","affiliate_program_id","commission_rate","notes","status","created_at","updated_at"];
  for (const column of columns) {
    assert.ok(worker.includes('"'+column+'"'), "health endpoint must verify "+column);
  }
  assert.match(worker, /PRAGMA table_info\(affiliate_products\)/);
  assert.match(worker, /missing_product_columns/);
  assert.match(worker, /SELECT id, name, marketplace, product_url, affiliate_url, affiliate_program_id, commission_rate, notes, status, created_at, updated_at FROM affiliate_products LIMIT 1/);
});


test("auditoria periódica limita leituras do D1 a verificações de existência", () => {
  const start = worker.indexOf("async function runMinuteHealthAudit");
  const end = worker.indexOf("\nasync function notifyOwner", start);
  assert.ok(start >= 0 && end > start, "auditoria periódica deve estar delimitada");
  const audit = worker.slice(start, end);
  assert.doesNotMatch(audit, /COUNT\s*\(\s*\*\s*\)/i, "auditoria não deve contar tabelas inteiras a cada cinco minutos");
  for (const table of ["tasks", "activity_log", "supplier_leads", "affiliate_programs", "publication_queue", "chat_messages", "notifications", "system_health_checks", "awin_advertisers", "awin_feed_products", "awin_commission_groups", "awin_commission_sync_state", "awin_feed_sync_state"]) {
    assert.match(audit, new RegExp("SELECT name FROM sqlite_master WHERE type = 'table' AND name = '" + table + "' LIMIT 1"), "verificação deve consultar o esquema sem varrer os registros de " + table);
  }
  assert.match(audit, /SELECT 1 AS found FROM tasks WHERE status = 'processing'.*LIMIT 1/);
  assert.match(audit, /SELECT 1 AS found FROM tasks WHERE status = 'queued'.*LIMIT 1/);
  assert.match(audit, /SELECT 1 AS found FROM tasks WHERE status = 'failed'.*LIMIT 1/);
  assert.match(audit, /taskFlow = \{stale_processing:Boolean\(stale\),queued_over_24h:Boolean\(queued\),failed:Boolean\(failed\)\}/);
});
