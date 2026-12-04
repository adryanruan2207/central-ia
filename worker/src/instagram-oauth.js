const APP_URL = "https://adryanruan2207.github.io/central-ia/";
const REDIRECT_URI = "https://central-ia-worker.adryanruan2207.workers.dev/integrations/instagram/oauth/callback";
const REQUIRED_SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");
const fromBase64url = value => { const normalized = value.replace(/=+$/, "").replaceAll("-", "+").replaceAll("_", "/"); return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0)); };
async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function encryptionKey(env) {
  const raw = String(env.INTEGRATION_ENCRYPTION_KEY || "");
  if (!raw) return null;
  try {
    const bytes = fromBase64url(raw);
    return bytes.length === 32 ? crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]) : null;
  } catch { return null; }
}
async function encryptToken(token, env) {
  const key = await encryptionKey(env);
  if (!key) throw new Error("Chave de criptografia ausente ou inválida.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return base64url(iv) + "." + base64url(encrypted);
}

async function decryptToken(encryptedValue, env) {
  const key = await encryptionKey(env);
  if (!key) throw new Error("Chave de criptografia ausente ou inválida.");
  const [ivPart, dataPart, extra] = String(encryptedValue || "").split(".");
  if (!ivPart || !dataPart || extra) throw new Error("Token armazenado em formato inválido.");
  const iv = fromBase64url(ivPart);
  const ciphertext = fromBase64url(dataPart);
  if (iv.length !== 12 || ciphertext.length < 16) throw new Error("Token armazenado em formato inválido.");
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return new TextDecoder().decode(clear);
}

export async function getInstagramPublishingConnection(env) {
  if (!env.DB || !(await encryptionKey(env))) return { enabled: false, reason: "configuration_required" };
  let row;
  try {
    row = await env.DB.prepare("SELECT instagram_user_id, username, encrypted_access_token, scopes_json, token_expires_at, auto_publish_enabled FROM instagram_integrations WHERE platform = 'instagram' LIMIT 1").first();
  } catch { return { enabled: false, reason: "migration_required" }; }
  if (!row || Number(row.auto_publish_enabled) !== 1) return { enabled: false, reason: "account_opt_in_required" };
  const scopes = (() => { try { const parsed = JSON.parse(row.scopes_json || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; } })();
  if (!REQUIRED_SCOPES.every(scope => scopes.includes(scope))) return { enabled: false, reason: "required_scope_missing" };
  if (Date.parse(row.token_expires_at || "") <= Date.now()) return { enabled: false, reason: "token_expired" };
  try {
    const accessToken = await decryptToken(row.encrypted_access_token, env);
    if (!accessToken) return { enabled: false, reason: "token_unavailable" };
    return { enabled: true, instagram_user_id: row.instagram_user_id, username: row.username, access_token: accessToken };
  } catch { return { enabled: false, reason: "token_decryption_failed" }; }
}

export async function refreshInstagramTokenIfDue(env, nowMs = Date.now()) {
  if (!env.DB || !(await encryptionKey(env))) return { status: "configuration_required", reason: "encryption_key_missing" };
  let row;
  try {
    row = await env.DB.prepare(
      "SELECT instagram_user_id, username, encrypted_access_token, token_expires_at, token_issued_at FROM instagram_integrations WHERE platform = 'instagram' LIMIT 1"
    ).first();
  } catch { return { skipped: true, reason: "schema_unavailable" }; }
  if (!row) return { skipped: true, reason: "not_connected" };

  const expiresAt = Date.parse(row.token_expires_at || "");
  const issuedAt = Date.parse(row.token_issued_at || "");
  if (!Number.isFinite(expiresAt) || !Number.isFinite(issuedAt)) {
    return { status: "reauthorization_required", reason: "token_metadata_invalid" };
  }
  if (expiresAt <= nowMs) return { status: "reauthorization_required", reason: "token_expired" };
  if (expiresAt - nowMs > 7 * 24 * 60 * 60 * 1000) return { skipped: true, reason: "not_due" };
  if (nowMs - issuedAt < 24 * 60 * 60 * 1000) return { skipped: true, reason: "minimum_token_age_not_reached" };
  const lastAttempt = await env.DB.prepare(
    "SELECT created_at FROM activity_log WHERE event = 'instagram_token_refresh_attempted' ORDER BY created_at DESC LIMIT 1"
  ).first();
  const lastAttemptAt = Date.parse(lastAttempt?.created_at || "");
  if (Number.isFinite(lastAttemptAt) && nowMs - lastAttemptAt < 6 * 60 * 60 * 1000) {
    return { skipped: true, reason: "refresh_cooldown" };
  }
  await env.DB.prepare("INSERT INTO activity_log(event, details, created_at) VALUES (?, ?, ?)")
    .bind("instagram_token_refresh_attempted", JSON.stringify({ instagram_user_id: row.instagram_user_id }), new Date(nowMs).toISOString()).run();

  try {
    const accessToken = await decryptToken(row.encrypted_access_token, env);
    const endpoint = new URL("https://graph.instagram.com/refresh_access_token");
    endpoint.searchParams.set("grant_type", "ig_refresh_token");
    endpoint.searchParams.set("access_token", accessToken);
    const response = await fetch(endpoint.toString(), { signal: AbortSignal.timeout(15000) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.error || payload.error_type) {
      const status = Number(response.status);
      return {
        status: status === 400 || status === 401 || status === 403 ? "reauthorization_required" : "retry_later",
        reason: "meta_refresh_rejected",
        http_status: status
      };
    }
    const refreshedToken = String(payload.access_token || "");
    const expiresIn = Number(payload.expires_in);
    if (!refreshedToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      return { status: "retry_later", reason: "invalid_refresh_response" };
    }
    const timestamp = new Date(nowMs).toISOString();
    const encrypted = await encryptToken(refreshedToken, env);
    const newExpiry = new Date(nowMs + expiresIn * 1000).toISOString();
    await env.DB.prepare(
      "UPDATE instagram_integrations SET encrypted_access_token = ?, token_expires_at = ?, token_issued_at = ?, updated_at = ? WHERE platform = 'instagram' AND instagram_user_id = ?"
    ).bind(encrypted, newExpiry, timestamp, timestamp, row.instagram_user_id).run();
    await env.DB.prepare("INSERT INTO activity_log(event, details, created_at) VALUES (?, ?, ?)")
      .bind("instagram_token_refreshed", JSON.stringify({ instagram_user_id: row.instagram_user_id, username: row.username, token_expires_at: newExpiry }), timestamp).run();
    return { status: "refreshed", token_expires_at: newExpiry };
  } catch {
    return { status: "retry_later", reason: "refresh_transport_or_storage_error" };
  }
}

function appRedirect(status) {
  const target = new URL(APP_URL);
  target.searchParams.set("instagram_connection", status);
  return Response.redirect(target.toString(), 303);
}
async function credentialsReady(env) {
  return Boolean(String(env.INSTAGRAM_APP_ID || "").trim())
    && Boolean(String(env.INSTAGRAM_APP_SECRET || "").trim())
    && Boolean(await encryptionKey(env));
}
async function readConnection(env) {
  try {
    return await env.DB.prepare(
      "SELECT instagram_user_id, username, scopes_json, token_expires_at, connected_at, updated_at, auto_publish_enabled FROM instagram_integrations WHERE platform = 'instagram' LIMIT 1"
    ).first();
  } catch { return null; }
}
async function apiJson(response, label) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error || data.error_type) throw new Error(label);
  return data;
}
async function exchangeCode(code, env) {
  const form = new FormData();
  form.set("client_id", String(env.INSTAGRAM_APP_ID));
  form.set("client_secret", String(env.INSTAGRAM_APP_SECRET));
  form.set("grant_type", "authorization_code");
  form.set("redirect_uri", REDIRECT_URI);
  form.set("code", code);
  const shortResponse = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST", body: form, signal: AbortSignal.timeout(15000)
  });
  const shortData = await apiJson(shortResponse, "A Meta recusou a troca do código de autorização.");
  const shortToken = String(shortData.access_token || shortData.data?.[0]?.access_token || "");
  const instagramUserId = String(shortData.user_id || shortData.data?.[0]?.user_id || "");
  const rawPermissions = shortData.permissions || shortData.data?.[0]?.permissions || "";
  const granted = Array.isArray(rawPermissions) ? rawPermissions : String(rawPermissions).split(/[ ,]+/).filter(Boolean);
  if (!shortToken || !instagramUserId || !REQUIRED_SCOPES.every(scope => granted.includes(scope))) {
    throw new Error("A Meta não concedeu todas as permissões mínimas necessárias.");
  }
  const longUrl = new URL("https://graph.instagram.com/access_token");
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", String(env.INSTAGRAM_APP_SECRET));
  longUrl.searchParams.set("access_token", shortToken);
  const longData = await apiJson(await fetch(longUrl, { signal: AbortSignal.timeout(15000) }), "Não foi possível obter o token de longa duração.");
  const accessToken = String(longData.access_token || "");
  const expiresIn = Number(longData.expires_in);
  if (!accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error("A Meta retornou um token de longa duração inválido.");
  const profileUrl = new URL("https://graph.instagram.com/me");
  profileUrl.searchParams.set("fields", "user_id,username");
  profileUrl.searchParams.set("access_token", accessToken);
  const profileResponse = await apiJson(await fetch(profileUrl, { signal: AbortSignal.timeout(15000) }), "Não foi possível validar o perfil profissional autorizado.");
  const profile = Array.isArray(profileResponse.data) ? (profileResponse.data[0] || {}) : profileResponse;
  const profileId = String(profile.user_id || profile.id || instagramUserId);
  if (profileId !== instagramUserId) throw new Error("O identificador do perfil retornado não corresponde à autorização.");
  return {
    instagramUserId,
    username: String(profile.username || "").slice(0, 80),
    scopes: granted.filter(scope => REQUIRED_SCOPES.includes(scope)),
    token: accessToken,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString()
  };
}

