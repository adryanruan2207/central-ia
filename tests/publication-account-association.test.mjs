import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const migration = fs.readFileSync(path.join(root, "worker", "migrations", "0014_publication_account_association.sql"), "utf8");
const worker = fs.readFileSync(path.join(root, "worker", "src", "index.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("publication account migration adds a nullable foreign key and lookup index without destructive changes", () => {
  assert.match(migration, /ALTER TABLE publication_queue\s+ADD COLUMN commerce_account_id TEXT REFERENCES commerce_accounts\(id\) ON DELETE SET NULL/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_publication_queue_commerce_account\s+ON publication_queue\(commerce_account_id\)/i);
  assert.doesNotMatch(migration, /\bDROP\s+(TABLE|COLUMN|INDEX|DATABASE)\b|\bTRUNCATE\s+TABLE\b/i);
});

test("publication API remains compatible before the optional account migration is applied", () => {
  assert.match(worker, /SELECT commerce_account_id FROM publication_queue LIMIT 0/);
  assert.match(worker, /accountColumnReady\s*=\s*false/);
  assert.match(worker, /NULL AS commerce_account_id/);
  assert.match(worker, /A associação de perfis ainda aguarda a atualização do banco/);
});

test("publication API validates account existence and persists the selected account", () => {
  assert.match(worker, /SELECT id FROM commerce_accounts WHERE id = \?/);
  assert.match(worker, /if \(!account\) return json\(\{ error: "O perfil comercial selecionado não existe\./);
  assert.match(worker, /commerce_account_id, status, created_at, updated_at/);
  assert.match(worker, /commerce_account_id: commerceAccountId \|\| null/);
  assert.match(worker, /LEFT JOIN commerce_accounts ca ON ca\.id = pq\.commerce_account_id/);
});

test("publication editor loads registered profiles and sends the selected profile ID", () => {
  assert.match(html, /id="publication-account"/);
  assert.match(html, /\/commerce\/accounts/);
  assert.match(html, /commerce_account_id:document\.getElementById\('publication-account'\)\?\.value\|\|null/);
  assert.match(html, /Perfil: '\+item\.commerce_account_label/);
});
