import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("health audit marks failed tasks as degraded", () => {
  assert.match(worker, /taskFlowHasIssues\s*=\s*taskFlow\.stale_processing\s*\|\|\s*taskFlow\.queued_over_24h\s*\|\|\s*taskFlow\.failed/);
  assert.match(worker, /name:"task_flow",ok:!taskFlow\.stale_processing && !taskFlow\.queued_over_24h && !taskFlow\.failed/);
  assert.match(worker, /tarefas com falha, paradas em processamento ou aguardando há mais de 24 horas/);
});
