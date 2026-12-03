import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf('if (url.pathname === "/marketing/video-script"');
const end = worker.indexOf('if (url.pathname === "/affiliates/evaluate"', start);
assert.ok(start >= 0 && end > start, "video-script route must exist");
const route = worker.slice(start, end);

test("video script endpoint labels its result as a script, never as a rendered or published video", () => {
  assert.match(route, /production_status:\s*"roteiro_criado"/);
  assert.match(route, /Ainda não renderiza o arquivo de vídeo nem publica em redes sociais/);
  assert.doesNotMatch(route, /INSERT INTO publication_queue|UPDATE publication_queue/);
});

test("video script generation requires fact validation and blocks invented product claims", () => {
  assert.match(route, /fact_check_required:\s*true/);
  assert.match(route, /FATOS FORNECIDOS/);
  assert.match(route, /ALEGAÇÕES A VALIDAR/);
  assert.match(route, /\[CONFIRMAR FATO\]/);
  assert.match(route, /Não invente avaliações, depoimentos, números de vendas/);
});

test("video script preserves affiliate disclosure and a pre-publication checklist", () => {
  assert.match(route, /affiliate_disclosure_required:\s*affiliateDisclosureRequired/);
  assert.match(route, /Identificar claramente a publicidade e o link comissionado/);
  assert.match(route, /Confirmar comissão, elegibilidade e regras oficiais do programa/);
  assert.match(route, /Não inserir link nem alegar vínculo de afiliado sem confirmação/);
});
