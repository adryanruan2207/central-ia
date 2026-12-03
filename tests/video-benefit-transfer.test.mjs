import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("video benefit transfer splits lines, semicolons and sentences correctly", () => {
  assert.ok(html.includes(String.raw`rawBenefits.split(/[\n;]+|(?<=[.!?])\s+/)`));
  assert.ok(html.includes(String.raw`replace(/^[-•\d.)\s]+/,'')`));

  const splitBenefits = raw => raw
    .split(/[\n;]+|(?<=[.!?])\s+/)
    .map(value => value.replace(/^[-•\d.)\s]+/, "").trim())
    .filter(Boolean);

  assert.deepEqual(
    splitBenefits("- Imagem em alta resolução\n• Bateria de longa duração; 3. Design compacto."),
    ["Imagem em alta resolução", "Bateria de longa duração", "Design compacto."]
  );
});
