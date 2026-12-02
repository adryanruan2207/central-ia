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