export async function handleInstagramOAuthRoute(request, env, url, sessionToken = "") {
  if (url.pathname === "/integrations/instagram/oauth/callback" && request.method === "GET") {
    if (!env.DB) return appRedirect("setup_required");
    const state = String(url.searchParams.get("state") || "");
    const code = String(url.searchParams.get("code") || "");
    if (!state || state.length > 256) return appRedirect("invalid_state");
    const stateHash = await sha256(state);
    const now = new Date().toISOString();
    let consumed;
    try {
      consumed = await env.DB.prepare(
        "UPDATE instagram_oauth_states SET consumed_at = ? WHERE state_hash = ? AND expires_at > ? AND consumed_at IS NULL"
      ).bind(now, stateHash, now).run();
    } catch { return appRedirect("setup_required"); }
    if (Number(consumed.meta?.changes || 0) !== 1) return appRedirect("invalid_state");
    if (url.searchParams.has("error") || !code || code.length > 2048 || !(await credentialsReady(env))) return appRedirect("authorization_failed");
    try {
      const connection = await exchangeCode(code, env);
      const encryptedToken = await encryptToken(connection.token, env);
      await env.DB.prepare(
        "INSERT INTO instagram_integrations(platform, instagram_user_id, username, encrypted_access_token, scopes_json, token_expires_at, token_issued_at, connected_at, updated_at) VALUES ('instagram', ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(platform) DO UPDATE SET instagram_user_id = excluded.instagram_user_id, username = excluded.username, encrypted_access_token = excluded.encrypted_access_token, scopes_json = excluded.scopes_json, token_expires_at = excluded.token_expires_at, token_issued_at = excluded.token_issued_at, connected_at = excluded.connected_at, updated_at = excluded.updated_at, auto_publish_enabled = 0"
      ).bind(connection.instagramUserId, connection.username, encryptedToken, JSON.stringify(connection.scopes), connection.expiresAt, now, now, now).run();
      await env.DB.prepare("INSERT INTO activity_log(event, details, created_at) VALUES (?, ?, ?)")
        .bind("instagram_oauth_connected", JSON.stringify({ instagram_user_id: connection.instagramUserId, username: connection.username, scopes: connection.scopes, token_expires_at: connection.expiresAt }), now).run();
      return appRedirect("success");
    } catch {
      return appRedirect("authorization_failed");
    }
  }

  if (!env.DB) return json({ error: "Banco D1 não configurado." }, 503);

  if (url.pathname === "/integrations/instagram/auto-publish" && request.method === "POST") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "JSON inválido." }, 400); }
    if (typeof body.enabled !== "boolean") return json({ error: "Informe enabled como verdadeiro ou falso." }, 400);
    let connection;
    try {
      connection = await env.DB.prepare("SELECT instagram_user_id, scopes_json, token_expires_at FROM instagram_integrations WHERE platform = 'instagram' LIMIT 1").first();
      await env.DB.prepare("SELECT auto_publish_enabled FROM instagram_integrations LIMIT 0").all();
    } catch { return json({ error: "A migração 0026 ainda não foi aplicada." }, 503); }
    if (!connection) return json({ error: "Conecte primeiro a conta profissional do Instagram." }, 409);
    if (body.enabled) {
      const scopes = (() => { try { const parsed = JSON.parse(connection.scopes_json || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; } })();
      if (!REQUIRED_SCOPES.every(scope => scopes.includes(scope))) return json({ error: "A conta não concedeu as permissões mínimas de publicação. Reconecte a conta." }, 409);
      if (Date.parse(connection.token_expires_at || "") <= Date.now()) return json({ error: "A conexão expirou. Reconecte a conta antes de ativar." }, 409);
    }
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE instagram_integrations SET auto_publish_enabled = ?, updated_at = ? WHERE platform = 'instagram'")
      .bind(body.enabled ? 1 : 0, now).run();
    await env.DB.prepare("INSERT INTO activity_log(event, details, created_at) VALUES (?, ?, ?)")
      .bind("instagram_auto_publish_setting_changed", JSON.stringify({ enabled: body.enabled, instagram_user_id: connection.instagram_user_id }), now).run();
    return json({ enabled: body.enabled, message: body.enabled ? "Publicação automática habilitada para a conta comercial. Cada postagem agendada não exigirá nova confirmação." : "Publicação automática pausada. Nenhum conteúdo novo será enviado." });
  }

  if (url.pathname === "/integrations/instagram/readiness" && request.method === "GET") {
    const configured = await credentialsReady(env);
    const encryptionConfigured = Boolean(await encryptionKey(env));
    let stateTableReady = false;
    try { await env.DB.prepare("SELECT state_hash FROM instagram_oauth_states LIMIT 1").first(); stateTableReady = true; } catch {}
    const connection = await readConnection(env);
    const missing = [];
    if (!String(env.INSTAGRAM_APP_ID || "").trim()) missing.push("Instagram App ID da Meta");
    if (!String(env.INSTAGRAM_APP_SECRET || "").trim()) missing.push("Instagram App Secret da Meta");
    if (!encryptionConfigured) missing.push("Chave de criptografia de 32 bytes no Cloudflare Worker");
    if (!stateTableReady) missing.push("Migração D1 0016");
    return json({
      platform: "instagram",
      stage: "oauth_foundation",
      oauth_implemented: true,
      authorization_available: configured && stateTableReady,
      publication_enabled: Boolean(connection?.auto_publish_enabled),
      auto_publish_enabled: Boolean(connection?.auto_publish_enabled),
      connected: Boolean(connection?.instagram_user_id),
      account: connection ? { id: connection.instagram_user_id, username: connection.username, token_expires_at: connection.token_expires_at, connected_at: connection.connected_at, scopes: (() => { try { return JSON.parse(connection.scopes_json || "[]"); } catch { return []; } })() } : null,
      credentials: {
        meta_app_id_configured: Boolean(String(env.INSTAGRAM_APP_ID || "").trim()),
        meta_app_secret_configured: Boolean(String(env.INSTAGRAM_APP_SECRET || "").trim()),
        encryption_key_configured: encryptionConfigured
      },
      missing_configuration: missing,
      redirect_uri: REDIRECT_URI,
      message: connection ? (connection.auto_publish_enabled ? "Publicação automática ativada para a conta comercial." : "Conta profissional conectada. Ative a publicação automática uma única vez para permitir o envio programado.") : "OAuth implementado; a autorização depende da configuração do aplicativo Meta."
    });
  }

  if (url.pathname === "/integrations/instagram/oauth/start" && request.method === "GET") {
    if (!(await credentialsReady(env))) return json({ error: "Configure o Instagram App ID, App Secret e a chave de criptografia nos secrets do Worker." }, 503);
    try { await env.DB.prepare("SELECT state_hash FROM instagram_oauth_states LIMIT 1").first(); }
    catch { return json({ error: "A migração D1 0016 ainda não foi aplicada." }, 503); }
    const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const stateHash = await sha256(state);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    await env.DB.prepare("DELETE FROM instagram_oauth_states WHERE expires_at <= ? OR consumed_at IS NOT NULL").bind(now.toISOString()).run();
    await env.DB.prepare("INSERT INTO instagram_oauth_states(state_hash, expires_at, created_at) VALUES (?, ?, ?)")
      .bind(stateHash, expiresAt, now.toISOString()).run();
    const authorize = new URL("https://www.instagram.com/oauth/authorize");
    authorize.searchParams.set("client_id", String(env.INSTAGRAM_APP_ID));
    authorize.searchParams.set("redirect_uri", REDIRECT_URI);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("scope", REQUIRED_SCOPES.join(","));
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("enable_fb_login", "false");
    return json({ authorization_url: authorize.toString(), expires_at: expiresAt, message: "Autorização oficial da Meta; nenhuma publicação será feita neste fluxo." });
  }

  if (url.pathname === "/integrations/instagram/disconnect" && request.method === "POST") {
    const result = await env.DB.prepare("DELETE FROM instagram_integrations WHERE platform = 'instagram'").run();
    await env.DB.prepare("DELETE FROM instagram_oauth_states").run();
    await env.DB.prepare("INSERT INTO activity_log(event, details, created_at) VALUES (?, ?, ?)")
      .bind("instagram_oauth_disconnected", JSON.stringify({ removed: Number(result.meta?.changes || 0) }), new Date().toISOString()).run();
    return json({ disconnected: true, message: "A conexão local foi removida. Revogue também o acesso do aplicativo nas configurações da Meta para encerrar a autorização externa." });
  }

  return json({ error: "Rota de integração do Instagram não encontrada." }, 404);
}
