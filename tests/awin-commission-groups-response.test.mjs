import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("Awin commission group parser accepts current plural and legacy singular response fields", () => {
  assert.match(worker, /function getAwinCommissionGroups\(payload\)/);
  assert.match(worker, /Array\.isArray\(payload\?\.commissionGroups\)\) return payload\.commissionGroups/);
  assert.match(worker, /Array\.isArray\(payload\?\.commissionGroup\)\) return payload\.commissionGroup/);
  assert.equal((worker.match(/getAwinCommissionGroups\(payload\)/g) || []).length, 3);
});

test("both Awin commission endpoints use the compatible response parser", () => {
  assert.equal((worker.match(/const groups = getAwinCommissionGroups\(payload\);/g) || []).length, 2);
  assert.match(worker, /const group = groups\.find\(item => String\(item\.groupId \?\? ""\) === commissionGroupId\)/);
});
