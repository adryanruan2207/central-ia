import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Awin Publisher connection is checked automatically at a bounded six-hour interval", () => {
  const start = source.indexOf("async function checkAwinConnectionIfDue");
  const end = source.indexOf("async function syncAwinAdvertiserPartnerships", start);
  assert.ok(start >= 0 && end > start);
  const checker = source.slice(start, end);
  assert.match(checker, /AWIN_API_TOKEN/);
  assert.match(checker, /AWIN_PUBLISHER_ID/);
  assert.match(checker, /https:\/\/api\.awin\.com\/accounts/);
  assert.match(checker, /Authorization.*Bearer.*AWIN_API_TOKEN/s);
  assert.match(checker, /6 \* 60 \* 60 \* 1000/);
  assert.match(checker, /account_match/);
  assert.match(checker, /awin_connection_check/);
  assert.doesNotMatch(checker, /token\s*:\s*env\.AWIN_API_TOKEN/i);
  assert.match(source, /checkAwinConnectionIfDue\(env, now\)/);
});

test("Awin connection alerts are deduplicated and never include credential values", () => {
  const start = source.indexOf("async function checkAwinConnectionIfDue");
  const end = source.indexOf("async function syncAwinAdvertiserPartnerships", start);
  const checker = source.slice(start, end);
  assert.match(checker, /24 \* 60 \* 60 \* 1000/);
  assert.match(checker, /awin-connection-failure:/);
  assert.match(checker, /awin-connection-mismatch:/);
  assert.match(checker, /AWIN_API_TOKEN.*AWIN_PUBLISHER_ID/s);
  assert.doesNotMatch(checker, /Bearer\s*["']\s*\+/);
});
