const ALLOWED_ORIGINS = new Set([
  "https://bible-tracker-tau-two.vercel.app",
  "https://bible-tracker-git-main-bible-tracker.vercel.app",
  "https://bible-tracker-bible-tracker.vercel.app"
]);

Deno.serve((req: Request) => {
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response("Forbidden", { status: 403, headers: { "Vary": "Origin" } });
    return new Response(null, { status: 204, headers });
  }
  return new Response(JSON.stringify({
    error: "This import endpoint has been retired. Use the canonical bible-translation-import endpoint."
  }), { status: 410, headers });
});
