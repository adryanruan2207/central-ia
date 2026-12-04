import test from "node:test";
import assert from "node:assert/strict";
import { selectAwinStandardFeed, parseAwinFeedListCsv } from "../worker/src/awin-standard-feed.js";

const feed = (overrides = {}) => ({
  advertiserId: "123", advertiserName: "Loja Brasil", membershipStatus: "active",
  format: "awin", language: "pt_BR", productCount: 250,
  lastImported: "2026-12-01T00:00:00Z",
  downloadUrl: "https://productdata.awin.com/datafeed/download/apikey/secret",
  ...overrides
});

test("seleciona apenas feed CSV em português de anunciante com parceria ativa", () => {
  const selected = selectAwinStandardFeed([
    feed({ advertiserId: "999" }),
    feed({ advertiserId: "123", membershipStatus: "application_pending" }),
    feed({ advertiserId: "123", format: "google" }),
    feed({ advertiserId: "123" })
  ], ["123"], "pt_BR");
  assert.equal(selected.advertiserId, "123");
  assert.equal(selected.downloadUrl.includes("secret"), true);
});

test("não seleciona feed de domínio não oficial, sem produtos ou de outro idioma", () => {
  const selected = selectAwinStandardFeed([
    feed({ downloadUrl: "https://evil.example/datafeed/download/apikey/x" }),
    feed({ productCount: 0 }),
    feed({ language: "en_GB" })
  ], ["123"], "pt_BR");
  assert.equal(selected, null);
});

test("prefere o feed atualizado há mais tempo para sincronização incremental", () => {
  const selected = selectAwinStandardFeed([
    feed({ advertiserId: "123", lastImported: "2026-12-03T00:00:00Z" }),
    feed({ advertiserId: "456", advertiserName: "Outra Loja", lastImported: "2026-11-20T00:00:00Z" })
  ], ["123", "456"], "pt_BR");
  assert.equal(selected.advertiserId, "456");
});

test("lista CSV rejeita URLs que não pertencem ao host oficial", () => {
  const csv = [
    "Advertiser ID,Advertiser Name,Membership Status,Datafeed Format,Feed ID,Language,No of products,URL",
    "123,Loja Brasil,active,Awin,99,Portuguese,250,https://productdata.awin.com/datafeed/download/apikey/key",
    "456,Falso,active,Awin,100,Portuguese,100,https://evil.example/datafeed/download/apikey/key"
  ].join("\n");
  const rows = parseAwinFeedListCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].advertiserId, "123");
});

test("aceita feed sem coluna de status quando o anunciante consta como ACTIVE no banco", () => {
  const selected = selectAwinStandardFeed([feed({ membershipStatus: "" })], ["123"], "pt_BR");
  assert.equal(selected.advertiserId, "123");
});
