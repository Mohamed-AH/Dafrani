/* Shared by the browser app and the Node pre-renderer: constants, helpers, data model. No DOM access here. */
import { ICONS, BRANDS } from "./icons.js";

/* Absolute base for link previews (og:image/og:url), canonical links and the sitemap. No domain is chosen yet:
   set SITE_URL in the build environment (DEPLOY.md). The live workers.dev address is the default. */
export const SITE = ((typeof process !== "undefined" && process.env && process.env.SITE_URL) || "https://dafrani.emah84.workers.dev").replace(/\/$/, "");
export const NAME = "الشيخ إبراهيم بن أحمد بن عبدالله ظفراني";
export const NAME_FULL = `${NAME} حفظه الله`;
export const OFFICIAL_PRE = "الموقع الرسمي لفضيلة الشيخ";
export const FULL_NAME = "إبراهيم بن أحمد بن عبدالله ظفراني";
export const ROLE = "";   // the team's wording for his posts, when supplied
export const OFFICIAL_NAME = `${OFFICIAL_PRE} ${FULL_NAME}`;
export const SHORT_NAME = "ظفراني";   // the name under the home-screen icon (manifest short_name, apple-mobile-web-app-title in shell.html)
export const YT_CHANNEL = "";
export const TG_CHANNEL = "https://t.me/ebrahimdafrani";
export const TG_CHANNEL_2 = "https://t.me/doros_dafrani";
export const TG_CHANNEL_3 = "https://t.me/khutb_dafrani";
/* The Sheikh's accounts, only as the channels' own posts link them. k = icon (BRANDS in icons.js, or a Lucide name), s = short label. */
export const LINKS = [
  { t: "قناة الشيخ على تيليجرام", s: "تيليجرام", k: "telegram", h: TG_CHANNEL },
  { t: "قناة تسجيلات الدروس", s: "الدروس", k: "telegram", h: TG_CHANNEL_2 },
  { t: "قناة الخطب", s: "الخطب", k: "telegram", h: TG_CHANNEL_3 },
  { t: "موقع الشيخ dafrani.net", s: "الموقع", k: "globe", h: "https://dafrani.net/" },
];
/* «تواصل معنا» is off (CONTACT below); these strings stay for when the form is turned on. */
export const CONTACT_MSG = {
  sent: "وصلت رسالتك، جزاك الله خيرًا. سيصلك الرد على بريدك إن شاء الله.",
  name: "اكتب اسمك.", email: "اكتب بريدًا إلكترونيًا صحيحًا ليصلك الرد عليه.", message: "الرسالة قصيرة جدًا، اكتب سؤالك أو ملاحظتك.",
  busy: "أرسلت عدة رسائل في وقت قصير، حاول بعد دقيقة.", net: "تعذّر الاتصال، تحقق من الإنترنت ثم أعد المحاولة.",
  fail: "تعذّر إرسال الرسالة الآن، حاول لاحقًا.",
};

