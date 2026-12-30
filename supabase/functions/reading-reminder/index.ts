// Sends the reading reminder to devices whose time has come (see due_reading_reminders()).
// Also tells the administrator about the use of the shared AI ({alert} from the function gemini).
// Keys and the shared secret are kept in Vault; the notification keys are created here once.
// Deploy with verify_jwt = false: GET only returns the public key, POST needs the secret.
import { b64e, encrypt, vapid } from "./webpush.js";
const env = (k: string) => Deno.env.get(k) ?? "";
const TEXT: Record<string, [string, string]> = {
  sk: ["Čas na Bibliu", "Dnes ešte nemáš zapísané čítanie. Stačí aj jedna kapitola."],
  cs: ["Čas na Bibli", "Dnes ještě nemáš zapsané čtení. Stačí i jedna kapitola."],
  en: ["Time for the Bible", "No reading logged today yet. Even one chapter is enough."],
};
const db = (path: string, method = "GET", body?: unknown) => fetch(env("SUPABASE_URL") + "/rest/v1/" + path, {
  method,
  headers: { "content-type": "application/json", apikey: env("SUPABASE_SERVICE_ROLE_KEY"), authorization: "Bearer " + env("SUPABASE_SERVICE_ROLE_KEY") },
  body: body === undefined ? undefined : JSON.stringify(body),
});
function same(a: string, b: string) {
  if (!b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
type Keys = { secret: string; pub: string; priv: string };
let keys: Keys | null = null;
async function settings(): Promise<Keys | null> {
  if (keys) return keys;
  const read = async (): Promise<Keys> => {
    const r = await db("rpc/push_settings", "POST", {});
    if (!r.ok) throw new Error("settings " + r.status);
    const d = await r.json();
    return { secret: d.reading_reminder_secret ?? "", pub: d.push_public_key ?? "", priv: d.push_private_key ?? "" };
  };
  try {
    let k = await read();
    if (!k.pub) {
      const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
      const p_public = b64e(await crypto.subtle.exportKey("raw", pair.publicKey));
      const p_private = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d;
      // the database keeps the first pair, so two first runs at once end up with the same one
      await db("rpc/init_push_keys", "POST", { p_public, p_private });
      k = await read();
    }
    if (k.secret && k.pub && k.priv) keys = k;
  } catch (e) { console.error(String(e)); }
  return keys;
}
type Alert = { level: number; used: number; limit: number };
const alertText = (a: Alert): [string, string] => {
  const n = `Dnes ${Number(a.used)} otázok, denná hranica je ${Number(a.limit)}.`;
  return a.level === 3 ? ["Google odmietol otázku pre AI", `Spoločný kľúč narazil na limit Googlu. ${n}`]
    : a.level === 2 ? ["Spoločná AI: denná hranica je dosiahnutá", n]
    : ["Spoločná AI: minutých 70 % dennej hranice", n + " Kto koľko minul, nájdeš v Nastaveniach."];
};
type Row = { user_id: string; endpoint: string; p256dh: string; auth: string; lang: string };

Deno.serve(async (req: Request) => {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  if (req.method === "GET") {
    const key = (await settings())?.pub;
    return new Response(JSON.stringify(key ? { key } : { error: "off" }), { status: key ? 200 : 503, headers });
  }
  const k = req.method === "POST" ? await settings() : null;
  if (!k || !same(req.headers.get("x-reminder-secret") ?? "", k.secret)) return new Response("Forbidden", { status: 403 });
  const { alert } = await req.json().catch(() => ({})) as { alert?: Alert };
  const table = alert ? "ai_alert_devices" : "reading_reminders";
  const due = alert ? await db("ai_alert_devices?select=user_id,endpoint,p256dh,auth") : await db("rpc/due_reading_reminders", "POST", {});
  if (!due.ok) return new Response("Database error", { status: 500 });
  let sent = 0, removed = 0, failed = 0;
  const one = async (r: Row) => {
    const at = `${table}?user_id=eq.${r.user_id}&endpoint=eq.${encodeURIComponent(r.endpoint)}`;
    if (!alert) {
      // marked first, so that a slow run can never send the same reminder twice
      const mark = await db(at, "PATCH", { last_sent: new Date().toISOString() });
      if (!mark.ok) { failed++; return; }
    }
    const [title, body] = alert ? alertText(alert) : TEXT[r.lang] ?? TEXT.sk;
    const res = await fetch(r.endpoint, {
      method: "POST", redirect: "error",
      headers: {
        "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: alert ? "43200" : "3600", urgency: "normal",
        authorization: await vapid(r.endpoint, "https://bible-tracker-tau-two.vercel.app", k.pub, k.priv),
      },
      body: await encrypt(r.p256dh, r.auth, JSON.stringify({ title, body, tag: alert ? "bt-ai" : "bt-remind" })),
    });
    if (res.ok) sent++;
    else if (res.status === 404 || res.status === 410) { await db(at, "DELETE"); removed++; }
    else { failed++; console.error("push", new URL(r.endpoint).host, res.status); }
  };
  const rows: Row[] = await due.json();
  for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map((r) => one(r).catch(() => { failed++; })));
  return new Response(JSON.stringify({ sent, removed, failed }), { headers });
});
