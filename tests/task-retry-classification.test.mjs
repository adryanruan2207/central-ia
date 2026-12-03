import test from "node:test";
import assert from "node:assert/strict";
import { isRetryableTaskError, shouldRetryTask } from "../worker/src/task-retry.js";

test("retries transient network and service errors", () => {
  assert.equal(isRetryableTaskError(new Error("fetch failed: network timeout")), true);
  assert.equal(isRetryableTaskError({ status: 429, message: "rate limited" }), true);
  assert.equal(isRetryableTaskError({ status: 503, message: "service unavailable" }), true);
});

test("does not automatically retry permanent or unknown errors", () => {
  assert.equal(isRetryableTaskError(new Error("Invalid API key")), false);
  assert.equal(isRetryableTaskError(new Error("Workers AI is not available")), false);
  assert.equal(isRetryableTaskError(new Error("Unsupported task type")), false);
});

test("recognizes transient HTTP status codes", () => {
  assert.equal(isRetryableTaskError({ statusCode: 408 }), true);
  assert.equal(isRetryableTaskError({ statusCode: 425 }), true);
  assert.equal(isRetryableTaskError({ statusCode: 401 }), false);
});

test("schedules at most three attempts for transient failures", () => {
  const transient = new Error("network timeout");
  assert.equal(shouldRetryTask(transient, 1), true);
  assert.equal(shouldRetryTask(transient, 2), true);
  assert.equal(shouldRetryTask(transient, 3), false);
});

test("never retries permanent failures, regardless of remaining attempts", () => {
  assert.equal(shouldRetryTask(new Error("Invalid API key"), 1), false);
  assert.equal(shouldRetryTask(new Error("Unsupported task type"), 2), false);
});
