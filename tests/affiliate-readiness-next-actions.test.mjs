import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf('if (url.pathname === "/affiliates/campaign-readiness"');
const end = worker.indexOf('if (url.pathname.startsWith("/affiliates/products/")', start);
assert.notEqual(start, -1, "campaign-readiness route must exist");
assert.notEqual(end, -1, "product routes must follow campaign-readiness");
const route = worker.slice(start, end);

test("campaign readiness returns a concrete next action for every blocked requirement", () => {
  assert.match(route, /const nextActions = \[\.\.\.new Set\(blockers\.map\(blocker =>/);
  assert.match(route, /Atualizar a pesquisa do produto/);
  assert.match(route, /Corrigir o link original do produto/);
  assert.match(route, /Cadastrar ou gerar o link rastreável de afiliado/);
  assert.match(route, /Confirmar o percentual de comissão/);
  assert.match(route, /Informar a fonte oficial da comissão/);
  assert.match(route, /Concluir a aprovação do programa de afiliados/);
  assert.match(route, /Verificar novamente a comissão pela API oficial Awin/);
});

test("campaign readiness exposes ordered next actions without changing its safety gate", () => {
  assert.match(route, /next_actions: nextActions/);
  assert.match(route, /next_step: ready \?/);
  assert.match(route, /campaign_status: ready \? "ready" : "blocked"/);
  assert.match(route, /blockers,/);
});
