import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const readinessStart = worker.indexOf('if (url.pathname === "/affiliates/campaign-readiness"');
const readinessEnd = worker.indexOf('if (url.pathname.startsWith("/affiliates/products/")', readinessStart);
const kitStart = worker.indexOf('if (url.pathname === "/affiliates/campaign-kit"');
const kitEnd = worker.indexOf('if (url.pathname === "/affiliates/campaign-kits"', kitStart);
assert.ok(readinessStart >= 0 && readinessEnd > readinessStart);
assert.ok(kitStart >= 0 && kitEnd > kitStart);
const readiness = worker.slice(readinessStart, readinessEnd);
const kit = worker.slice(kitStart, kitEnd);

test("Awin campaign readiness requires the exact feed product and an active partnership for this publisher", () => {
  assert.match(readiness, /p\.awin_advertiser_id, p\.awin_feed_product_id/);
  assert.match(readiness, /aa\.publisher_id = \? AND aa\.advertiser_id = p\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(readiness, /\.bind\(String\(env\.AWIN_PUBLISHER_ID \|\| ""\)\)\.all\(\)/);
  assert.match(readiness, /Produto Awin sem vínculo verificável com anunciante e ID do feed/);
  assert.match(readiness, /Parceria ACTIVE do anunciante Awin não confirmada para este publisher/);
  assert.match(readiness, /p\.source_image_url/);
  assert.match(readiness, /Produto Awin sem imagem HTTPS de origem oficial no feed/);
});

test("Awin commission verification must identify the same advertiser mapped to the product", () => {
  assert.match(readiness, /awinCommissionVerification\?\.advertiser_id \|\| ""\) === String\(item\.awin_advertiser_id\)/);
  assert.match(readiness, /awinAdvertiserMatched && awinPartnershipActive/);
  assert.match(readiness, /Registro de comissão Awin não corresponde ao anunciante vinculado ao produto/);
});

test("direct campaign-kit requests enforce the same Awin advertiser and partnership checks", () => {
  assert.match(kit, /p\.awin_advertiser_id, p\.awin_feed_product_id/);
  assert.match(kit, /aa\.publisher_id = \? AND aa\.advertiser_id = p\.awin_advertiser_id AND aa\.partnership_status = 'ACTIVE'/);
  assert.match(kit, /awinAdvertiserMatched && awinPartnershipActive/);
  assert.match(kit, /p\.source_image_url/);
  assert.match(kit, /Produto Awin sem imagem HTTPS de origem oficial no feed/);
  const blocker = kit.indexOf("if (blockers.length) return json");
  const ai = kit.indexOf("env.AI.run");
  assert.ok(blocker >= 0 && ai > blocker);
});
