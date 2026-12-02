import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Awin publisher tracking links use the documented Publisher Link Builder endpoint", () => {
  assert.ok(worker.includes("api.awin.com/publishers/"));
  assert.ok(worker.includes('"/linkbuilder/generate"'));
  assert.match(worker, /advertiserId: Number\(advertiserId\)/);
  assert.match(worker, /destinationUrl,/);
  assert.match(worker, /Authorization": "Bearer " \+ env\.AWIN_API_TOKEN/);
  assert.doesNotMatch(worker, /\/v1\/advertisers\/.*tracking-links/);
});

test("Awin tracking links do not consume short-link quota automatically", () => {
  const routeStart = worker.indexOf('if (url.pathname === "/integrations/awin/tracking-link"');
  const routeEnd = worker.indexOf('if (url.pathname === "/integrations/awin/summary"', routeStart);
  const route = worker.slice(routeStart, routeEnd);
  assert.doesNotMatch(route, /shorten\s*:\s*true/);
  assert.doesNotMatch(route, /shortUrl/);
});

test("Awin tracking link route distinguishes membership and rate-limit failures", () => {
  assert.match(worker, /response\.status === 403 \? "A conta não tem permissão para gerar links desse anunciante\."/);
  assert.match(worker, /response\.status === 422 \? "O Publisher não tem vínculo ativo com esse anunciante ou o destino não é permitido\."/);
  assert.match(worker, /response\.status === 429 \? "Limite de chamadas Awin atingido/);
  assert.match(worker, /response\.status === 503 \? "Serviço Awin temporariamente indisponível/);
  assert.match(worker, /response\.status === 429 \? 429 : response\.status === 503 \? 503 : 502/);
  assert.match(worker, /Retry-After/);
});
