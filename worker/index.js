/* Serves the static site (dist/, via the ASSETS binding) and two dynamic routes:
   /dl/<16 hex>?n=<title>  ->  R2 object audio/<hex>.m4a with Content-Disposition: attachment, so the lesson page's
   «تحميل» button saves the file under the lesson's title instead of opening it in a new tab (cross-origin `download` is ignored).
   /health                 ->  200 when the site, its data and the audio bucket answer, else 503 (for an uptime monitor).
   /progress/r2.json       ->  what is in the bucket right now (files, bytes, newest upload, uploads in the last hour), for the
                               /progress/ page; worked out at most once a minute (the Worker cache keeps it 60 s). */
const KEY = /^\/dl\/([0-9a-f]{16})$/;
const BAD = /[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩/\\:*?"<>|]/g;

export const fileName = n => (String(n || "").replace(BAD, " ").replace(/\s+/g, " ").trim().slice(0, 120).trim() || "lesson") + ".m4a";
export const disposition = name => `attachment; filename="lesson.m4a"; filename*=UTF-8''` +
  encodeURIComponent(name).replace(/['()]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/* The bucket's public address (MEDIA_BASE in wrangler.jsonc "vars", the same value as in .env for tools/fetch_audio.py). */
export async function health(env, fetcher = fetch) {
  const t = () => AbortSignal.timeout(8000);
  const check = async f => { try { return await f() ? "ok" : "fail"; } catch (e) { return "fail"; } };
  const r = {
    site: await check(async () => (await env.ASSETS.fetch(new Request("https://site.invalid/"))).ok),
    data: await check(async () => (await env.ASSETS.fetch(new Request("https://site.invalid/data/library.json"))).ok),
  };
  let key = "";
  r.audio_bucket = await check(async () => (key = (await env.MEDIA.list({ prefix: "audio/", limit: 1 })).objects[0]?.key || ""));
  const base = String(env.MEDIA_BASE || "").replace(/\/$/, "");
  r.audio_public = key && base.startsWith("https://") ? await check(async () => (await fetcher(`${base}/${key}`, { method: "HEAD", signal: t() })).ok) : "fail";
  const ok = ["site", "data", "audio_bucket", "audio_public"].every(k => r[k] === "ok");
  return new Response(JSON.stringify({ ok, ...r, time: new Date().toISOString() }), { status: ok ? 200 : 503,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

/* Lists audio/ in the bucket (1,000 keys a call) and sums it up. Only counts and times leave the Worker, no keys. */
export async function r2Stats(env, now = Date.now()) {
  let cursor, count = 0, bytes = 0, newest = 0, lastHour = 0, calls = 0;
  do {
    const page = await env.MEDIA.list({ prefix: "audio/", limit: 1000, cursor });
    for (const o of page.objects) {
      const up = o.uploaded ? new Date(o.uploaded).getTime() : 0;
      count++; bytes += o.size || 0; if (up > newest) newest = up; if (up >= now - 3600e3) lastHour++;
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && ++calls < 50);
  return { count, bytes, newest: newest ? new Date(newest).toISOString() : null, last_hour: lastHour, time: new Date(now).toISOString() };
}

async function r2Json(env, ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request("https://cache.invalid/progress/r2.json");
  const hit = cache && await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  let body;
  try { body = JSON.stringify(await r2Stats(env)); } catch (e) {
    return new Response(JSON.stringify({ error: "bucket unavailable" }), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
  if (cache) { const put = cache.put(key, new Response(body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } })); ctx?.waitUntil ? ctx.waitUntil(put) : await put; }
  return new Response(body, { headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), m = KEY.exec(url.pathname);
    if (url.pathname === "/health") return health(env);
    if (url.pathname === "/progress/r2.json") return r2Json(env, ctx);
    if (!m) return env.ASSETS.fetch(req);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    const obj = await env.MEDIA.get(`audio/${m[1]}.m4a`);
    if (!obj) return new Response("not found", { status: 404 });
    return new Response(req.method === "HEAD" ? null : obj.body, { headers: {
      "content-type": "audio/mp4", "content-length": String(obj.size), "content-disposition": disposition(fileName(url.searchParams.get("n"))),
      "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  },
};
