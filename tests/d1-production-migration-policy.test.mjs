import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const workflowsDir = new URL("../.github/workflows/", import.meta.url);

test("every workflow that can write to production D1 is manual, serialized, and protected", async () => {
  const names = await readdir(workflowsDir);
  const workflows = await Promise.all(names.filter((name) => name.endsWith(".yml") || name.endsWith(".yaml")).map(async (name) => ({
    name,
    source: await readFile(new URL(name, workflowsDir), "utf8")
  })));

  const writers = workflows.filter(({ source }) =>
    source.includes("wrangler d1 migrations apply") ||
    (source.includes("wrangler d1 execute") &&
      (source.includes("--file") || ["INSERT", "UPDATE", "DELETE", "ALTER", "CREATE", "DROP"].some((sql) => source.includes(sql))))
  );

  assert.ok(writers.length > 0, "the repository must retain a controlled D1 migration path");
  for (const { name, source } of writers) {
    assert.ok(source.includes("workflow_dispatch:"), name + " must be manually dispatched");
    for (const event of ["  push:", "  pull_request:", "  schedule:"]) {
      assert.ok(!source.includes(event), name + " must not write on automatic events");
    }
    assert.ok(source.includes("    environment: production"), name + " must require the production environment");
    assert.ok(source.includes("concurrency:"), name + " must serialize production D1 writes");
  }
});

test("the D1 workflow lists migrations with a read-only token before the protected apply job", async () => {
  const manual = await readFile(new URL("apply-d1-migrations-manual.yml", workflowsDir), "utf8");
  assert.ok(manual.includes("workflow_dispatch:"));
  assert.ok(manual.includes("type: choice"));
  assert.ok(manual.includes("- plan"));
  assert.ok(manual.includes("- apply"));
  assert.ok(manual.includes("CLOUDFLARE_D1_READONLY_API_TOKEN"));
  assert.ok(manual.includes("wrangler d1 migrations list central-ia-db --remote"));
  assert.ok(manual.includes("PRAGMA table_info($table)"));
  for (const table of ["tasks", "affiliate_products", "publication_queue", "instagram_integrations"]) assert.ok(manual.includes(table));
  assert.ok(manual.includes("sqlite_master"));
  assert.ok(manual.includes("CLOUDFLARE_D1_READONLY_API_TOKEN"));
  assert.ok(manual.includes("needs: plan"));
  assert.ok(manual.includes("environment: production"));
  assert.ok(manual.includes("inputs.mode == 'apply'"));
  assert.ok(manual.includes("inputs.confirm == 'APLICAR'"));
  assert.ok(manual.includes("CLOUDFLARE_D1_WRITE_API_TOKEN"));
  assert.ok(manual.includes("Verify production schema after migration (read-only)"));
  assert.ok(manual.includes("wrangler d1 migrations apply central-ia-db --remote"));
  assert.ok(manual.includes("CLOUDFLARE_D1_READONLY_API_TOKEN"));
  assert.ok(!manual.includes("  push:"));
  assert.ok(!manual.includes("  pull_request:"));
  assert.ok(!manual.includes("  schedule:"));
});
