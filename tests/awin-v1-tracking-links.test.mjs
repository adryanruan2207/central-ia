import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Awin tracking link integration uses the current v1 endpoint and publisher ID", () => {
  assert.match(worker, /https:\/\/api\.awin\.com\/v1\/advertisers\//);
  assert.match(worker, /tracking-links/);
  assert.match(worker, /JSON\.stringify\(\{ destinationUrl, publisherId: String\(env\.AWIN_PUBLISHER_ID\) \}\)/);
  assert.match(worker, /Authorization": "Bearer " \+ env\.AWIN_API_TOKEN/);
  assert.doesNotMatch(worker, /\/linkbuilder\/generate/);
});

test("Awin tracking links do not consume short-link quota automatically", () => {
  const routeStart = worker.indexOf('if (url.pathname === "/integrations/awin/tracking-link"');
  const routeEnd = worker.indexOf('if (url.pathname === "/integrations/awin/summary"', routeStart);
  const route = worker.slice(routeStart, routeEnd);
  assert.match(route, /Não solicitar link curto automaticamente/);
  assert.doesNotMatch(route, /shorten\s*:\s*true/);
});

test("Awin tracking link route distinguishes membership and rate-limit failures", () => {
  assert.match(worker, /response\.status === 403 \? "Seu usuário não tem acesso à conta do anunciante ou precisa de permissão Viewer \(ou superior\)\."/);
  assert.match(worker, /response\.status === 422 \? "O Publisher não tem vínculo ativo com esse anunciante ou o destino não é permitido\."/);
  assert.match(worker, /response\.status === 429 \? "Limite de chamadas Awin atingido/);
  assert.match(worker, /response\.status === 503 \? "Serviço Awin temporariamente indisponível/);
  assert.match(worker, /response\.status === 429 \? 429 : response\.status === 503 \? 503 : 502/);
  assert.match(worker, /Retry-After/);
});
