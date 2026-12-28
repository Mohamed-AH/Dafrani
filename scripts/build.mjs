#!/usr/bin/env node
/* Pre-renders the site: site/ (+ data) -> dist/ with one real HTML file per page, sitemap.xml, robots.txt, _redirects, 404.html.
   No dependencies. Run:  node scripts/build.mjs   (wrangler.jsonc runs it automatically on every deploy). */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { init, setAnnouncements, setArticles, applyMedia, mergeLibraries, state, SITE, OFFICIAL_NAME, SHORT_NAME, byId, seriesById, SECTIONS, secById, isFlat, href, setSchedule, hasSchedule, hasDocs, CONTACT } from "../site/js/core.js";
import { resolve, notFoundPage, chromeTop, chromeBottom, footer, headHtml } from "../site/js/views.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "site"), OUT = path.join(ROOT, "dist");
const readJSON = (f, optional = false) => { try { return JSON.parse(fs.readFileSync(path.join(SRC, f), "utf8")); } catch (e) { if (optional) return null; throw e; } };

const t0 = Date.now();
/* MEDIA_JSON=<file>: build with another media manifest (tests/player_check.mjs uses tests/fixtures/media.json) */
const MEDIA = process.env.MEDIA_JSON ? JSON.parse(fs.readFileSync(path.resolve(process.env.MEDIA_JSON), "utf8")) : readJSON("data/media.json", true);
const ALL = mergeLibraries(readJSON("data/library.json", true), readJSON("data/books.json", true));   // library.json: tools/import_telegram.py, from the three channel exports; books.json: the Sheikh's printed books (dafrani.net)
/* Once data/media.json exists, only hosted lessons are published: a lesson with no file there, and a series with none hosted,
   wait until tools/fetch_audio.py has copied its audio to R2. Before that (no media.json) every lesson is published and links
   to its Telegram post. SHOW_UNHOSTED=1 keeps them all; MEDIA_JSON test builds keep all. */
const hosted = MEDIA && Object.keys(MEDIA).length && !process.env.SHOW_UNHOSTED && !process.env.MEDIA_JSON ? new Set(applyMedia(ALL, MEDIA).lessons.filter(l => l.src).map(l => l.id)) : null;
const LIB = hosted ? (ls => ({ ...ALL, lessons: ls, series: (ALL.series || []).filter(s => ls.some(l => l.series === s.id)) }))((ALL.lessons || []).filter(l => hosted.has(l.id))) : ALL;
if (hosted) console.log(`${(ALL.lessons || []).length - LIB.lessons.length} lessons wait for hosted audio (SHOW_UNHOSTED=1 shows them)`);
init(readJSON("catalogue.json"), LIB, readJSON("data/bio.json", true), MEDIA);
const DB = state.DB;
setAnnouncements(readJSON("data/announcements.json", true));   // posters whose end date has passed are left out
setArticles(readJSON("data/articles.json", true));   // tools/build_articles.py, from data/articles/*.txt
setSchedule(readJSON("data/schedule.json", true));   // the weekly timetable: no file (or no lessons in it), no /schedule/ page

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true, filter: s => !/[\\/]shell\.html$/.test(s) && !/[\\/]data[\\/](media|books)\.json$/.test(s) });   // the manifest stays out of dist: the merged library below carries the mirrored links

const shell = fs.readFileSync(path.join(SRC, "shell.html"), "utf8");
const fill = (tpl, map) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => map[k]);   // single pass: page content is never re-scanned for placeholders
const render = p => fill(shell, { HEAD: headHtml(p), TOP: chromeTop(p.nav), MAIN: p.html, FOOT: footer(), BOTTOM: chromeBottom(p.nav), ROUTE: p.path, TAIL: "" });
const write = (rel, html) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
write("data/library.json", JSON.stringify(applyMedia(LIB, MEDIA)));   // the one library file browsers load: all sources merged, mirrored links applied
{ /* CSP: allow audio only from the hosts our own copies live on (MEDIA_BASE of tools/fetch_audio.py) */
  const hosts = [...new Set(Object.values(MEDIA || {}).map(m => { try { const u = new URL(m.url); return u.protocol === "https:" ? u.origin : ""; } catch { return ""; } }).filter(Boolean))].sort();
  const hf = path.join(OUT, "_headers");
  fs.writeFileSync(hf, fs.readFileSync(hf, "utf8").replace(/media-src ([^;]*)/, (_, cur) => "media-src " + [...new Set([...cur.trim().split(/\s+/), ...hosts])].join(" ")));   // keeps the hosts _headers already lists
}

