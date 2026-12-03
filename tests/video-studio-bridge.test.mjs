import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");

test("video script can transfer its verified input fields to the visual creator", () => {
  assert.match(html, /id="video-script-to-maker"/);
  assert.match(html, /videoScriptToMaker\?\.addEventListener\('click'/);
  assert.match(html, /video-maker-hook/);
  assert.match(html, /video-maker-benefit1/);
  assert.match(html, /video-maker-benefit2/);
  assert.match(html, /video-maker-cta/);
  assert.match(html, /video-maker-form'\)\.scrollIntoView/);
});

test("script transfer does not claim that an image was licensed or that a video was published", () => {
  assert.match(html, /imagem real com autorização de uso/);
  assert.match(html, /Roteiro transferido/);
  assert.match(worker, /Ainda não renderiza o arquivo de vídeo nem publica em redes sociais/);
});
