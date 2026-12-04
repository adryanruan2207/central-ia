import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { getInstagramPublishingConnection } from "../worker/src/instagram-oauth.js";

const b64url = bytes => Buffer.from(bytes).toString("base64url");
async function encryptedToken(token, rawKey) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await webcrypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const encrypted = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return b64url(iv) + "." + b64url(new Uint8Array(encrypted));
}
function fakeDb(row, fail = false) {
  return { prepare(sql) { return { async first() {
    if (fail) throw new Error("migration missing");
    assert.match(sql, /auto_publish_enabled/);
    return row;
  } }; } };
}

test("Instagram publishing connection stays disabled until explicit account-level opt-in", async () => {
  const key = new Uint8Array(32).fill(7);
  const env = {
    DB: fakeDb({ instagram_user_id: "12345", username: "mundo_util", auto_publish_enabled: 0 }),
    INTEGRATION_ENCRYPTION_KEY: b64url(key)
  };
  const result = await getInstagramPublishingConnection(env);
  assert.deepEqual(result, { enabled: false, reason: "account_opt_in_required" });
});

test("Instagram publishing connection returns decrypted token only after opt-in and required scopes", async () => {
  const key = new Uint8Array(32).fill(9);
  const token = "long-lived-test-token";
  const encrypted_access_token = await encryptedToken(token, key);
  const env = {
    DB: fakeDb({
      instagram_user_id: "12345",
      username: "mundo_util",
      encrypted_access_token,
      scopes_json: JSON.stringify(["instagram_business_basic", "instagram_business_content_publish"]),
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
      auto_publish_enabled: 1
    }),
    INTEGRATION_ENCRYPTION_KEY: b64url(key)
  };
  const result = await getInstagramPublishingConnection(env);
  assert.equal(result.enabled, true);
  assert.equal(result.instagram_user_id, "12345");
  assert.equal(result.access_token, token);
});

test("Instagram publishing connection refuses opt-in without publishing scope", async () => {
  const key = new Uint8Array(32).fill(5);
  const env = {
    DB: fakeDb({
      instagram_user_id: "12345",
      username: "mundo_util",
      encrypted_access_token: "not-used",
      scopes_json: JSON.stringify(["instagram_business_basic"]),
      token_expires_at: new Date(Date.now() + 86400000).toISOString(),
      auto_publish_enabled: 1
    }),
    INTEGRATION_ENCRYPTION_KEY: b64url(key)
  };
  const result = await getInstagramPublishingConnection(env);
  assert.deepEqual(result, { enabled: false, reason: "required_scope_missing" });
});

test("Instagram publishing connection safely pauses when migration is missing", async () => {
  const env = {
    DB: fakeDb(null, true),
    INTEGRATION_ENCRYPTION_KEY: b64url(new Uint8Array(32).fill(1))
  };
  const result = await getInstagramPublishingConnection(env);
  assert.deepEqual(result, { enabled: false, reason: "migration_required" });
});
