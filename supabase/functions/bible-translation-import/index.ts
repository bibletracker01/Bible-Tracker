import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMIN_UID = "3bca70da-1a82-4b5b-b693-1f28cef673b1";
const ALLOWED_CODES = new Set(["roh", "slb", "seb", "ssv", "cep", "bkr", "b21", "csp"]);
const ALLOWED_ORIGINS = new Set([
  "https://bible-tracker-tau-two.vercel.app",
  "https://bible-tracker-git-main-bible-tracker.vercel.app",
  "https://bible-tracker-bible-tracker.vercel.app"
]);

function headers(origin: string) {
  const h: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (ALLOWED_ORIGINS.has(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function reply(body: unknown, status = 200, origin = "") {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";

  if (req.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403, headers: { "Vary": "Origin" } });
    return new Response(null, { status: 204, headers: headers(origin) });
  }

  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply({ error: "Origin not allowed" }, 403, origin);
  if (req.method !== "POST") return reply({ error: "POST required" }, 405, origin);

  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return reply({ error: "Prihlás sa do Bible Tracker ako správca importu." }, 401, origin);

    const authClient = createClient(PROJECT_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: { user }, error: userError } = await authClient.auth.getUser(token);
    if (userError || !user || user.id !== ADMIN_UID) {
      return reply({ error: "Import je povolený iba správcovi Bible Tracker." }, 403, origin);
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return reply({ error: "Neplatný JSON." }, 400, origin);
    }

    const code = String(body?.code || "");
    if (!ALLOWED_CODES.has(code)) return reply({ error: "Neznámy kód prekladu." }, 400, origin);

    const admin = createClient(PROJECT_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    if (body.action === "finalize") {
      const { data, error } = await admin.rpc("finalize_bible_translation", { p_code: code });
      if (error) return reply({ error: error.message }, 409, origin);
      return reply({ ok: true, code, books: data }, 200, origin);
    }

    const translation = String(body.translation || "").slice(0, 160);
    const source = String(body.source || "").slice(0, 200);
    const language = String(body.language || "").slice(0, 8);
    const books = body.books;

    if (!translation || !Array.isArray(books) || books.length < 1 || books.length > 8) {
      return reply({ error: "Dávka musí obsahovať 1 až 8 kníh." }, 400, origin);
    }

    const rows = books.map((b: any) => ({
      code,
      book_index: Number(b?.book_index),
      name: String(b?.name || "").slice(0, 120),
      chapters: (Array.isArray(b?.chapters) ? b.chapters : []).map((ch: any) => ({
        chapter: Number(ch?.number ?? ch?.chapter),
        verses: (Array.isArray(ch?.verses) ? ch.verses : []).map((v: any) => ({
          verse: Number(v?.number ?? v?.verse),
          text: String(v?.text ?? "")
        }))
      }))
    }));

    for (const row of rows) {
      if (!Number.isInteger(row.book_index) || row.book_index < 0 || row.book_index > 65 ||
          !row.name || !row.chapters.length || row.chapters.length > 200) {
        return reply({ error: "Neplatná štruktúra knihy: " + row.name }, 400, origin);
      }
      for (const ch of row.chapters) {
        if (!Number.isInteger(ch.chapter) || ch.chapter < 1 || !ch.verses.length || ch.verses.length > 250) {
          return reply({ error: "Neplatná kapitola v knihe " + row.name }, 400, origin);
        }
        for (const v of ch.verses) {
          if (!Number.isInteger(v.verse) || v.verse < 1 || typeof v.text !== "string") {
            return reply({ error: "Neplatný verš v knihe " + row.name }, 400, origin);
          }
        }
      }
    }

    const { error: metaError } = await admin.from("bible_translations").upsert({
      code,
      translation,
      source,
      payload: { translation, source, language, books: [] },
      is_complete: false,
      updated_at: new Date().toISOString()
    }, { onConflict: "code" });
    if (metaError) return reply({ error: "Metadata: " + metaError.message }, 500, origin);

    const { error: booksError } = await admin.from("bible_translation_books")
      .upsert(rows, { onConflict: "code,book_index" });
    if (booksError) return reply({ error: booksError.message }, 500, origin);

    return reply({
      ok: true,
      code,
      uploaded: rows.length,
      first: rows[0].book_index,
      last: rows[rows.length - 1].book_index
    }, 200, origin);
  } catch (error) {
    return reply({ error: String((error as Error)?.message || error) }, 500, origin);
  }
});
