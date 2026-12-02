import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../worker/migrations/0019_awin_commission_groups.sql", import.meta.url), "utf8");

test("Awin commission groups are synchronized only for active advertiser partnerships", () => {
  assert.match(worker, /async function syncAwinCommissionGroups/);
  assert.match(worker, /a\.partnership_status = 'ACTIVE'/);
  assert.match(worker, /LIMIT 3/);
  assert.match(worker, /6 \* 60 \* 60 \* 1000/);
});

test("Awin commission group cache preserves percentage and fixed commission details", () => {
  assert.match(migration, /commission_type TEXT NOT NULL/);
  assert.match(migration, /percentage REAL/);
  assert.match(migration, /amount REAL/);
  assert.match(migration, /rates_start TEXT/);
  assert.match(migration, /rates_end TEXT/);
  assert.match(worker, /awin_commission_groups/);
  assert.match(worker, /commission-groups\/cache/);
});

test("Awin commission group sync runs in scheduled background work", () => {
  assert.match(worker, /syncAwinCommissionGroups\(env, now\)/);
  assert.match(worker, /awin_commission_groups_auto_sync_completed/);
});
