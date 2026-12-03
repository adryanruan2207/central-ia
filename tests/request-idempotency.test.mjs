import test from "node:test";
import assert from "node:assert/strict";
import { getIdempotencyKey, makeIdempotentId } from "../worker/src/idempotency.js";

test("accepts an idempotency key from the request header", () => {
  const request = new Request("https://central-ia.test/tasks", {
    headers: { "Idempotency-Key": "task-request-0001" }
  });
  assert.deepEqual(getIdempotencyKey(request, {}), { key: "task-request-0001", error: null });
});

test("accepts an idempotency key from the JSON body when header is absent", () => {
  const request = new Request("https://central-ia.test/tasks");
  assert.deepEqual(getIdempotencyKey(request, { idempotency_key: "publication-0001" }), {
    key: "publication-0001", error: null
  });
});

test("rejects malformed idempotency keys and allows omission", () => {
  const request = new Request("https://central-ia.test/tasks");
  assert.equal(getIdempotencyKey(request, {}).key, null);
  assert.match(getIdempotencyKey(request, { idempotency_key: "short" }).error, /8 e 200/);
  assert.ok(getIdempotencyKey(request, { idempotency_key: 123 }).error);
});

test("generates stable identifiers scoped by operation", async () => {
  const first = await makeIdempotentId("task", "same-request-123");
  const repeated = await makeIdempotentId("task", "same-request-123");
  const otherScope = await makeIdempotentId("publication", "same-request-123");
  assert.equal(first, repeated);
  assert.notEqual(first, otherScope);
  assert.match(first, /^idem-[a-f0-9]{64}$/);
});
