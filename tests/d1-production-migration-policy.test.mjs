import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const workflowsDir = new URL("../.github/workflows/", import.meta.url);

test("every workflow that can write to production D1 is manual, serialized, and protected", async () => {
  const names = await readdir(workflowsDir);
  const workflows = await Promise.all(names.filter((name) => /\\.ya?ml$/i.test(name)).map(async (name) => ({
    name,
    source: await readFile(new URL(name, workflowsDir), "utf8")
  })));

  const d1Write = /wrangler\\s+d1\\s+migrations\\s+apply|wrangler\\s+d1\\s+execute[^\\n]*(?:--file|--command[^\\n]*(?:INSERT|UPDATE|DELETE|ALTER|CREATE|DROP))/i;
  const writers = workflows.filter(({ source }) => d1Write.test(source));

  assert.ok(writers.length > 0, "the repository must retain a controlled D1 migration path");
  for (const { name, source } of writers) {
    assert.ok(source.includes("workflow_dispatch:"), name + " must be manually dispatched");
    assert.doesNotMatch(source, /^\\s{2}(?:push|pull_request|schedule):/m, name + " must not write on automatic events");
    assert.match(source, /^\\s{4}environment:\\s*production\\s*$/m, name + " must require the production environment");
    assert.match(source, /^concurrency:/m, name + " must serialize production D1 writes");
  }
});

test("the remaining D1 migration workflow requires the explicit APLICAR confirmation", async () => {
  const manual = await readFile(new URL("apply-d1-migrations-manual.yml", workflowsDir), "utf8");
  assert.ok(manual.includes("workflow_dispatch:"));
  assert.ok(manual.includes("inputs.confirm == 'APLICAR'"));
  assert.ok(manual.includes("wrangler d1 migrations list central-ia-db --remote"));
  assert.ok(manual.includes("wrangler d1 migrations apply central-ia-db --remote"));
  assert.doesNotMatch(manual, /^\\s{2}(?:push|pull_request|schedule):/m);
});
