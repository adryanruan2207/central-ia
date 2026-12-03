import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationsDir = path.join(process.cwd(), "worker", "migrations");
const workerPath = path.join(process.cwd(), "worker", "src", "index.js");

test("D1 migrations use ordered, unique four-digit versions", () => {
  const files = fs.readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort();
  assert.ok(files.length > 0, "at least one D1 migration must exist");

  const versions = files.map((name) => {
    assert.match(name, /^\d{4}_[a-z0-9_]+\.sql$/, `invalid migration filename: ${name}`);
    return Number(name.slice(0, 4));
  });

  assert.equal(new Set(versions).size, versions.length, "migration versions must be unique");
  for (let index = 0; index < versions.length; index += 1) {
    assert.equal(versions[index], index + 1, "migration versions must be contiguous and ordered");
  }
});

test("D1 migrations do not contain destructive schema or data commands", () => {
  const files = fs.readdirSync(migrationsDir).filter((name) => name.endsWith(".sql"));
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    assert.doesNotMatch(sql, /\bDROP\s+(TABLE|COLUMN|INDEX|DATABASE)\b/i, `${file} must not drop schema objects`);
    assert.doesNotMatch(sql, /\bTRUNCATE\s+TABLE\b/i, `${file} must not truncate tables`);
  }
});

test("every table reported by the Worker health endpoint is defined by a D1 migration", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  const healthMatch = worker.match(/const requiredTables\s*=\s*\[([^\]]+)\]/);
  assert.ok(healthMatch, "Worker health endpoint must declare its required D1 tables");

  const requiredTables = [...healthMatch[1].matchAll(/["']([a-z][a-z0-9_]*)["']/g)].map((match) => match[1]);
  const migrationSql = fs.readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => fs.readFileSync(path.join(migrationsDir, name), "utf8"))
    .join("\n");
  const createdTables = new Set(
    [...migrationSql.matchAll(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([a-z][a-z0-9_]*)/gi)]
      .map((match) => match[1].toLowerCase())
  );

  assert.ok(requiredTables.length > 0, "health endpoint must check at least one table");
  for (const table of requiredTables) {
    assert.ok(createdTables.has(table), `health endpoint checks ${table}, but no migration creates it`);
  }
});

test("scheduled automation runs in the cloud on a five-minute cadence", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  const config = fs.readFileSync(path.join(process.cwd(), "worker", "wrangler.toml"), "utf8");
  assert.match(config, /crons\s*=\s*\[\s*["']\*\/5 \* \* \* \*["']\s*\]/, "Worker must retain its five-minute Cloudflare Cron trigger");
  assert.match(worker, /async scheduled\(event, env, ctx\)/, "Worker must expose the scheduled handler");
  assert.match(worker, /ctx\.waitUntil\(/, "scheduled work must be kept alive by the Cloudflare execution context");
});

test("autonomous task execution keeps human-approval tasks out of the worker queue", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  assert.match(worker, /status = 'queued' AND requires_approval = 0/, "only tasks without a human approval requirement may be claimed");
  assert.match(worker, /status = 'queued' AND requires_approval = 1/, "approval-required tasks must be routed for review");
  assert.match(worker, /attempts < 3/, "automatic task retries must have a finite limit");
  assert.match(worker, /attempts >= 3/, "exhausted retries must be stopped rather than loop forever");
});

test("affiliate content is drafted only from approved programs and verified commission evidence", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  assert.match(worker, /a\.status = 'approved'/, "affiliate program must be approved before campaign drafting");
  assert.match(worker, /awin_product_commission_verified/, "commission evidence must be explicitly verified");
  assert.match(worker, /commission_rate > 0 AND p\.commission_rate <= 100/, "commission rate must be within a valid percentage range");
  assert.match(worker, /NULL, 'draft', \?/, "generated affiliate content must be inserted as a draft, not published automatically");
});

test("task claiming is atomic and excludes tasks requiring human approval", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  assert.match(worker, /SELECT id, title, task_type, attempts FROM tasks WHERE status = 'queued' AND requires_approval = 0 ORDER BY created_at ASC LIMIT 1/);
  assert.match(worker, /UPDATE tasks SET status = 'processing', attempts = attempts \\+ 1, updated_at = \\? WHERE id = \\? AND status = 'queued' AND requires_approval = 0/);
  assert.match(worker, /claimed\.meta\.changes !== 1/, "a task is processed only when this invocation wins the atomic claim");
  assert.match(worker, /UPDATE tasks SET status = 'needs_review', updated_at = \? WHERE status = 'queued' AND requires_approval = 1/);
});

test("automatic task recovery is bounded and never retries approval-required tasks", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  const recoveryStart = worker.indexOf("const staleRetry = await env.DB.prepare(");
  const recoveryEnd = worker.indexOf("const terminalFailures =", recoveryStart);
  assert.ok(recoveryStart >= 0 && recoveryEnd > recoveryStart, "scheduled task recovery logic must exist");
  const recovery = worker.slice(recoveryStart, recoveryEnd);
  assert.match(recovery, /attempts < 3/g);
  assert.match(recovery, /attempts >= 3/);
  assert.doesNotMatch(recovery, /requires_approval\s*=\s*1/, "approval-required tasks must never be auto-retried");
  assert.match(recovery, /status = 'failed'/, "exhausted tasks must stop instead of retrying forever");
});

test("automatically generated affiliate posts are saved as drafts, never published by the cron", () => {
  const worker = fs.readFileSync(workerPath, "utf8");
  assert.match(worker, /INSERT INTO publication_queue\(id, channel, title, content, affiliate_url, scheduled_at, status, created_at, updated_at\) SELECT/);
  assert.match(worker, /NULL, 'draft', \?/);
  assert.match(worker, /awin_product_commission_verified/);
  assert.match(worker, /a\.status = 'approved'/);
});
