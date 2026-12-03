import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf('if (url.pathname === "/integrations/awin/tracking-link"');
const end = worker.indexOf('if (url.pathname === "/integrations/awin/product-feed/sync"', start);
assert.ok(start >= 0 && end > start, "Awin tracking-link route must exist");
const route = worker.slice(start, end);

test("tracking link generation requires an active cached Awin partnership", () => {
  assert.match(route, /if \(!env\.DB\)/);
  assert.match(route, /FROM awin_advertisers WHERE publisher_id = \? AND advertiser_id = \? AND partnership_status = 'ACTIVE'/);
  assert.match(route, /Geração de link bloqueada: anunciante sem parceria ACTIVE confirmada/);
});

test("inactive partnership is rejected before calling Awin Link Builder", () => {
  const check = route.indexOf("const activePartnership");
  const reject = route.indexOf("if (!activePartnership)");
  const upstream = route.indexOf("await fetch(endpoint.toString()");
  assert.ok(check >= 0 && reject > check && upstream > reject);
});
