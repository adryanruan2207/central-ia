import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../worker/src/instagram-oauth.js", import.meta.url), "utf8");

test("Instagram Login requests the current official content publishing permission", () => {
  assert.match(source, /instagram_business_basic/);
  assert.match(source, /instagram_business_content_publish/);
  assert.doesNotMatch(source, /instagram_business_content_publishing/);
});

test("Instagram OAuth checks the same publishing permission that it requests", () => {
  const scopes = source.match(/const REQUIRED_SCOPES = \[([^\]]+)\]/);
  assert.ok(scopes, "required Instagram scopes must be declared");
  assert.match(scopes[1], /instagram_business_basic/);
  assert.match(scopes[1], /instagram_business_content_publish/);
  assert.match(source, /REQUIRED_SCOPES\.every\(scope => granted\.includes\(scope\)\)/);
});