{ /* /progress/ (site/progress/, unlisted): how far tools/fetch_audio.py has got. data/progress.json lists the lessons it has to host,
     by channel, with their durations and series, and what was hosted when this build ran. The page reads the live state
     (media.json and its commit list) from GitHub when it opens, and falls back to this snapshot. */
  const RAW = readJSON("data/library.json", true) || {}, POST = /^https:\/\/t\.me\/(?:c\/)?([A-Za-z0-9_]{4,32})\/(\d+)$/;
  const skip = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data/no_audio.json"), "utf8")); } catch { return {}; } })();
  const series = (RAW.series || []).map(s => [s.id, s.title]), sIdx = new Map(series.map(([id], i) => [id, i]));
  const channels = {};
  for (const l of RAW.lessons || []) {   // the same choice as todo_list() in tools/fetch_audio.py, without "not hosted yet"
    const m = l.kind === "audio" && !l.src && POST.exec(l.tg || "");
    if (!m || Object.prototype.hasOwnProperty.call(skip, l.tg)) continue;
    const c = channels[m[1]] ||= { ids: [], dur: [], ser: [], hosted: [] };
    c.ids.push(+m[2]); c.dur.push(Number.isFinite(l.duration) ? Math.round(l.duration) : 0); c.ser.push(sIdx.has(l.series) ? sIdx.get(l.series) : -1);
    if (MEDIA && Object.prototype.hasOwnProperty.call(MEDIA, l.tg)) c.hosted.push(+m[2]);
  }
  let lastBatch = null;   // the last commit that changed media.json, if this checkout has git history (a shallow clone usually still has it)
  try { lastBatch = execFileSync("git", ["-C", ROOT, "log", "-1", "--format=%cI%x09%s", "--", "site/data/media.json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null; } catch {}
  const bytes = Object.values(MEDIA || {}).reduce((a, m) => a + (Number.isFinite(m?.size) ? m.size : 0), 0);
  write("data/progress.json", JSON.stringify({ built: new Date().toISOString(), repo: process.env.PROGRESS_REPO || "Mohamed-AH/dafrani",
    branch: process.env.PROGRESS_BRANCH || "claude/dafrani-site", last_batch: lastBatch && { at: lastBatch.split("\t")[0], msg: lastBatch.split("\t")[1] || "" },
    hosted_bytes: bytes, series, channels }));
}

/* routes */
const routes = ["/", "/library/", "/search/"];
if (DB.books.length) routes.push("/books/");
if (state.articles.length) routes.push(href.articles(), ...state.articles.map(a => href.article(a.id)));
if (state.bio) routes.push("/about/");
if (state.ann.length) routes.push("/announcements/");   // no page (and no sitemap entry) while there are no posters
if (hasDocs()) routes.push("/tazkiyat/");
if (CONTACT) routes.push("/contact/", "/contact/sent/", "/contact/error/");
if (hasSchedule()) routes.push("/schedule/");
for (const s of SECTIONS) if (s.id !== "books" && !isFlat(s.id) && DB.series.some(x => x.sec === s.id)) routes.push(`/section/${s.id}/`);
for (const s of DB.series) routes.push(href.series(s.id));
for (const l of DB.lessons) routes.push(href.lesson(l.id));

const indexable = [];
let bad = 0;
for (const r of routes) {
  const p = resolve(r);
  if (p.status !== 200) { console.error("!! route did not resolve:", r); bad++; continue; }
  write(r.replace(/^\//, "") + "index.html", render(p));
  if (!p.noindex) indexable.push(r);
}
write("404.html", render(notFoundPage()));

/* web app manifest: what Android / desktop Chrome use when the site is added to the home screen (iOS reads the apple-* tags in
   shell.html instead). The icons come from tools/make_icons.mjs. */
write("manifest.webmanifest", JSON.stringify({
  id: "/", name: OFFICIAL_NAME, short_name: SHORT_NAME, description: resolve("/").description,
  lang: "ar", dir: "rtl", start_url: "/", scope: "/", display: "standalone", orientation: "any",
  background_color: "#0b1a1c", theme_color: "#0b1a1c", categories: ["education", "books"],
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2) + "\n");

/* sitemap / robots / redirects */
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map(r => `  <url><loc>${SITE}${r}</loc></url>`).join("\n")}\n</urlset>\n`);
// Preview stage (until the Sheikh approves the site and it has its own domain): ask search engines to stay away. PUBLIC=1 opens it.
write("robots.txt", process.env.PUBLIC ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n");
const flat = SECTIONS.filter(s => s.id !== "books" && isFlat(s.id) && DB.series.some(x => x.sec === s.id));
const moved = {};   // series merged into another (old links keep working): { oldId: newId }
/* a lesson hidden as a copy of another ("same_as" in data/telegram_overrides.json) sends its old link to the one kept */
const copies = Object.entries((() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data/telegram_overrides.json"), "utf8")); } catch { return {}; } })())
  .filter(([a, o]) => o && o.publish === false && typeof o.same_as === "string" && !byId[a] && byId[o.same_as]).map(([a, o]) => `${href.lesson(a)} ${href.lesson(o.same_as)} 301`);
write("_redirects", [...flat.map(s => `/section/${s.id}/ ${href.section(s)} 301`),
  ...Object.entries(moved).filter(([a, b]) => !seriesById[a] && seriesById[b]).map(([a, b]) => `${href.series(a)} ${href.series(b)} 301`), ...copies].join("\n") + "\n");

console.log(`built ${routes.length + 1} pages (${indexable.length} in sitemap) in ${Date.now() - t0} ms -> dist/` + (bad ? `  [${bad} FAILED]` : ""));
process.exit(bad ? 1 : 0);
