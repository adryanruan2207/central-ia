export function getIdempotencyKey(request, body) {
  const header = request.headers.get("Idempotency-Key");
  const supplied = header ?? body?.idempotency_key;
  if (supplied == null || supplied === "") return { key: null, error: null };
  if (typeof supplied !== "string") return { key: null, error: "A chave de idempotência deve ser texto." };
  const key = supplied.trim();
  if (key.length < 8 || key.length > 200 || /[\\r\\n]/.test(key)) {
    return { key: null, error: "A chave de idempotência deve ter entre 8 e 200 caracteres." };
  }
  return { key, error: null };
}

export async function makeIdempotentId(scope, key) {
  const value = String(scope) + ":" + String(key);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return "idem-" + hex;
}
