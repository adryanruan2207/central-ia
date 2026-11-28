import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");
const start = worker.indexOf("async function syncAwinTransactionSnapshot");
const end = worker.indexOf("async function runMinuteHealthAudit", start);
const sync = worker.slice(start, end);

test("Awin automatic sync checks transaction, validation and amendment date windows", () => {
  assert.match(sync, /fetchTransactions\("transaction"\)/);
  assert.match(sync, /fetchTransactions\("validation"\)/);
  assert.match(sync, /fetchTransactions\("amendment"\)/);
  assert.match(sync, /date_types: \["transaction", "validation", "amendment"\]/);
});

test("Awin automatic sync deduplicates transactions returned by both date filters", () => {
  assert.match(sync, /const byId = new Map\(\)/);
  assert.match(sync, /byId\.set\(id, \{ \.\.\.\(byId\.get\(id\) \|\| \{\}\), \.\.\.item \}\)/);
  assert.match(sync, /const payload = \[\.\.\.byId\.values\(\), \.\.\.withoutId\]/);
});

test("Awin transaction token remains in the Authorization header, not query parameters", () => {
  assert.match(sync, /"Authorization": "Bearer " \+ env\.AWIN_API_TOKEN/);
  assert.doesNotMatch(sync, /searchParams\.set\(["']accessToken["']/);
});
