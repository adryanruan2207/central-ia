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