/* ───────── Site structure ─────────  Every series belongs to one section (series.sec, set by tools/import_telegram.py). */
export const SECTIONS = [
  { id: "tafsir",   title: "التفسير",                   icon: "book-marked",  desc: "دروس التفسير والتعليق على كتبه." },
  { id: "hadith",   title: "الحديث وشروحه",             icon: "library-big",  desc: "التعليق على كتب السنة: الصحيحين والسنن والمسانيد والأجزاء الحديثية." },
  { id: "aqeedah",  title: "العقيدة",                   icon: "book-open",    desc: "التعليق على كتب الاعتقاد." },
  { id: "fiqh",     title: "الفقه",                     icon: "file-text",    desc: "دروس الفقه وأحكامه." },
  { id: "ulum",     title: "علوم الحديث واللغة والآداب", icon: "compass",      desc: "مصطلح الحديث، والعربية، وآداب طالب العلم." },
  { id: "tarikh",   title: "السيرة والتاريخ",           icon: "scroll-text",  desc: "السيرة النبوية والتاريخ والتراجم." },
  { id: "sard",     title: "مجالس السرد",               icon: "headphones",   desc: "مجالس سرد كتب السنة وقراءتها على الشيخ، ومنها مجالس رمضان." },
  { id: "khutab",   title: "الخطب",                     icon: "mic-vocal",    desc: "خطب الجمعة والمناسبات." },
  { id: "mufradat", title: "دروس مفردة",                icon: "file-text",    desc: "دروس وكلمات مفردة ليست في سلسلة." },
  { id: "books",    title: "الكتب",                     icon: "book-open",    desc: "مؤلفات الشيخ." },
];
const UNIT = {};   // numbered-lesson label per series
/* a series' own description on its page (else its section's): from the posts, set by the importer */
const SERIES_DESC = {};
/* Series covers: a fixed colour per series (COVER) or one from the palette by position. All pass AA with white text. */
export const COVER = {};
export const COVER_PALETTE = ["#1d3b3d", "#9c3a1c", "#5b4a14", "#3d2f4f", "#24474a", "#7a2e22", "#4a3b17", "#283c2a", "#5e2a33"];   // ink teal, vermilion, saffron-brown, indigo-ink
export const PAGE = 60;

/* ───────── Data (filled by init) ─────────  lookup tables have no prototype: "__proto__" is not an id */
export const state = { DB: null, bio: null, ann: [], articles: [] };
export const byId = Object.create(null), seriesById = Object.create(null), secById = Object.create(null), articleById = Object.create(null);

/* Make our own R2 copy (tools/mirror_media.py -> data/media.json) the primary link and keep the original as src_alt / url_alt.
   The build applies this once and writes the merged library to dist/, so browsers never download the (large) manifest. */
export function applyMedia(lib = {}, media = null) {
  const mm = media && typeof media === "object" ? media : null;
  if (!mm) return lib;
  const mine = u => { const m = Object.prototype.hasOwnProperty.call(mm, u) ? mm[u] : null; return m && typeof m.url === "string" && m.url.startsWith("https://") ? m.url : ""; };
  return { ...lib,
    lessons: (lib.lessons || []).map(l => {
      if (l.src) return mine(l.src) ? { ...l, src: mine(l.src), src_alt: l.src } : l;
      const k = l.tg || (safeYt(l.yt) ? "https://www.youtube.com/watch?v=" + l.yt : "");   // Telegram post, or the video the audio came from
      const u = k && mine(k); if (!u) return l;   // audio fetched by tools/fetch_audio.py / fetch_video_audio.py: play ours, keep the source link
      const d = mm[k].duration; return { ...l, src: u, duration: l.duration || (Number.isInteger(d) && d > 0 ? d : 0) };
    }),
    books: (lib.books || []).map(b => ({ ...b, files: b.files.map(f => mine(f.url) ? { ...f, url: mine(f.url), url_alt: f.url } : f) })) };
}

/* Library files that add to library.json (lessons imported from other sources). */
export const mergeLibraries = (...libs) => libs.filter(Boolean).reduce((a, b) => ({ ...a, ...b, series: [...(a.series || []), ...(b.series || [])], lessons: [...(a.lessons || []), ...(b.lessons || [])], books: [...(a.books || []), ...(b.books || [])] }), {});

