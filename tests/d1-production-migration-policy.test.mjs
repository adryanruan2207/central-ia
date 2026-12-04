import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const workflowsDir = new URL("../.github/workflows/", import.meta.url);

function topLevelBlock(source, key) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp("^" + key + ":\\s*(?:#.*)?$").test(line));
  if (start < 0) {
    const inline = lines.find((line) => new RegExp("^" + key + ":\\s*\\S").test(line));
    return inline ?? "";
  }
  const block = [lines[start]];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^[A-Za-z_][A-Za-z0-9_-]*:\s*(?:#.*)?$/.test(lines[i])) break;
    block.push(lines[i]);
  }
  return block.join("\n");
}

function jobBlock(source, job) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp("^  " + job + ":\\s*$").test(line));
  if (start < 0) return "";
  const block = [lines[start]];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^  [A-Za-z_][A-Za-z0-9_-]*:\s*$/.test(lines[i])) break;
    block.push(lines[i]);
  }
  return block.join("\n");
}

test("every workflow that writes to D1 is manual, serialized, and production-gated", async () => {
  const names = await readdir(workflowsDir);
  const workflows = await Promise.all(names.filter((name) => /\.ya?ml$/.test(name)).map(async (name) => ({
    name,
    source: await readFile(new URL(name, workflowsDir), "utf8")
  })));

  const writers = workflows.filter(({ source }) =>
    /wrangler\s+d1\s+migrations\s+apply/.test(source) ||
    /wrangler\s+d1\s+execute[\s\S]*?(?:--file|--command)/.test(source)
  );

  assert.ok(writers.length > 0, "a controlled D1 migration workflow must exist");
  for (const { name, source } of writers) {
    const triggers = topLevelBlock(source, "on");
    assert.match(triggers, /workflow_dispatch/, name + " must be manually dispatched");
    for (const event of ["push", "pull_request", "schedule", "workflow_run", "repository_dispatch", "workflow_call"]) {
      assert.doesNotMatch(triggers, new RegExp("(^|\\n)\\s*" + event + "\\s*:"), name + " must not write on " + event);
      assert.doesNotMatch(triggers, new RegExp("\\[" + event + "(?:,|\\])"), name + " must not use inline " + event + " trigger");
    }
    assert.match(source, /concurrency:/, name + " must serialize D1 writes");
    assert.match(source, /environment:\s*production/, name + " must use production environment");
  }
});

test("D1 diagnostic reads existing history without initializing it and production apply remains fail-closed", async () => {
  const manual = await readFile(new URL("apply-d1-migrations-manual.yml", workflowsDir), "utf8");
  const triggers = topLevelBlock(manual, "on");
  const plan = jobBlock(manual, "plan");
  const apply = jobBlock(manual, "apply");

  assert.match(triggers, /workflow_dispatch/);
  assert.doesNotMatch(triggers, /inputs:/, "diagnostic workflow must not offer an apply mode");
  for (const event of ["push", "pull_request", "schedule", "workflow_run", "repository_dispatch", "workflow_call"]) {
    assert.doesNotMatch(triggers, new RegExp("(^|\\n)\\s*" + event + "\\s*:"));
  }
  assert.match(plan, /CLOUDFLARE_D1_READONLY_API_TOKEN/);
  assert.match(plan, /SELECT name FROM sqlite_master WHERE type='table' AND name='d1_migrations'/);
  assert.match(plan, /SELECT id, name, applied_at FROM d1_migrations ORDER BY id/);
  assert.doesNotMatch(plan, /wrangler d1 migrations list/);
  assert.doesNotMatch(plan, /wrangler d1 migrations apply/);
  assert.match(plan, /PRAGMA table_info\(\$table\)/);
  for (const table of ["tasks", "affiliate_products", "publication_queue", "instagram_integrations"]) assert.ok(plan.includes(table));
  assert.match(apply, /if:\s*\$\{\{\s*false\s*\}\}/);
  assert.match(apply, /needs:\s*plan/);
  assert.match(apply, /environment:\s*production/);
  assert.match(apply, /CLOUDFLARE_D1_WRITE_API_TOKEN/);
  assert.match(apply, /wrangler d1 migrations apply central-ia-db --remote/);
  assert.match(apply, /Verify production schema after migration \(read-only\)/);
  assert.match(apply, /CLOUDFLARE_D1_READONLY_API_TOKEN/);
});
