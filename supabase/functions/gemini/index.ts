// Shared Gemini key for people without their own key. The key lives only in the function's
// settings (GEMINI_API_KEY) and is never sent to the browser. Prompts are not stored or logged.
// Deploy with verify_jwt = false: people without an account may use it too, within the limits.
const env = (k: string) => Deno.env.get(k) ?? "";
const ORIGINS = new Set([
  "https://bible-tracker-test.vercel.app",
  "https://bible-tracker-tau-two.vercel.app",
  "https://bible-tracker-bible-tracker.vercel.app",
  "https://bible-tracker-git-main-bible-tracker.vercel.app",
]);
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
const MAX_PROMPT = 20000;
const limit = (k: string, d: number) => { const n = Number(env(k)); return env(k) !== "" && Number.isInteger(n) && n >= 0 ? n : d; };

const hash = async (s: string) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
};
// signed-in people count by account, others by network address; only a daily hash is kept
async function person(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  let id = "";
  if (token.split(".").length === 3) {
    const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", {
      headers: { apikey: env("SUPABASE_SERVICE_ROLE_KEY"), authorization: "Bearer " + token },
    }).catch(() => null);
    if (r?.ok) id = "u:" + (await r.json()).id;
  }
  if (!id) id = "ip:" + (req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",").pop()!.trim());
  return await hash(new Date().toISOString().slice(0, 10) + "|" + env("SUPABASE_SERVICE_ROLE_KEY") + "|" + id);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "", ok = ORIGINS.has(origin);
  const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "Origin" };
  if (ok) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-headers"] = "authorization, apikey, content-type";
    headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
  }
  const send = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (!ok) return send(403, { code: "forbidden" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const key = env("GEMINI_API_KEY");
  if (req.method === "GET") return send(200, { on: !!key });
  if (req.method !== "POST") return send(405, { code: "method" });
  if (!key) return send(503, { code: "off" });

  const raw = await req.text();
  if (raw.length > MAX_PROMPT * 3) return send(413, { code: "too_long" });
  let prompt = "";
  try { prompt = String(JSON.parse(raw).prompt ?? "").trim(); } catch { /* handled below */ }
  if (!prompt) return send(400, { code: "bad_request" });
  if (prompt.length > MAX_PROMPT) return send(413, { code: "too_long" });

  const take = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/take_ai_request", {
    method: "POST",
    headers: { "content-type": "application/json", apikey: env("SUPABASE_SERVICE_ROLE_KEY"), authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY") },
    body: JSON.stringify({ p_who: await person(req), p_person: limit("AI_DAILY_PERSON", 30), p_total: limit("AI_DAILY_TOTAL", 300) }),
  }).catch(() => null);
  // without a working counter nothing is sent to Gemini
  if (!take?.ok) return send(503, { code: "server_error" });
  const verdict = await take.json();
  if (verdict !== "ok") return send(429, { code: verdict === "person" ? "limit_person" : "limit_total" });

  let code = "server_error";
  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.25, maxOutputTokens: 8192 },
      }),
    }).catch(() => null);
    if (!r) continue;
    if (!r.ok) {
      // only the status is logged, never the prompt or the key
      console.error("gemini", model, r.status);
      if ([400, 401, 403].includes(r.status)) { code = "key_problem"; break; }
      code = r.status === 429 ? "rate_limited" : "server_error";
      continue;
    }
    const data = await r.json().catch(() => ({}));
    const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
    if (text) return send(200, { text });
    code = "empty_response";
  }
  return send(502, { code });
});
