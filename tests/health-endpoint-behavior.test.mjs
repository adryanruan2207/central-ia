import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/src/index.js";

const requiredTables = [
  "tasks", "activity_log", "affiliate_products", "supplier_leads",
  "affiliate_programs", "publication_queue", "chat_messages", "notifications",
  "system_health_checks", "commerce_accounts", "advertiser_leads",
  "awin_advertisers", "awin_feed_products", "awin_commission_groups",
  "awin_commission_sync_state", "awin_feed_sync_state",
  "affiliate_tracking_links", "affiliate_click_events",
  "affiliate_conversion_events"
];

const requiredProductColumns = [
  "id", "name", "marketplace", "product_url", "affiliate_url",
  "affiliate_program_id", "commission_rate", "commission_source_url",
  "notes", "status", "created_at", "updated_at", "awin_advertiser_id",
  "awin_feed_product_id", "source_image_url", "source_price",
  "source_currency", "source_availability", "source_brand", "source_gtin"
];

function makeDatabase({ catalogError = null } = {}) {
  const calls = [];
  const db = {
    calls,
    prepare(sql) {
      calls.push(sql);
      return {
        async first() {
          if (sql === "SELECT 1 AS ok") return { ok: 1 };
          if (sql.startsWith("SELECT checked_at, status, details FROM system_health_checks")) return null;
          throw new Error("Consulta first inesperada: " + sql);
        },
        async all() {
          if (sql.includes("FROM sqlite_master")) {
            if (catalogError) throw new Error(catalogError);
            return { results: requiredTables.map(name => ({ name, type: "table" })) };
          }
          if (sql === "PRAGMA table_info(affiliate_products)") {
            return { results: requiredProductColumns.map(name => ({ name })) };
          }
          throw new Error("Consulta all inesperada: " + sql);
        }
      };
    }
  };
  return db;
}

async function requestHealth(DB) {
  return worker.fetch(new Request("https://central-ia.test/health"), { DB });
}

test("/health reconhece esquema válido usando resposta D1 no formato results", async () => {
  const DB = makeDatabase();
  const response = await requestHealth(DB);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.database.ok, true);
  assert.equal(body.database.catalog_ok, true);
  assert.equal(body.database.schema_ready, true);
  assert.equal(body.components.database, true);
  assert.deepEqual(body.database.missing_product_columns, []);
  assert.equal(body.error, undefined);
  assert.equal(DB.calls.filter(sql => sql.includes("FROM sqlite_master")).length, 1);
  assert.equal(DB.calls.some(sql => sql.includes("SELECT 1 FROM tasks")), false);
});

test("/health não declara banco pronto quando a leitura do catálogo falha", async () => {
  const DB = makeDatabase({ catalogError: "D1 daily read quota exceeded" });
  const response = await requestHealth(DB);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.database.ok, true);
  assert.equal(body.database.catalog_ok, false);
  assert.equal(body.database.schema_ready, false);
  assert.equal(body.database.catalog_error, "D1 daily read quota exceeded");
  assert.equal(body.components.database, false);
  assert.equal(body.health_checked_at, null);
  assert.equal(body.database.product_columns_error, "Verificação adiada porque o catálogo SQLite não pôde ser consultado.");
  assert.equal(DB.calls.some(sql => sql === "PRAGMA table_info(affiliate_products)"), false);
  assert.equal(DB.calls.some(sql => sql.startsWith("SELECT checked_at, status, details")), false);
});
