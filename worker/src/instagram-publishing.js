const DEFAULT_GRAPH_VERSION = "v27.0";
const MAX_CAPTION_LENGTH = 2200;

export class InstagramPublishingError extends Error {
  constructor(message, { httpStatus = 0, metaCode = null, retryable = false } = {}) {
    super(message);
    this.name = "InstagramPublishingError";
    this.httpStatus = Number(httpStatus) || 0;
    this.metaCode = Number.isFinite(Number(metaCode)) ? Number(metaCode) : null;
    this.retryable = retryable === true;
  }
}

function graphBase(env) {
  const version = String(env.INSTAGRAM_GRAPH_API_VERSION || DEFAULT_GRAPH_VERSION).trim();
  if (!/^v\\d+\\.0$/.test(version)) {
    throw new InstagramPublishingError("Versão da API do Instagram inválida.");
  }
  return "https://graph.instagram.com/" + version;
}

function requireNumericId(value, label) {
  const id = String(value || "");
  if (!/^\\d{1,32}$/.test(id)) throw new InstagramPublishingError(label + " inválido.");
  return id;
}

function validateVideoUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch {
    throw new InstagramPublishingError("URL do vídeo inválida.");
  }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.hash) {
    throw new InstagramPublishingError("O vídeo precisa estar em uma URL HTTPS pública e sem credenciais.");
  }
  if (url.href.length > 2048) throw new InstagramPublishingError("URL do vídeo muito longa.");
  return url.href;
}

async function graphRequest(env, accessToken, path, { method = "GET", params = {} } = {}) {
  const token = String(accessToken || "");
  if (!token || token.length > 4096) throw new InstagramPublishingError("Token do Instagram indisponível.");
  const url = new URL(graphBase(env) + "/" + path);
  const headers = { Authorization: "Bearer " + token, Accept: "application/json" };
  const options = { method, headers, signal: AbortSignal.timeout(15000) };
  if (method === "POST") {
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) body.set(key, String(value));
    options.body = body;
    headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
  } else {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  }

  let response;
  try {
    response = await fetch(url.toString(), options);
  } catch {
    throw new InstagramPublishingError("Falha de comunicação com a API do Instagram.", { retryable: true });
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error || payload.error_type) {
    const metaError = payload.error || {};
    const status = Number(response.status) || 0;
    const metaCode = Number(metaError.code);
    const retryable = status === 408 || status === 425 || status === 429 || status >= 500 ||
      metaCode === 1 || metaCode === 2 || metaCode === 4 || metaCode === 17 || metaCode === 32 || metaCode === 80002;
    throw new InstagramPublishingError("A API do Instagram recusou a operação.", {
      httpStatus: status, metaCode, retryable
    });
  }
  return payload;
}

export async function createInstagramReelContainer(env, {
  instagramUserId, accessToken, videoUrl, caption, shareToFeed = true
}) {
  const userId = requireNumericId(instagramUserId, "ID do perfil");
  const mediaUrl = validateVideoUrl(videoUrl);
  const text = String(caption || "").trim();
  if (!text) throw new InstagramPublishingError("A legenda do Reel está vazia.");
  if (text.length > MAX_CAPTION_LENGTH) {
    throw new InstagramPublishingError("A legenda do Instagram ultrapassa 2.200 caracteres.");
  }
  const result = await graphRequest(env, accessToken, userId + "/media", {
    method: "POST",
    params: {
      media_type: "REELS",
      video_url: mediaUrl,
      caption: text,
      share_to_feed: shareToFeed ? "true" : "false"
    }
  });
  const containerId = requireNumericId(result.id, "ID do contêiner retornado pela Meta");
  return { container_id: containerId };
}

export async function getInstagramReelContainerStatus(env, { containerId, accessToken }) {
  const id = requireNumericId(containerId, "ID do contêiner");
  const result = await graphRequest(env, accessToken, id, {
    method: "GET",
    params: { fields: "id,status_code,status" }
  });
  const status = String(result.status_code || "").toUpperCase();
  if (!["IN_PROGRESS", "FINISHED", "PUBLISHED", "ERROR", "EXPIRED"].includes(status)) {
    throw new InstagramPublishingError("A Meta retornou um estado de processamento desconhecido.");
  }
  return { container_id: id, status, detail: String(result.status || "").slice(0, 240) };
}

export async function publishInstagramReelContainer(env, {
  instagramUserId, containerId, accessToken
}) {
  const userId = requireNumericId(instagramUserId, "ID do perfil");
  const id = requireNumericId(containerId, "ID do contêiner");
  const result = await graphRequest(env, accessToken, userId + "/media_publish", {
    method: "POST",
    params: { creation_id: id }
  });
  return { media_id: requireNumericId(result.id, "ID da publicação retornado pela Meta") };
}
