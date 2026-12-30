// Sends the reading reminder to devices whose time has come (see due_reading_reminders()).
// Settings: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, REMINDER_SECRET (same value as in Vault).
// Deploy with verify_jwt = false: GET only returns the public key, POST needs the secret.
import { encrypt, vapid } from "./webpush.js";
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
type Row = { user_id: string; endpoint: string; p256dh: string; auth: string; lang: string };

Deno.serve(async (req: Request) => {
  const headers = { "content-type": "application/json", "access-control-allow-origin": "*" };
  if (req.method === "GET") {
    const key = env("VAPID_PUBLIC_KEY");
    return new Response(JSON.stringify(key ? { key } : { error: "off" }), { status: key ? 200 : 503, headers });
  }
  if (req.method !== "POST" || !same(req.headers.get("x-reminder-secret") ?? "", env("REMINDER_SECRET"))) return new Response("Forbidden", { status: 403 });
  const due = await db("rpc/due_reading_reminders", "POST", {});
  if (!due.ok) return new Response("Database error", { status: 500 });
  let sent = 0, removed = 0, failed = 0;
  const one = async (r: Row) => {
    const at = `reading_reminders?user_id=eq.${r.user_id}&endpoint=eq.${encodeURIComponent(r.endpoint)}`;
    // marked first, so that a slow run can never send the same reminder twice
    const mark = await db(at, "PATCH", { last_sent: new Date().toISOString() });
    if (!mark.ok) { failed++; return; }
    const [title, body] = TEXT[r.lang] ?? TEXT.sk;
    const res = await fetch(r.endpoint, {
      method: "POST", redirect: "error",
      headers: {
        "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "3600", urgency: "normal",
        authorization: await vapid(r.endpoint, "https://bible-tracker-tau-two.vercel.app", env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY")),
      },
      body: await encrypt(r.p256dh, r.auth, JSON.stringify({ title, body })),
    });
    if (res.ok) sent++;
    else if (res.status === 404 || res.status === 410) { await db(at, "DELETE"); removed++; }
    else { failed++; console.error("push", new URL(r.endpoint).host, res.status); }
  };
  const rows: Row[] = await due.json();
  for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map((r) => one(r).catch(() => { failed++; })));
  return new Response(JSON.stringify({ sent, removed, failed }), { headers });
});