export function init(cat, lib = {}, bio = null, media = null) {
  lib = applyMedia(lib, media);
  SECTIONS.forEach(s => secById[s.id] = s);
  const DB = {
    series: [...cat.series, ...(lib.series || [])].map(s => ({ ...s, sec: s.sec || "mufradat", unit: s.unit || UNIT[s.id], description: s.description || SERIES_DESC[s.id] })),
    lessons: [...cat.lessons, ...(lib.lessons || [])].map((l, o) => ({ ...l, kind: l.kind || "audio", date: l.date || "", duration: l.duration || 0, o })),
    books: lib.books || [], updated: cat.updated,
  };
  DB.series.forEach(s => seriesById[s.id] = s);
  DB.lessons = DB.lessons.filter(l => seriesById[l.series]).sort((a, b) => b.date.localeCompare(a.date) || a.o - b.o);   // dated newest-first, undated last
  DB.lessons.forEach(l => byId[l.id] = l);
  /* a video that is the same session as an audio lesson (build_catalogue.py "audio"): each lesson page links to the other */
  DB.lessons.forEach(l => {
    if (l.kind !== "video") return;
    const a = typeof l.audio === "string" ? byId[l.audio] : null;
    if (a && a.kind === "audio") { if (!safeYt(a.yt)) a.yt = l.id; } else delete l.audio;   // its audio lesson is not published
  });
  /* the same title more than once in a series («مجلس من دروس مركز المهاجرين والأنصار بمدغشقر» ×100): tell them apart by their
     number, else their date (not a re-post's date), and by their order (oldest first) among those still alike */
  const groups = new Map();
  DB.lessons.forEach(l => { const k = l.series + "\u0000" + dg(l.title); groups.set(k, [...(groups.get(k) || []), l]); });
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.forEach(l => l.dis = l.n != null ? `${seriesById[l.series].unit || "الدرس"} ${fmtNum(l.n)}` : l.pd ? "" : dayOf(l));
    const seen = new Map(), same = new Map();
    g.forEach(l => same.set(l.dis, (same.get(l.dis) || 0) + 1));
    g.slice().reverse().forEach(l => { if (same.get(l.dis) < 2) return; const k = (seen.get(l.dis) || 0) + 1; seen.set(l.dis, k);
      l.dis2 = (l.dis ? l.dis + "، " : "") + "التسجيل " + fmtNum(k); });
    g.forEach(l => { if (l.dis2) l.dis = l.dis2; delete l.dis2; });
  }
  DB.series.forEach(s => {   // uniform per-series stats, whatever the source
    const ls = DB.lessons.filter(l => l.series === s.id), ds = ls.map(l => l.date).filter(Boolean).sort();
    s.count = ls.length; s.seconds = ls.every(l => l.duration) ? ls.reduce((a, l) => a + l.duration, 0) : 0; s.first = ds[0] || ""; s.last = ds[ds.length - 1] || "";
  });
  DB.series = DB.series.filter(s => s.count > 0);
  state.DB = DB;
  state.bio = bio && typeof bio === "object" && (bio.summary || (Array.isArray(bio.sections) && bio.sections.length)) ? bio : null;   // optional: supplied by the Sheikh's team
  return DB;
}

/* ───────── Articles ─────────  site/data/articles.json (tools/build_articles.py, from data/articles/*.txt): { articles: [{ id, title, body, source?, hd? }] }.
   Whitelisted and length-capped; the body is plain text, one paragraph per line, with three markers (parseBody). Nothing here is HTML. */
