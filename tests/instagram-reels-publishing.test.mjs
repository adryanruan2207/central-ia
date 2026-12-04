import test from "node:test";
import assert from "node:assert/strict";
import {
  createInstagramReelContainer,
  getInstagramReelContainerStatus,
  publishInstagramReelContainer,
  InstagramPublishingError
} from "../worker/src/instagram-publishing.js";

const originalFetch = globalThis.fetch;

test.afterEach(() => { globalThis.fetch = originalFetch; });

test("creates an Instagram Reel container with a public HTTPS video URL", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    return Response.json({ id: "17900000000000001" });
  };

  const result = await createInstagramReelContainer({
    INSTAGRAM_GRAPH_API_VERSION: "v27.0"
  }, {
    instagramUserId: "17840000000000000",
    accessToken: "test-access-token",
    videoUrl: "https://cdn.example.com/reel.mp4",
    caption: "Achadinho útil. Publicidade: este conteúdo contém link de afiliado.",
    shareToFeed: true
  });

  assert.deepEqual(result, { container_id: "17900000000000001" });
  assert.equal(request.url, "https://graph.instagram.com/v27.0/17840000000000000/media");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization, "Bearer test-access-token");
  const body = new URLSearchParams(request.options.body);
  assert.equal(body.get("media_type"), "REELS");
  assert.equal(body.get("video_url"), "https://cdn.example.com/reel.mp4");
  assert.equal(body.get("share_to_feed"), "true");
  assert.match(body.get("caption"), /link de afiliado/);
});

test("checks the container status before publishing", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    return Response.json({ id: "17900000000000001", status_code: "FINISHED", status: "Ready" });
  };
  const result = await getInstagramReelContainerStatus({}, {
    containerId: "17900000000000001", accessToken: "test-access-token"
  });
  assert.equal(request.url, "https://graph.instagram.com/v27.0/17900000000000001?fields=id%2Cstatus_code%2Cstatus");
  assert.equal(request.options.method, "GET");
  assert.deepEqual(result, { container_id: "17900000000000001", status: "FINISHED", detail: "Ready" });
});

test("publishes only a finished container through media_publish", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    return Response.json({ id: "18000000000000002" });
  };
  const result = await publishInstagramReelContainer({}, {
    instagramUserId: "17840000000000000",
    containerId: "17900000000000001",
    accessToken: "test-access-token"
  });
  assert.equal(request.url, "https://graph.instagram.com/v27.0/17840000000000000/media_publish");
  assert.equal(request.options.method, "POST");
  assert.equal(new URLSearchParams(request.options.body).get("creation_id"), "17900000000000001");
  assert.deepEqual(result, { media_id: "18000000000000002" });
});

test("rejects insecure or malformed media before contacting Meta", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return Response.json({ id: "1" }); };
  await assert.rejects(
    createInstagramReelContainer({}, {
      instagramUserId: "17840000000000000",
      accessToken: "test-access-token",
      videoUrl: "http://example.com/reel.mp4",
      caption: "Legenda"
    }),
    error => error instanceof InstagramPublishingError
  );
  assert.equal(called, false);
});

test("rejects captions beyond Instagram's 2,200-character limit", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return Response.json({ id: "1" }); };
  await assert.rejects(
    createInstagramReelContainer({}, {
      instagramUserId: "17840000000000000",
      accessToken: "test-access-token",
      videoUrl: "https://cdn.example.com/reel.mp4",
      caption: "x".repeat(2201)
    }),
    /2.200 caracteres/
  );
  assert.equal(called, false);
});

test("classifies transient Meta API errors without exposing provider details", async () => {
  globalThis.fetch = async () => Response.json({
    error: { message: "private provider detail", code: 2 }
  }, { status: 500 });
  await assert.rejects(
    getInstagramReelContainerStatus({}, {
      containerId: "17900000000000001", accessToken: "test-access-token"
    }),
    error => error instanceof InstagramPublishingError &&
      error.retryable === true &&
      error.httpStatus === 500 &&
      !error.message.includes("private provider detail")
  );
});

test("rejects an invalid configured Graph API version", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return Response.json({ id: "1" }); };
  await assert.rejects(
    getInstagramReelContainerStatus({ INSTAGRAM_GRAPH_API_VERSION: "latest" }, {
      containerId: "17900000000000001", accessToken: "test-access-token"
    }),
    /Versão da API/
  );
  assert.equal(called, false);
});

test("rejects video URLs containing embedded credentials or fragments", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return Response.json({ id: "1" }); };
  for (const videoUrl of [
    "https://user:password@cdn.example.com/reel.mp4",
    "https://cdn.example.com/reel.mp4#private-fragment"
  ]) {
    await assert.rejects(
      createInstagramReelContainer({}, {
        instagramUserId: "17840000000000000",
        accessToken: "test-access-token",
        videoUrl,
        caption: "Legenda"
      }),
      error => error instanceof InstagramPublishingError
    );
  }
  assert.equal(called, false);
});