const ACLIP = (v, n) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, n);
export function setArticles(raw) {
  const given = raw && typeof raw === "object" && Array.isArray(raw.articles) ? raw.articles : [], seen = new Set();
  state.articles = [];
  for (const k of Object.keys(articleById)) delete articleById[k];
  for (const x of given) {
    if (!x || typeof x !== "object" || !/^[a-z0-9][a-z0-9-]{1,59}$/.test(String(x.id)) || seen.has(x.id)) continue;
    const title = ACLIP(x.title, 250).replace(/\n/g, " "), body = ACLIP(x.body, 40000);
    if (!title || !body) continue;
    seen.add(x.id);
    const hd = /^1[34]\d{2}-(?:[1-9]|1[0-2])-(?:[1-9]|[12]\d|30)$/.test(String(x.hd)) ? String(x.hd) : "";
    const a = { id: String(x.id), title, body, ...(hd ? { hd } : {}), ...(/^https:\/\/dafrani\.net\//.test(String(x.source)) ? { source: String(x.source) } : {}) };
    state.articles.push(a); articleById[a.id] = a;
  }
  return state.articles;
}
/* body text -> blocks: one line = one paragraph; "## " a sub-heading; "**…**" a bold line; "| " a line of verse (consecutive lines join one poem) */
export function parseBody(text) {
  const out = [];
  for (const raw of String(text ?? "").split("\n")) {
    const line = raw.trim(); if (!line) continue;
    let m;
    if ((m = /^\|\s?(.*)$/.exec(line))) { const last = out[out.length - 1]; if (last && last.t === "verse") last.lines.push(m[1]); else out.push({ t: "verse", lines: [m[1]] }); }
    else if ((m = /^##\s+(.+)$/.exec(line))) out.push({ t: "h", text: m[1] });
    else if ((m = /^\*\*(.+)\*\*$/.exec(line))) out.push({ t: "b", text: m[1] });
    else out.push({ t: "p", text: line });
  }
  return out;
}
export const articleText = a => parseBody(a.body).map(b => b.t === "verse" ? b.lines.join(" ") : b.text).join(" ");

/* ───────── Helpers ───────── */
export const ic = (n, s = 20, cls = "") => `<svg class="ic ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ""}</svg>`;
/* An account's icon: a filled brand mark, or a Lucide icon for the rest. */
export const brand = (n, s = 22) => BRANDS[n] ? `<svg class="ic brand" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${BRANDS[n]}"/></svg>` : ic(n, s);
/* The accounts as round icon links (footer, drawer). The full name is the accessible name and the tooltip. */
export const socials = (cls = "") => `<ul class="soc ${cls}" role="list">${LINKS.map(x => `<li><a href="${x.h}" target="_blank" rel="noopener" aria-label="${x.t.includes(x.s) ? x.t : x.s + ": " + x.t}" title="${x.t}" data-k="${x.k}"><span class="soc-i">${brand(x.k, 21)}</span><span class="soc-t">${x.s}</span></a></li>`).join("")}</ul>`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Arabic-insensitive search: drop tashkeel/tatweel, unify alef/ya/ta-marbuta, Arabic digits -> latin
export const norm = s => String(s || "").toLowerCase()
  .replace(/[ً-ٰٟـ]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/داوود/g, "داود")
  .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const nf = new Intl.NumberFormat("ar-EG", { useGrouping: false });
export const fmtNum = n => nf.format(n);
/* A counted noun in correct Arabic: «درس واحد», «درسان», «٣ دروس», «١١ درسًا», «١٠٠ درس» (by the number's last two digits). */
export const NOUNS = {
  lesson: ["درس واحد", "درسان", "دروس", "درسًا", "درس"], series: ["سلسلة واحدة", "سلسلتان", "سلاسل", "سلسلة", "سلسلة"],
  result: ["نتيجة واحدة", "نتيجتان", "نتائج", "نتيجة", "نتيجة"], hour: ["ساعة واحدة", "ساعتان", "ساعات", "ساعة", "ساعة"],
  item: ["مادة واحدة", "مادتان", "مواد", "مادة", "مادة"], article: ["مقالة واحدة", "مقالتان", "مقالات", "مقالةً", "مقالة"], book: ["كتاب واحد", "كتابان", "كتب", "كتابًا", "كتاب"],
  minute: ["دقيقة واحدة", "دقيقتان", "دقائق", "دقيقة", "دقيقة"], day: ["يوم واحد", "يومان", "أيام", "يومًا", "يوم"], sitting: ["مجلس واحد", "مجلسان", "مجالس", "مجلسًا", "مجلس"],
};
export const counted = (n, noun) => {
  const [one, two, few, many, sing] = NOUNS[noun], r = n % 100;
  if (n === 1) return one; if (n === 2) return two;
  return `${fmtNum(n)} ${r >= 3 && r <= 10 ? few : r >= 11 ? many : sing}`;
};
// Dates are shown in the Hijri (Umm al-Qura) calendar only. Input: YYYY-MM-DD.
const HIJRI = "ar-SA-u-ca-islamic-umalqura-nu-arab";
const hijriFull = new Intl.DateTimeFormat(HIJRI, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const hijriYear = new Intl.DateTimeFormat(HIJRI, { year: "numeric", timeZone: "UTC" });
const at = d => new Date(d + "T12:00:00Z");
export const fmtDate = d => d ? hijriFull.format(at(d)) : "";
const HM = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
// `hd` = Hijri date taken from the source ("1433-3-2", "1427-3" or just "1426"); otherwise convert the Gregorian `date`.
const fmtHijri = hd => { const [y, m, d] = hd.split("-").map(Number); return [d ? fmtNum(d) : "", m ? HM[m - 1] : "", fmtNum(y), "هـ"].filter(Boolean).join(" "); };
export const ldate = l => l.hd ? fmtHijri(l.hd) : l.date ? (l.pd ? "تاريخ النشر: " : "") + fmtDate(l.date) : "";   // pd: a re-post, the date is the post's (owner 2026-12-17)
const dayOf = l => l.hd ? fmtHijri(l.hd) : l.date ? fmtDate(l.date) : "";
export { fmtHijri };
export const fmtYear = d => d ? hijriYear.format(at(d)).replace(/\s*هـ$/, "") : "";
export const dur = s => { if (!s) return ""; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
export const isoDur = s => s ? `PT${Math.floor(s / 3600)}H${Math.floor(s % 3600 / 60)}M${s % 60}S` : "";
export const hours = s => { const h = Math.round(s / 3600); return h ? counted(h, "hour") : ""; };
export const dg = s => String(s ?? "").replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);   // Arabic-Indic digits for titles from any source

/* ───────── Input sanitising ─────────  Everything that comes from the user (search boxes, URL) or from data files goes through these. */
export const MAXQ = 100, MAXTOKENS = 8;
// strip invisible/bidi-control characters (RLO tricks etc.) and control chars; keep ZWNJ/ZWJ used in Persian/Urdu
export const cleanQuery = s => String(s ?? "").normalize("NFC")
  .replace(/[­؜​‎‏‪-‮⁠-⁯﻿]/g, "")
  .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").replace(/\s+/g, " ").trim()
  .slice(0, MAXQ).split(" ").slice(0, MAXTOKENS).join(" ");
export const safeDecode = s => { try { return decodeURIComponent(s); } catch { return ""; } };   // malformed %-sequences must not crash routing
export const oneOf = (v, allowed, dflt = "") => allowed.includes(v) ? v : dflt;                   // whitelist URL parameters
export const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === "https:" ? x.href : "#"; } catch { return "#"; } };   // https only: no javascript:/data:
export const safeYt = id => /^[\w-]{11}$/.test(String(id)) ? String(id) : "";                       // YouTube ids are exactly 11 chars
export const safeLang = l => /^[a-z]{2,3}$/.test(String(l)) ? String(l) : "";
export const jsonLd = o => JSON.stringify(o).replace(/</g, "\\u003c");                              // safe inside <script type="application/ld+json">

/* ───────── Model helpers ───────── */
export const kindIcon = l => l.kind === "audio" ? "headphones" : "video";
export const useLabel = l => l.kind === "video" && l.n != null && l.series !== "misc";   // YouTube titles are long; show "المجلس N" instead
export const label = l => `${seriesById[l.series].unit || "الدرس"} ${fmtNum(l.n)}`;
const tagged = l => l.dis ? `${dg(l.title)} (${l.dis})` : dg(l.title);   // a title repeated in its series carries its number or date
export const mainTitle = (l, withBook = true) => useLabel(l) ? `${label(l)}${withBook && l.section ? " — " + l.section : ""}` : tagged(l);
export const fullTitle = l => { const s = seriesById[l.series]; return useLabel(l) ? `${label(l)} — ${s.title}` : s.ordered ? `${tagged(l)} — ${s.title}` : tagged(l); };
export const secOfSeries = s => secById[s.sec] || secById.mufradat;
export const secOfLesson = l => secOfSeries(seriesById[l.series]);
export const seriesOrder = (a, b) => (a.n ?? 1e9) - (b.n ?? 1e9) || (a.o - b.o);
export const lang = () => "";
export const thumb = id => `https://i.ytimg.com/vi/${safeYt(id)}/mqdefault.jpg`;
/* the mark: a Tihama hut (العشة) of the Jazan plain, its cone roof banded with the zigzag that runs through the whole design,
   under a reed-pen dot. Kept under its old name. */
export const STAR = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M6 37c0-13 6-23 14-29c8 6 14 16 14 29"/><path d="M3 37h34"/><path d="M9.5 26l3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5"/><path d="M17 37v-6a3 3 0 0 1 6 0v6"/></g><path d="M20 1.5l2.4 2.9L20 7.3l-2.4-2.9z" fill="currentColor"/></svg>`;

export function match(l, q) {
  if (!q) return true;
  const s = seriesById[l.series];
  const hay = l._h || (l._h = norm(`${l.title} ${s.title} ${secOfSeries(s).title} ${l.section || ""} ${l.n != null ? "المجلس الدرس " + l.n : ""} ${fmtYear(l.date)}`));
  return norm(q).split(/\s+/).filter(Boolean).every(t => hay.includes(t));
}

const seriesIn = id => state.DB.series.filter(s => s.sec === id);
export const sectionCount = id => id === "books" ? state.DB.books.length : state.DB.lessons.filter(l => secOfLesson(l).id === id).length;
export const visible = () => SECTIONS.filter(s => sectionCount(s.id) > 0);
export const isFlat = secId => seriesIn(secId).length === 1;   // a section with one series has no page of its own: it links to that series

/* ───────── URLs (real paths, root-relative) ───────── */
export const href = {
  schedule: () => "/schedule/", articles: () => "/articles/", article: id => `/article/${encodeURIComponent(id)}/`, home: () => "/", library: () => "/library/", books: () => "/books/", about: () => "/about/", announcements: () => "/announcements/", documents: () => "/tazkiyat/", contact: () => "/contact/",
  series: id => `/series/${encodeURIComponent(id)}/`,
  lesson: id => `/lesson/${encodeURIComponent(id)}/`,
  search: (qs = "") => "/search/" + qs,
  section: sec => sec.id === "books" ? "/books/" : isFlat(sec.id) ? href.series(seriesIn(sec.id)[0].id) : `/section/${encodeURIComponent(sec.id)}/`,
};
export { seriesIn };

/* ───────── The weekly lesson schedule (site/data/schedule.json, see its "_help") ─────────
   Days run Saturday to Friday, as the Sheikh's own timetable does. A lesson is set by prayer («بعد العصر»), not by the clock. */
export const DAYS = [
  { k: "sat", t: "السبت", js: 6 }, { k: "sun", t: "الأحد", js: 0 }, { k: "mon", t: "الاثنين", js: 1 }, { k: "tue", t: "الثلاثاء", js: 2 },
  { k: "wed", t: "الأربعاء", js: 3 }, { k: "thu", t: "الخميس", js: 4 }, { k: "fri", t: "الجمعة", js: 5 },
];
export const SLOTS = { fajr: { t: "بعد الفجر", p: "الفجر" }, dhuhr: { t: "بعد الظهر", p: "الظهر" }, asr: { t: "بعد العصر", p: "العصر" }, maghrib: { t: "بعد المغرب", p: "المغرب" }, isha: { t: "بعد العشاء", p: "العشاء" } };
export const SCHEDULE = { status: "", notice: "", live: "", checked: "", places: Object.create(null), week: [], slots: [] };
const str = (v, n = 160) => typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, n) : "";
/* Reads schedule.json; anything malformed is left out rather than shown wrong. */
export function setSchedule(j) {
  const o = j && typeof j === "object" ? j : {}, places = Object.create(null);
  for (const [k, p] of Object.entries(o.places && typeof o.places === "object" ? o.places : {})) {
    if (!/^[a-z0-9_-]{1,30}$/.test(k) || !p || !str(p.name)) continue;
    const num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi ? v : null;
    places[k] = { k, name: str(p.name, 80), town: str(p.town, 60), note: str(p.note, 80), lat: num(p.lat, -90, 90), lng: num(p.lng, -180, 180) };
  }
  const byDay = new Map((Array.isArray(o.week) ? o.week : []).filter(d => d && DAYS.some(x => x.k === d.day)).map(d => [d.day, d]));
  const week = DAYS.map(d => ({ ...d, sessions: (Array.isArray(byDay.get(d.k)?.sessions) ? byDay.get(d.k).sessions : [])
    .filter(s => s && SLOTS[s.after] && places[s.place] && Array.isArray(s.books))
    .map(s => ({ after: s.after, place: s.place, books: s.books.filter(b => b && str(b.title)).map(b => ({
      title: str(b.title), by: str(b.by, 80), subject: SECTIONS.some(x => x.id === b.subject) ? b.subject : "",
      series: typeof b.series === "string" && /^[\w-]{1,40}$/.test(b.series) ? b.series : "", q: cleanQuery(b.q || "") })) }))
    .filter(s => s.books.length)
    .sort((a, b) => Object.keys(SLOTS).indexOf(a.after) - Object.keys(SLOTS).indexOf(b.after)) }));
  Object.assign(SCHEDULE, {
    status: o.status === "active" ? "active" : "paused", notice: str(o.notice, 240),
    live: safeUrl(o.live) === "#" ? "" : safeUrl(o.live), checked: /^\d{4}-\d\d-\d\d$/.test(o.checked || "") ? o.checked : "",
    places, week, slots: Object.keys(SLOTS).filter(k => week.some(d => d.sessions.some(s => s.after === k))),
  });
  return SCHEDULE;
}
/* a town after «في»: «في أبي عريش» */
export const townIn = t => String(t).replace(/^أبو\s/, "أبي ");
export const hasSchedule = () => SCHEDULE.week.some(d => d.sessions.length > 0);

/* Scholars' recommendations and written advice (files in site/docs/), when the team supplies them. Empty: no page. */
export const DOCS = { tazkiyat: [], wasaya: [] };
export const hasDocs = () => DOCS.tazkiyat.length + DOCS.wasaya.length > 0;
/* The contact form needs Email Routing on the site's own domain (docs/contact-form.md): off until there is one. */
export const CONTACT = false;

/* Announcement posters (site/data/announcements.json, written by tools/announce_bot.mjs). Only well-formed entries whose
   end date has not passed (Riyadh date) are kept, in the file's order (the bot moves them), drafts left out; the image must be
   one of ours under /ann/. */
export const todayRiyadh = (now = new Date()) => new Date(now.getTime() + 3 * 3600e3).toISOString().slice(0, 10);
export function setAnnouncements(list, day = todayRiyadh()) {
  state.ann = (Array.isArray(list) ? list : []).filter(a => a && typeof a.title === "string" && /^\/ann\/[0-9a-f]{16}\.(jpg|png|webp)$/.test(a.image)
    && a.draft !== true && (!a.until || (/^\d{4}-\d\d-\d\d$/.test(a.until) && a.until >= day)))   // in the file's order (set in the bot)
    .map(a => ({ id: String(a.id || "").replace(/[^0-9a-f]/g, "").slice(0, 16), title: a.title.slice(0, 160), image: a.image, until: a.until || "", pin: a.pin === true,
      thumb: a.image.replace(/^\/ann\/(\w+)\.\w+$/, "/ann/thumb/$1.webp"), w: Number.isInteger(a.w) && a.w > 0 ? a.w : 1131, h: Number.isInteger(a.h) && a.h > 0 ? a.h : 1600 }));
  return state.ann;
}

/* old hash URLs (#/watch/ID …) -> new paths, used to keep shared links alive */
export function hashToPath(hash) {
  const [path, qs] = String(hash).replace(/^#/, "").split("?");
  const [, a, b0] = path.split("/"), b = b0 ? safeDecode(b0).slice(0, 80) : "";
  if (!a) return "/";
  if (a === "series" && b) return href.series(b);
  if (a === "watch" && b) return href.lesson(b);
  if (a === "section" && b) return secById[b] ? href.section(secById[b]) : "/library/";
  if (a === "books" || a === "library") return `/${a}/`;
  if (a === "search" || a === "lessons") return "/search/" + (qs ? "?" + qs : "");
  return "/";
}
