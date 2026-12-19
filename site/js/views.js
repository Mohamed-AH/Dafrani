/* Pure page renderers: every page is a function returning { html, title, description, path, jsonld, ... }.
   Used by scripts/build.mjs (pre-rendering to real static HTML) and by js/app.js (client-side navigation). */
import {
  SITE, NAME, NAME_FULL, OFFICIAL_PRE, FULL_NAME, ROLE, OFFICIAL_NAME, YT_CHANNEL, TG_CHANNEL, LINKS, CONTACT_MSG, socials, SECTIONS, COVER, COVER_PALETTE, PAGE, MAXQ,
  state, byId, seriesById, secById, ic, esc, fmtNum, counted, fmtYear, ldate, dur, isoDur, hours, dg, cleanQuery, oneOf, safeUrl, safeYt, safeLang, safeDecode, jsonLd, norm,
  DOCS, hasDocs, CONTACT, SCHEDULE, SLOTS, hasSchedule, townIn, brand, articleById, parseBody, articleText, fmtHijri, todayRiyadh, kindIcon, useLabel, label, mainTitle, fullTitle, secOfSeries, secOfLesson, seriesOrder, lang, thumb, STAR, match, sectionCount, visible, isFlat, seriesIn, href, fmtDate,
} from "./core.js";

const OG_DEFAULT = SITE + "/og/default.png";
/* a lesson's post text, without links (they point back to Telegram or the old site) */
const cleanNote = s => String(s || "").replace(/(رابط [^\n:]{0,40}:\s*)?https?\S*/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const clip = (s, n) => { s = String(s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, "") + "…" : s; };

/* ───────── Components ───────── */
export const searchBox = (ph, v = "", id = "q", asForm = false) => {
  const inner = `<label class="sr-only" for="${id}">${esc(ph)}</label>${ic("search", 20)}<input id="${id}" name="q" type="search" placeholder="${esc(ph)}" value="${esc(v)}" autocomplete="off" enterkeyhint="search" maxlength="${MAXQ}" spellcheck="false">`;
  return asForm ? `<form class="search" role="search" action="/search/" method="get">${inner}</form>` : `<div class="search" role="search">${inner}</div>`;
};

/* A series' artwork: its colour, the star, its title and size. "mini" = colour and pattern only (beside a lesson title). */
export const coverColor = s => COVER[s.id] || COVER_PALETTE[Math.max(0, state.DB.series.indexOf(s)) % COVER_PALETTE.length];
export const art = (s, cls = "") => `<span class="art${cls ? " " + cls : ""}" style="--c:${coverColor(s)}" aria-hidden="true">${/\bmini\b/.test(cls) ? ""
  : `${STAR.replace("<svg", '<svg class="art-s"')}<span class="art-t">${esc(s.title)}</span><span class="art-n">${counted(s.count, "lesson")}</span>`}</span>`;

/* Our R2 copies download through the site's /dl/ route (worker/index.js), which saves them under the lesson title;
   anything else keeps the plain link. */
const dlLink = (src, title) => {
  const m = /\/audio\/([0-9a-f]{16})\.m4a$/.exec(String(src || ""));
  return m ? `<a class="btn" href="/dl/${m[1]}?n=${esc(encodeURIComponent(title))}" download>${ic("download", 17)} تحميل</a>`
           : `<a class="btn" href="${esc(safeUrl(src))}" download target="_blank" rel="noopener">${ic("download", 17)} تحميل</a>`;
};

export function seriesTile(s, i = 0) {
  return `<a class="stile" href="${href.series(s.id)}" style="--i:${i}" aria-label="${esc(s.title)}، ${counted(s.count, "lesson")}، ${secOfSeries(s).title}${hours(s.seconds) ? "، " + hours(s.seconds) : ""}">${art(s)}
    <span class="stile-m" aria-hidden="true"><span>${secOfSeries(s).title}</span>${hours(s.seconds) ? `<span>${hours(s.seconds)}</span>` : ""}</span></a>`;
}
export const tiles = (list, cls = "") => `<div class="stiles${cls ? " " + cls : ""}">${list.map(seriesTile).join("")}</div>`;

/* a lesson in a list of recent lessons: series artwork, title, series + date, length */
export function lessonCard(l, i = 0) {
  const s = seriesById[l.series];
  const heading = useLabel(l) ? `${s.title} — ${label(l)}${l.section ? "، " + l.section : ""}` : fullTitle(l);
  return `<a class="ep" href="${href.lesson(l.id)}" style="--i:${i}"${lang(l)}>${art(s, "mini")}
    <span class="tt"><span class="t">${esc(heading)}</span><span class="s">${esc(s.title)}${ldate(l) ? "، " + ldate(l) : ""}</span></span>
    ${l.duration ? `<span class="d">${dur(l.duration)}</span>` : ""}<span class="pb" aria-hidden="true">${ic(kindIcon(l) === "video" ? "video" : "play", 18)}</span></a>`;
}
export const eps = list => `<div class="eps">${list.map(lessonCard).join("")}</div>`;

export function row(l, opts = {}) {
  const s = seriesById[l.series];
  const sub = (opts.showSeries ? `${esc(s.title)}` : "") + (opts.showSeries && ldate(l) ? "، " : "") + ldate(l);
  const pg = opts.prog;   // this browser's listening progress {done, p} (series lists in the browser only)
  return `<a class="row${opts.now ? " now" : ""}${pg?.done ? " done" : ""}" href="${href.lesson(l.id)}" style="--i:${Math.min(opts.i || 0, 24)}"${opts.now ? ' aria-current="page"' : ""}${lang(l)}>
    <span class="no">${l.n != null ? fmtNum(l.n) : ic(opts.now ? "headphones" : kindIcon(l) === "video" ? "video" : "play", 17)}</span>
    <span class="tt"><span class="t">${esc(mainTitle(l, !opts.noSection))}</span><span class="s">${sub}${pg?.done ? `<span class="mk">${ic("circle-check", 14)} تم الاستماع</span>` : ""}</span></span>
    ${l.duration ? `<span class="d">${dur(l.duration)}</span>` : ""}${pg && !pg.done && pg.p > 0 ? `<span class="pgb" style="--p:${Math.round(Math.min(1, pg.p) * 100)}%" title="استمعت إلى جزء منه"></span>` : ""}</a>`;
}
const chip = (s, n, i = 0) => `<a class="chip" style="--i:${i}" href="${href.section(s)}">${ic(s.icon, 18)}<span>${s.title}</span><small>${fmtNum(n)}</small></a>`;
const tile = (s, n) => `<a class="tile" href="${href.section(s)}"><span class="tile-ic">${ic(s.icon, 24)}</span>
    <span class="tile-b"><strong>${s.title}</strong><span>${s.desc}</span></span><span class="tile-n">${fmtNum(n)}</span></a>`;
/* announcement posters: a strip on the home page, a grid on /announcements/ */
const poster = (a, i = 0, big = false) => `<figure class="poster" id="a-${a.id}" style="--i:${i}">
    <a class="poster-img" href="${big ? a.image : href.announcements() + "#a-" + a.id}"${big ? ' target="_blank" rel="noopener"' : ""}><img src="${big ? a.image : a.thumb}" alt="${esc(a.title)}" width="${a.w}" height="${a.h}" loading="lazy" decoding="async"></a>
    <figcaption><span class="t">${esc(a.title)}</span>${a.until ? `<span class="s">${ic("calendar", 14)} حتى ${fmtDate(a.until)}</span>` : ""}
    ${big ? `<a class="btn sm" href="${a.image}" download>${ic("download", 15)} تحميل الإعلان</a>` : ""}</figcaption></figure>`;
const head2 = (t, link) => `<div class="sec"><h2>${t}</h2>${link || ""}</div>`;
const more = (h, t) => `<a href="${h}">${t} ${ic("chevron-left", 15)}</a>`;

/* crumbs -> { html, ld } ; items: [{t, h?}] (last one has no href) */
function crumbs(items) {
  const all = [{ t: "الرئيسية", h: "/" }, ...items];
  const html = `<nav class="crumb" aria-label="مسار الصفحة">${all.map((x, i) => x.h && i < all.length - 1 ? `<a href="${x.h}">${esc(x.t)}</a>` : `<span${i === all.length - 1 ? ' aria-current="page"' : ""}>${esc(x.t)}</span>`).join(" / ")}</nav>`;
  const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.t, ...(x.h && i < all.length - 1 ? { item: SITE + x.h } : {}) })) };
  return { html, ld };
}
/* a page = an optional full-width dark band (o.band) + the content in the page column (o.html) */
const mkPage = o => ({ status: 200, noindex: false, jsonld: [], image: OG_DEFAULT, ogType: "website", nav: "", wire: { t: "none" }, ...o,
  html: `${o.band ? `<div class="band${o.bandCls ? " " + o.bandCls : ""}">${o.band}</div>` : ""}<div class="wrap page">${o.html}</div>` });
const band = (inner, cls = "") => `<div class="wrap band-in${cls ? " " + cls : ""}">${inner}</div>`;
const SITE_SUFFIX = " | الموقع الرسمي للشيخ إبراهيم ظفراني";
const withSite = t => t + SITE_SUFFIX;
/* link previews (WhatsApp, Telegram, X): the page's own title; the site name comes from og:site_name */
export const ogTitle = p => p.title.endsWith(SITE_SUFFIX) ? p.title.slice(0, -SITE_SUFFIX.length) : p.title;

/* ───────── Pages ───────── */
function home() {
  const DB = state.DB, vis = visible();
  const top = DB.series.slice().sort((a, b) => b.count - a.count).slice(0, 8);
  const latest = DB.lessons.filter(l => l.date).slice(0, 10), f = latest[0], fs = f && seriesById[f.series];
  const bio = state.bio;
  const hours_ = Math.floor(DB.lessons.reduce((a, l) => a + (l.duration || 0), 0) / 36e4) * 100;
  const dated = DB.lessons.filter(l => l.date), since = dated.length ? fmtYear(dated[dated.length - 1].date) : "";
  const feat = f ? `<a class="feat" href="${href.lesson(f.id)}"><span class="k">أحدث ما نُشر${ldate(f) ? `<span>${ldate(f)}</span>` : ""}</span>
      <span class="ft">${esc(mainTitle(f))}</span><span class="fs">${esc(fs.title)}</span><span class="go">${ic("play", 17)} استمع</span></a>` : "";
  const bandHtml = band(`<div class="hero-t">
      <p class="kicker">${OFFICIAL_PRE}</p>
      <h1 class="hero-h"><span class="nm">${FULL_NAME}</span> <span class="hf">حفظه الله</span></h1>
      ${ROLE ? `<p class="role">${ROLE}</p>` : ""}
      <p class="hero-p">دروس الشيخ في شرح كتب السنة والعقيدة والفقه، ومجالس سرد كتب الحديث، وخطب الجمعة، جُمعت من قنواته على تيليجرام ورُتّبت في سلاسل.</p>
      ${searchBox("ابحث عن كتاب أو باب أو درس…", "", "q", true)}</div>
    <aside class="margin" aria-label="المكتبة بالأرقام"><ul class="stats"><li><b>${fmtNum(DB.lessons.length)}</b>تسجيلًا</li><li><b>${fmtNum(DB.series.length)}</b>سلسلة</li>${hours_ ? `<li><b>${fmtNum(hours_)}</b>ساعة وأكثر</li>` : ""}${since ? `<li><b>${since}</b>هـ أول نشر</li>` : ""}${DB.books.length ? `<li><b>${fmtNum(DB.books.length)}</b>كتابًا</li>` : ""}</ul></aside>
    ${feat}`, "hero");
  const fihris = `<ol class="fihris">${vis.map((s, i) => `<li style="--i:${i}"><a href="${href.section(s)}"><span class="fx">${fmtNum(i + 1)}</span><span class="ft">${s.title}<small>${s.desc}</small></span><span class="fd" aria-hidden="true"></span><span class="fn">${fmtNum(sectionCount(s.id))}</span></a></li>`).join("")}</ol>`;
  const html = `
    ${head2("الفهرس", more(href.library(), "كل الأقسام"))}${fihris}
    ${hasSchedule() ? `${head2("جدول الدروس", more(href.schedule(), "الأسبوع كاملًا"))}${scheduleTeaser()}` : ""}
    ${state.articles.length ? `${head2("من مقالات الشيخ", more(href.articles(), `كل المقالات (${fmtNum(state.articles.length)})`))}${articleList(state.articles.slice(0, 4))}` : ""}
    ${state.ann.length ? `${head2("إعلانات الدروس", more(href.announcements(), "كل الإعلانات"))}<div class="posters strip">${state.ann.slice(0, 6).map((a, i) => poster(a, i)).join("")}</div>` : ""}
    ${hasDocs() ? `${head2("التزكيات والوصايا", more(href.documents(), "عرض الكل"))}<div class="posters strip">${docsHome()}</div>` : ""}
    ${bio ? `<section class="about-teaser" aria-labelledby="ab-h"><h2 id="ab-h">عن الشيخ</h2>${bio.summary ? `<p>${esc(bio.summary)}</p>` : ""}<a class="btn" href="${href.about()}">اقرأ المزيد ${ic("chevron-left", 16)}</a></section>` : ""}
    ${head2("أكبر السلاسل", more(href.library(), "كل الأقسام"))}${tiles(top)}
    ${head2("أحدث التسجيلات", more(href.search(), "الكل"))}${eps(latest)}`;
  return mkPage({
    nav: "home", path: "/", band: bandHtml, bandCls: "band-hero", html, wire: { t: "home" },
    title: `${OFFICIAL_NAME} حفظه الله — دروس وخطب ومجالس سرد`,
    description: `${OFFICIAL_NAME} حفظه الله: دروسه في شرح كتب الحديث والعقيدة والفقه، ومجالس سرد كتب السنة، وخطب الجمعة، مرتّبة في سلاسل.`,
    jsonld: [
      { "@context": "https://schema.org", "@type": "WebSite", name: OFFICIAL_NAME, alternateName: ["دروس الشيخ إبراهيم ظفراني", NAME_FULL], url: SITE + "/", inLanguage: "ar",
        potentialAction: { "@type": "SearchAction", target: `${SITE}/search/?q={search_term_string}`, "query-input": "required name=search_term_string" } },
      { "@context": "https://schema.org", "@type": "Person", name: FULL_NAME, alternateName: ["إبراهيم ظفراني", "الشيخ إبراهيم ظفراني", NAME], honorificPrefix: "الشيخ", url: SITE + "/", sameAs: LINKS.map(x => x.h) },
    ],
  });
}

const pageBand = (c, icon, title, lede, extra = "", hcls = "") => band(`${icon}<div class="pb-t">${c.html}<h1 class="page-h${hcls ? " " + hcls : ""}">${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ""}${extra}</div>`, "page-band");
const secIcon = sec => `<span class="sec-ic" aria-hidden="true">${ic(sec.icon, 34)}</span>`;

function library() {
  const c = crumbs([{ t: "الأقسام" }]);
  return mkPage({
    nav: "library", path: "/library/", wire: { t: "none" },
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("layout-grid", 34)}</span>`, "المكتبة", "اختر قسمًا لتصفّح سلاسله ودروسه."),
    html: `<div class="tiles">${visible().map(s => tile(s, sectionCount(s.id))).join("")}</div>`,
    title: withSite("المكتبة — أقسام الدروس والمحاضرات"), description: `أقسام موقع ${NAME_FULL}: ${visible().filter(s => s.id !== "books").map(s => s.title).join("، ")}.`, jsonld: [c.ld],
  });
}

function sectionPage(id) {
  const sec = secById[id], ser = sec ? seriesIn(id) : [];
  if (!sec || id === "books" || ser.length < 2) return null;     // flat sections link straight to their only series
  const items = state.DB.lessons.filter(l => secOfLesson(l).id === id), latest = items.filter(l => l.date).slice(0, 8);
  const c = crumbs([{ t: sec.title }]);
  return mkPage({
    nav: id, path: `/section/${id}/`,
    band: pageBand(c, secIcon(sec), sec.title, `${sec.desc} — ${counted(ser.length, "series")}، ${counted(items.length, "item")}`),
    html: `${head2("السلاسل")}${tiles(ser.slice().sort((a, b) => b.count - a.count), "grid")}
      ${latest.length ? `${head2("أحدث الدروس", more(href.search(`?sec=${id}`), "الكل"))}${eps(latest)}` : ""}`,
    title: withSite(`${sec.title} — ${counted(ser.length, "series")}`), description: clip(`${sec.desc} ${counted(ser.length, "series")} و${counted(items.length, "item")} من ${NAME_FULL}.`, 160),
    jsonld: [c.ld],
  });
}

/* series info (memoised) + list renderer shared by the static page and the client-side filters */
const _info = new Map();
export function seriesInfo(id) {
  if (_info.has(id)) return _info.get(id);
  const s = seriesById[id]; if (!s) return null;
  const all = state.DB.lessons.filter(l => l.series === id);
  const ordered = !!s.ordered || all.some(l => l.n != null);
  const when = l => l.date || String(l.o).padStart(8, "0"), first = {};
  all.forEach(l => { if (l.section && (!first[l.section] || when(l) < first[l.section])) first[l.section] = when(l); });
  const sections = Object.keys(first).sort((x, y) => first[x].localeCompare(first[y]));   // chronological: by when each book was first taught
  const o = { s, sec: secOfSeries(s), flat: isFlat(s.sec), all, ordered, sections, sib: all.slice().sort(ordered ? seriesOrder : (a, b) => (b.date || "").localeCompare(a.date || "") || a.o - b.o) };
  _info.set(id, o); return o;
}
/* the order a series is listened in: by lesson number when it has them, otherwise oldest first */
export const listenOrder = info => info.ordered ? info.sib : info.sib.slice().reverse();
export const SERIES_PAGE = 50;
const DIGITS = s => String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
/* a query that is only a number ("١١١", "111") finds that lesson by its own number: the lesson's n, or a number written in its title
   as a whole (so ١١ does not find ١١١); never by its position in the list */
const numQuery = q => { const m = /^\s*(\d{1,4})\s*$/.exec(DIGITS(q || "")); return m ? +m[1] : null; };
const DATES = /\d{1,4}\s*[/\-.ا]\s*\d{1,2}\s*[/\-.ا]\s*\d{1,4}|\d{1,2}\s+\d{1,2}\s+1[34]\d\d|1[34]\d\d/g;   // ٥/٨/١٤٤٦, ت ٢٥ ٥ ١٤٤٨, years
const hasNum = (l, n) => l.n === n || (DIGITS(l.title).replace(DATES, " ").match(/\d+/g) || []).some(x => +x === n);
/* st: { q, sec, sort: new|old|num, only: ""|new|part, shown, prog: id -> {done, p} | undefined } -> the matching lessons and the first st.shown rows */
export function seriesList(info, st) {
  const n = numQuery(st.q), prog = st.prog || (() => undefined);
  let r = info.all.filter(l => (!st.sec || l.section === st.sec) && (n != null ? hasNum(l, n) : match(l, st.q)));
  if (st.only === "new") r = r.filter(l => { const p = prog(l.id); return !p || (!p.done && !p.p); });
  else if (st.only === "part") r = r.filter(l => { const p = prog(l.id); return p && !p.done && p.p > 0; });
  r = st.sort === "num" ? r.slice().sort(seriesOrder) : st.sort === "old" ? r.slice().reverse() : r;
  const shown = r.slice(0, st.shown || SERIES_PAGE);
  let html = "", last, k = 0;
  for (const l of shown) {
    if (st.sort === "num" && !st.sec && info.sections.length > 1 && l.section !== last) { last = l.section; html += `<h2 class="sect">${esc(l.section || "أخرى")}</h2>`; }
    html += row(l, { noSection: true, i: k++, prog: prog(l.id) });
  }
  return { count: r.length, items: r, more: r.length > shown.length,
    html: r.length ? `<div class="list cols">${html}</div>` : `<p class="empty">${st.only ? "لا توجد دروس بهذا الوصف." : "لا توجد نتائج."}</p>` };
}
export const moreBtn = (left) => `<button type="button" class="more" id="more">عرض المزيد (${fmtNum(left)})</button>`;

function seriesPage(id) {
  const info = seriesInfo(id); if (!info) return null;
  const { s, sec, flat, ordered, sections } = info;
  const st = { q: "", sec: "", sort: ordered ? "num" : "new" };
  const list = seriesList(info, st);
  const c = crumbs(flat ? [{ t: sec.title }] : [{ t: sec.title, h: href.section(sec) }, { t: s.title }]);
  const audio = info.all.some(l => l.src);
  const html = `
    ${audio ? `<div class="plays" id="plays" hidden><button type="button" class="btn pri" id="play-all">${ic("play", 17)} تشغيل السلسلة</button><button type="button" class="btn" id="resume" hidden></button></div>` : ""}
    <div class="bar sbar">${searchBox("ابحث داخل السلسلة: رقم الدرس أو الباب…")}
      <select id="sort" aria-label="الترتيب"><option value="new"${st.sort === "new" ? " selected" : ""}>الأحدث أولًا</option><option value="old">الأقدم أولًا</option>${ordered ? `<option value="num"${st.sort === "num" ? " selected" : ""}>بالترتيب (الأول فالأخير)</option>` : ""}</select>
      ${audio ? `<select id="only" aria-label="تصفية حسب الاستماع" hidden><option value="">كل الدروس</option><option value="new">لم أستمع إليها</option><option value="part">لم أكملها</option></select>` : ""}</div>
    ${sections.length > 1 ? `<div class="pill-row" id="secs" role="group" aria-label="تصفية حسب الكتاب"><button type="button" class="pill on" aria-pressed="true" data-s="">الكل</button>${sections.map(x => `<button type="button" class="pill" aria-pressed="false" data-s="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
    <p class="count" id="count" role="status">${counted(list.count, "lesson")}</p><div id="out">${list.html}${list.more ? moreBtn(list.count - SERIES_PAGE) : ""}</div>
    ${list.more ? `<noscript>${seriesList(info, { ...st, shown: 1e9 }).html}</noscript>` : ""}`;   // visitors without scripts get the whole list; with scripts the browser never builds it, so big series stay light
  return mkPage({
    nav: s.sec, path: href.series(s.id), html, wire: { t: "series", id: s.id }, ogType: "website",
    band: pageBand(c, art(s, "big"), esc(s.title), `${esc(s.description || sec.desc)} — ${counted(s.count, "lesson")}${hours(s.seconds) ? "، " + hours(s.seconds) : ""}`,
      s.extra ? `<a class="btn" href="${esc(safeUrl(s.extra.url))}" target="_blank" rel="noopener">${ic("external-link", 17)} ${esc(s.extra.label)}</a>` : ""),
    title: withSite(`${s.title} — ${counted(s.count, "lesson")}`),
    description: clip(`${s.description ? s.description + " " : ""}${counted(s.count, "lesson")}${hours(s.seconds) ? " (" + hours(s.seconds) + ")" : ""} من ${sec.title} — ${NAME_FULL}.`, 160),
    jsonld: [c.ld, { "@context": "https://schema.org", "@type": "CollectionPage", name: s.title, url: SITE + href.series(s.id), inLanguage: "ar",
      mainEntity: { "@type": "ItemList", numberOfItems: info.sib.length, itemListElement: info.sib.map((l, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + href.lesson(l.id), name: fullTitle(l) })) } }],
  });
}

const MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav" };
const cbtn = (id, icon, label, size = 26, cls = "cb") => `<button type="button" class="${cls}" id="${id}" aria-label="${label}">${ic(icon, size)}</button>`;
export const SPEEDS = [1, 1.25, 1.5, 2];
export const speedLabel = v => fmtNum(v).replace("٫", ".") + "×";
function lessonPage(id) {
  const l = byId[id]; if (!l) return null;
  const info = seriesInfo(l.series), { s, sec, flat, sib } = info;
  const i = sib.findIndex(x => x.id === l.id), prev = sib[i - 1], next = sib[i + 1];
  const W = 12, win = sib.slice(Math.max(0, i - W), i + W + 1), title = fullTitle(l);
  const tg = l.tg ? safeUrl(l.tg) : "";
  /* hosted audio: a native <audio> for visitors without JavaScript, replaced by app.js with controls bound to the docked player */
  const player = l.kind === "audio" && !l.src
    ? `<div class="lp lp-tg"><p>${ic("headphones", 18)} هذا الدرس متاح الآن على قناة الشيخ في تيليجرام.</p>
         <a class="btn brass" id="tg-listen" href="${esc(tg)}" target="_blank" rel="noopener">${ic("external-link", 17)} استمع على تيليجرام</a></div>`
    : l.kind === "audio"
    ? `<div class="lp" id="lp" data-id="${esc(l.id)}">
         <audio id="aud" class="native" controls preload="none" src="${esc(safeUrl(l.src))}"${l.src_alt ? ` data-alt="${esc(safeUrl(l.src_alt))}"` : ""} aria-label="${esc(title)}"></audio>
         <div class="lp-ui"><input type="range" class="seek" id="lp-seek" min="0" max="${l.duration || 0}" value="0" step="1" aria-label="موضع التشغيل">
           <div class="times"><span id="lp-cur">0:00</span><span id="lp-dur">${dur(l.duration) || ""}</span></div>
           <div class="ctl">${cbtn("lp-fwd", "rotate-cw", "تقديم ١٥ ثانية")}${cbtn("lp-play", "play", "تشغيل", 28, "cb play")}${cbtn("lp-back", "rotate-ccw", "رجوع ١٥ ثانية")}
             <div class="speeds" role="group" aria-label="سرعة التشغيل">${SPEEDS.map(v => `<button type="button" data-v="${v}" class="${v === 1 ? "on" : ""}" aria-pressed="${v === 1}">${speedLabel(v)}</button>`).join("")}</div></div></div></div>`
    : `<div class="frame"><div class="player lite" data-yt="${safeYt(l.id)}"><img src="https://i.ytimg.com/vi/${safeYt(l.id)}/hqdefault.jpg" alt="" width="480" height="360"><button type="button" class="lite-play" aria-label="تشغيل الفيديو: ${esc(title)}"><i>${ic("play", 30)}</i></button></div></div>`;
  const ext = l.kind === "audio" && !l.src
    ? (tg ? `<a class="btn" href="${esc(tg)}" target="_blank" rel="noopener">${ic("external-link", 17)} المنشور على تيليجرام</a>` : "")
    : l.kind === "audio"
    ? dlLink(l.src, title) + (tg ? `<a class="btn" href="${esc(tg)}" target="_blank" rel="noopener">${ic("external-link", 17)} المنشور على تيليجرام</a>` : "")
      + (safeYt(l.yt) ? `<a class="btn" href="https://www.youtube.com/watch?v=${safeYt(l.yt)}" target="_blank" rel="noopener">${ic("external-link", 17)} مشاهدة على يوتيوب</a>` : "")
    : (l.audio && byId[l.audio] ? `<a class="btn" href="${href.lesson(l.audio)}">${ic("headphones", 17)} الاستماع إلى الدرس الصوتي</a>` : "")
      + `<a class="btn" href="https://www.youtube.com/watch?v=${safeYt(l.id)}" target="_blank" rel="noopener">${ic("external-link", 17)} فتح في يوتيوب</a>`;
  const c = crumbs(flat ? [{ t: sec.title, h: href.series(s.id) }, { t: title }] : [{ t: sec.title, h: href.section(sec) }, { t: s.title, h: href.series(s.id) }, { t: title }]);
  const bandHtml = band(`<a class="lart" href="${href.series(s.id)}" aria-label="${esc(s.title)}، ${counted(s.count, "lesson")}">${art(s, "big")}</a><div class="pb-t">${c.html}
      <h1 class="w-title"${lang(l)}>${esc(title)}</h1>
      <div class="w-meta">${l.section ? `<span>${esc(l.section)}</span>` : ""}${ldate(l) ? `<span>${ic("calendar", 15)}${ldate(l)}</span>` : ""}${l.duration ? `<span>${ic("clock", 15)}${dur(l.duration)}</span>` : ""}<span>${ic("list-music", 15)}الدرس ${fmtNum(i + 1)} من ${fmtNum(sib.length)}</span></div>
      ${useLabel(l) ? `<p class="orig">${esc(l.title)}</p>` : ""}${player}</div>`, "lesson-band");
  const note = cleanNote(l.note), showNote = note && norm(note) !== norm(l.title);
  const html = `${showNote ? `<section class="post-note" aria-label="نص المنشور"><span class="pn-k">من نص المنشور</span><p>${esc(note).replace(/\n/g, "<br>")}</p></section>` : ""}<div class="btns">
        ${prev ? `<a class="btn" rel="prev" href="${href.lesson(prev.id)}">${ic("chevron-left", 17, "flip")} السابق</a>` : `<span class="btn" aria-disabled="true">${ic("chevron-left", 17, "flip")} السابق</span>`}
        ${next ? `<a class="btn pri" id="next" rel="next" href="${href.lesson(next.id)}">التالي ${ic("chevron-left", 17)}</a>` : `<span class="btn pri" aria-disabled="true">التالي ${ic("chevron-left", 17)}</span>`}
        ${ext}<button type="button" class="btn" id="share">${ic("link", 17)} نسخ الرابط</button></div>
    <section class="side" aria-labelledby="side-h">${head2(`<span id="side-h">دروس السلسلة</span>`, more(href.series(s.id), `كل الدروس (${fmtNum(sib.length)})`))}
      <div class="list">${win.map(x => row(x, { now: x.id === l.id })).join("")}</div></section>`;
  const desc = clip(`${s.title}${ldate(l) ? "، " + ldate(l) : ""}. ${l.kind === "audio" ? "درس صوتي" : "درس مرئي"} لفضيلة ${NAME_FULL}، للاستماع والتحميل.`, 200);
  const ld = l.kind === "audio"
    ? !l.src ? { "@type": "AudioObject", url: tg }
    : { "@type": "AudioObject", contentUrl: safeUrl(l.src), encodingFormat: MIME[(l.src.split("?")[0].split(".").pop() || "").toLowerCase()] || "audio/mpeg" }
    : { "@type": "VideoObject", thumbnailUrl: [`https://i.ytimg.com/vi/${safeYt(l.id)}/hqdefault.jpg`], embedUrl: `https://www.youtube.com/embed/${safeYt(l.id)}` };
  const when = /^\d{4}-\d\d-\d\d$/.test(l.date || "") ? `${l.date}T00:00:00+03:00` : l.date;   // Google wants a full datetime with a zone; our dates are Riyadh days
  return mkPage({
    nav: s.sec, path: href.lesson(l.id), band: bandHtml, html, wire: { t: "lesson", id: l.id, next: next ? href.lesson(next.id) : "" }, ogType: "article",
    image: l.kind === "video" ? `https://i.ytimg.com/vi/${safeYt(l.id)}/hqdefault.jpg` : OG_DEFAULT,
    title: withSite(info.all.some(x => x !== l && clip(fullTitle(x), 90) === clip(title, 90)) ? title : clip(title, 90)), description: desc,   // long titles clipped, unless that makes two alike
    jsonld: [c.ld, { "@context": "https://schema.org", ...ld, name: title, description: desc, inLanguage: "ar",
      ...(l.date ? (l.kind === "video" ? { uploadDate: when } : l.pd ? { datePublished: when } : { dateCreated: when }) : {}), ...(l.duration ? { duration: isoDur(l.duration) } : {}),
      author: { "@type": "Person", name: FULL_NAME, url: SITE + (state.bio ? href.about() : "/") }, isPartOf: { "@type": "CreativeWorkSeries", name: s.title, url: SITE + href.series(s.id) } }],
  });
}

/* the next lesson after l in its series' listening order (oldest first, or by number) */
export const nextLesson = l => { const info = seriesInfo(l.series); if (!info) return null; const o = listenOrder(info); return o[o.indexOf(l) + 1] || null; };

/* search: client-side only (noindex); this is the shell, the results are painted by app.js */
export function searchResults(st) {
  const r0 = state.DB.lessons.filter(l => (!st.sec || secOfLesson(l).id === st.sec) && match(l, st.q));
  const r = st.sort === "old" ? r0.slice().reverse() : r0;
  return { count: r.length, more: r.length > st.shown,
    html: r.length ? `<div class="list cols">${r.slice(0, st.shown).map((l, i) => row(l, { showSeries: true, i })).join("")}</div>` : `<p class="empty">لا توجد نتائج مطابقة. جرّب كلمات أقل أو اكتب اسم الكتاب فقط.</p>` };
}
function searchPage(params) {
  const st = { q: cleanQuery(params.get("q")), sec: oneOf(params.get("sec"), SECTIONS.map(s => s.id)), sort: oneOf(params.get("sort"), ["new", "old"], "new"), shown: PAGE };
  const vis = visible().filter(s => s.id !== "books"), c = crumbs([{ t: "بحث" }]);
  return mkPage({
    nav: "search", path: "/search/", noindex: true, wire: { t: "search" },
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("search", 34)}</span>`, "البحث في المكتبة", ""),
    html: `
      <div class="bar">${searchBox("ابحث في كل الدروس والمحاضرات…", st.q)}
        <select id="sort" aria-label="الترتيب"><option value="new">الأحدث أولًا</option><option value="old"${st.sort === "old" ? " selected" : ""}>الأقدم أولًا</option></select></div>
      <div class="pill-row" id="secs" role="group" aria-label="تصفية حسب القسم"><button type="button" class="pill${st.sec ? "" : " on"}" aria-pressed="${!st.sec}" data-s="">الكل</button>${vis.map(s => `<button type="button" class="pill${st.sec === s.id ? " on" : ""}" aria-pressed="${st.sec === s.id}" data-s="${s.id}">${s.title}</button>`).join("")}</div>
      <p class="count" id="count" role="status"></p><div id="out"><noscript><p class="empty">البحث يحتاج إلى تفعيل جافاسكربت في المتصفح.</p></noscript></div>`,
    title: withSite("البحث في المكتبة"), description: `ابحث في دروس ومحاضرات وكلمات ${NAME_FULL}.`,
  });
}

/* ───────── Articles (site/data/articles.json) ───────── */
const adate = a => a.hd ? fmtHijri(a.hd) : "";
const articleRow = (a, i = 0) => { const lead = clip(articleText(a).replace(/^بسم الله الرحمن الرحيم\s*/, ""), 150);
  return `<a class="art-row" href="${href.article(a.id)}" style="--i:${Math.min(i, 16)}"><span class="ar-t">${esc(dg(a.title))}</span>
    <span class="ar-l">${esc(lead)}</span>${adate(a) ? `<span class="ar-d">${ic("calendar", 14)} ${adate(a)}</span>` : ""}</a>`; };
export const articleList = list => `<div class="art-list">${list.map(articleRow).join("")}</div>`;
const blocks = a => parseBody(a.body).map(b => b.t === "h" ? `<h2>${esc(b.text)}</h2>` : b.t === "b" ? `<p class="ab-b">${esc(b.text)}</p>`
  : b.t === "verse" ? `<div class="verse">${b.lines.map(l => `<p>${esc(l)}</p>`).join("")}</div>` : `<p>${esc(b.text)}</p>`).join("");

function articlesPage() {
  const list = state.articles; if (!list.length) return null;
  const c = crumbs([{ t: "المقالات" }]);
  return mkPage({
    nav: "articles", path: href.articles(),
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("scroll-text", 34)}</span>`, "المقالات", `مقالات الشيخ ورسائله المكتوبة — ${counted(list.length, "article")}`),
    html: articleList(list),
    title: withSite(`المقالات — ${counted(list.length, "article")}`), description: clip(`مقالات ${NAME_FULL} ورسائله المكتوبة: ${list.slice(0, 4).map(a => a.title).join("، ")}.`, 200), jsonld: [c.ld],
  });
}

function articlePage(id) {
  const a = articleById[id]; if (!a) return null;
  const list = state.articles, i = list.indexOf(a), prev = list[i - 1], next = list[i + 1];
  const c = crumbs([{ t: "المقالات", h: href.articles() }, { t: a.title }]);
  const desc = clip(articleText(a).replace(/^بسم الله الرحمن الرحيم\s*/, ""), 180);
  const html = `<article class="article">${blocks(a)}</article>
    <div class="btns art-btns"><button type="button" class="btn" id="share">${ic("link", 17)} نسخ الرابط</button><button type="button" class="btn" id="print">${ic("file-text", 17)} طباعة</button>
      ${a.source ? `<a class="btn" href="${esc(safeUrl(a.source))}" target="_blank" rel="noopener">${ic("external-link", 17)} المقالة على dafrani.net</a>` : ""}</div>
    ${prev || next ? `<nav class="art-nav" aria-label="مقالات أخرى">${next ? `<a href="${href.article(next.id)}"><small>المقالة التالية</small>${esc(dg(next.title))}</a>` : "<span></span>"}${prev ? `<a href="${href.article(prev.id)}"><small>المقالة السابقة</small>${esc(dg(prev.title))}</a>` : ""}</nav>` : ""}`;
  return mkPage({
    nav: "articles", path: href.article(a.id), html, wire: { t: "article" }, ogType: "article",
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("scroll-text", 34)}</span>`, esc(dg(a.title)), adate(a) ? `${ic("calendar", 16)} ${adate(a)}` : "", "", "art-h"),
    title: withSite(clip(a.title, 90)), description: desc,
    jsonld: [c.ld, { "@context": "https://schema.org", "@type": "Article", headline: clip(a.title, 110), description: desc, inLanguage: "ar", url: SITE + href.article(a.id),
      author: { "@type": "Person", name: FULL_NAME, url: SITE + "/" }, ...(a.source ? { isBasedOn: a.source } : {}) }],
  });
}

function booksPage() {
  const DB = state.DB; if (!DB.books.length) return null;
  const groups = [];
  DB.books.forEach(k => { const g = k.group || "الكتب"; let e = groups.find(x => x.g === g); if (!e) groups.push(e = { g, items: [] }); e.items.push(k); });
  const files = k => (k.files && k.files.length ? k.files : k.url ? [{ label: "تحميل", url: k.url }] : []), pdf = DB.books.some(k => files(k).length);
  const card = (k, i) => {
    const f = files(k), multi = f.length > 1, main = k.title.split(/\s[–—-]\s/)[0].replace(/\s*\(.*$/, "");
    return `<article class="book" style="--i:${Math.min(i, 12)}"${safeLang(k.lang) ? ` lang="${safeLang(k.lang)}"` : ""}>
      <div class="cover">${k.cover ? `<img loading="lazy" src="${esc(safeUrl(k.cover))}" alt="">` : `<span class="cover-t" aria-hidden="true">${esc(main)}</span>`}</div>
      <div class="book-b"><h3>${esc(k.title)}</h3>${k.desc ? `<p>${esc(k.desc)}</p>` : ""}${k.note ? `<p class="note">${esc(k.note)}</p>` : ""}
        ${f.length ? `<div class="btns">` : ""}${f.map((x, n) => `<a class="btn${n === 0 && !multi ? " pri" : " sm"}" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener" aria-label="${esc((multi ? x.label : "تحميل") + " — " + k.title)}">${n === 0 || !multi ? ic("download", 16) + " " : ""}${esc(multi ? x.label : (x.label || "تحميل"))}</a>`).join("")}${f.length ? "</div>" : ""}</div></article>`;
  };
  const c = crumbs([{ t: "الكتب" }]);
  return mkPage({
    nav: "books", path: "/books/",
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("book-open", 34)}</span>`, "الكتب", `${secById.books.desc} — ${counted(DB.books.length, "book")}`),
    html: `${groups.map(g => `<section>${head2(esc(g.g))}<div class="books">${g.items.map(card).join("")}</div></section>`).join("")}`,
    title: withSite(`الكتب — ${counted(DB.books.length, "book")}${pdf ? " للقراءة والتحميل" : ""}`),
    description: clip(pdf ? `مؤلفات ${NAME_FULL} وشروحه للقراءة والتحميل (PDF).` : `كتب ${NAME_FULL} المطبوعة: ${DB.books.map(k => k.title).join("، ")}.`, 200), jsonld: [c.ld],
  });
}

function announcementsPage() {
  const c = crumbs([{ t: "الإعلانات" }]), list = state.ann;
  return mkPage({
    nav: "announcements", path: href.announcements(),
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("calendar", 34)}</span>`, "إعلانات الدروس", "مواعيد دروس الشيخ وأماكنها. اضغط على الإعلان لعرضه بالحجم الكامل."),
    html: list.length ? `<div class="posters">${list.map((a, i) => poster(a, i, true)).join("")}</div>` : `<p class="empty">لا توجد إعلانات حالية.</p>`,
    title: withSite("إعلانات الدروس"), description: `مواعيد دروس ${NAME_FULL} وأماكنها.`, jsonld: [c.ld],
  });
}

/* ───────── The weekly schedule (/schedule/ and the home page) ─────────
   Everything here comes from site/data/schedule.json (SCHEDULE in core.js). The page is pre-rendered without anything that
   depends on the hour; js/schedule.js then marks today, works out the adhan times and, while lessons run, the next lesson. */
const SG = {   /* the prayer marks: the sun's place in the sky over a horizon, in the line style of the hut mark */
  fajr: '<path d="M3 19h18"/><path d="M7 19a5 5 0 0 1 10 0"/><path d="M12 6v5m-3-2 3-3 3 3"/>',
  dhuhr: '<circle cx="12" cy="10" r="4"/><path d="M12 2v1.5M12 16.5V18M4 10h1.5M18.5 10H20M6.3 4.3l1 1M16.7 4.3l-1 1"/><path d="M3 21h18"/>',
  asr: '<circle cx="15.5" cy="9" r="3.6"/><path d="M15.5 2.2v1.3M21.5 9h1.3M19.8 4.7l.9-.9M10 4.7l-.9-.9"/><path d="M2 19h20"/><path d="M5 19l3.5-3.5L12 19l3.5-3.5L19 19"/>',
  maghrib: '<path d="M2 17h20"/><path d="M6 17a6 6 0 0 1 12 0"/><path d="M12 5.5V8M4.6 9.6l1.6 1.6M19.4 9.6l-1.6 1.6"/><path d="M8 21h8"/>',
  isha: '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M18 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>',
};
export const sg = (k, n = 22) => `<svg class="ic sg" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SG[k] || ""}</svg>`;
const hits = new Map();
const bookHref = b => {
  if (b.series && seriesById[b.series]) return href.series(b.series);
  if (!b.q) return "";
  if (!hits.has(b.q)) hits.set(b.q, state.DB.lessons.some(l => match(l, b.q)));
  return hits.get(b.q) ? href.search("?q=" + encodeURIComponent(b.q)) : "";
};
const bookKey = b => b.series || (b.q ? "q:" + b.q : "t:" + norm(b.title.replace(/^شرح\s+/, "")));
const placeTxt = k => { const p = SCHEDULE.places[k]; return p ? `${esc(p.name)}${p.town ? "، " + esc(p.town) : ""}` : ""; };
const slotDays = () => SCHEDULE.week.filter(d => d.sessions.length);
const nBooks = d => d.sessions.reduce((a, s) => a + s.books.length, 0);
const adhan = (k, place) => `<span class="sk-adh" data-p="${k}" data-place="${esc(place)}"></span>`;

function skBook(b) {
  const h = bookHref(b), t = `${esc(b.title)}${b.by ? ` <small>${esc(b.by)}</small>` : ""}`;
  return `<li data-s="${b.subject}">${h ? `<a href="${h}" title="تسجيلات ${esc(b.title)} في المكتبة">${t}</a>` : `<span>${t}</span>`}</li>`;
}
function skSession(s) {
  return `<div class="sk-slot" data-slot="${s.after}" style="--c:${SCHEDULE.slots.indexOf(s.after) + 2}">
    <p class="sk-when">${sg(s.after)}<b>${SLOTS[s.after].t}</b>${adhan(s.after, s.place)}</p>
    <ol class="sk-books">${s.books.map(skBook).join("")}</ol>
    <p class="sk-place">${ic("map-pin", 15)} ${placeTxt(s.place)}</p></div>`;
}
/* the week: a timetable on wide screens (a row per day, a column per prayer), a stack of day cards on phones */
function skWeek() {
  const cols = SCHEDULE.slots;
  const day = (d, i) => {
    const n = nBooks(d);
    return `<section class="sk-day${d.sessions.length ? "" : " sk-rest"}" id="d-${d.k}" data-day="${d.k}" aria-labelledby="h-${d.k}" style="--i:${i}">
      <h3 class="sk-dn" id="h-${d.k}"><span class="sk-dw">${d.t}</span><span class="sk-tag" hidden>اليوم</span>
      <small>${d.sessions.length ? `${counted(d.sessions.length, "sitting")}، ${counted(n, "book")}` : "لا دروس"}</small></h3>
      ${d.sessions.length ? cols.map(c => { const s = d.sessions.find(x => x.after === c); return s ? skSession(s) : `<div class="sk-slot sk-none" style="--c:${cols.indexOf(c) + 2}" aria-hidden="true"></div>`; }).join("")
        : `<p class="sk-off">لا دروس في هذا اليوم</p>`}</section>`;
  };
  return `<div class="sk-week" style="--cols:${cols.length}">
    <div class="sk-hd" aria-hidden="true"><span></span>${cols.map(c => `<span>${sg(c, 20)} ${SLOTS[c].t}</span>`).join("")}</div>
    ${SCHEDULE.week.map(day).join("")}</div>`;
}
const skDays = () => `<nav class="sk-days" aria-label="أيام الأسبوع">${SCHEDULE.week.map(d => `<a href="#d-${d.k}" data-day="${d.k}"${d.sessions.length ? "" : ' class="rest"'}><b>${d.t}</b><small>${d.sessions.length ? counted(d.sessions.length, "sitting") : "لا دروس"}</small></a>`).join("")}</nav>`;
const subjectsUsed = () => SECTIONS.filter(s => SCHEDULE.week.some(d => d.sessions.some(x => x.books.some(b => b.subject === s.id))));
const skFilter = () => `<div class="sk-filter" role="group" aria-label="اعرض كتب علم واحد">
    <button type="button" data-f="" aria-pressed="true">الكل</button>${subjectsUsed().map(s => `<button type="button" data-f="${s.id}" aria-pressed="false">${s.title}</button>`).join("")}</div>`;

/* every book once, with each day and time it is read: what a student looks for first */
function skIndex() {
  const books = new Map();
  for (const d of SCHEDULE.week) for (const s of d.sessions) for (const b of s.books) {
    const k = bookKey(b), e = books.get(k) || { b, when: [] };
    if (b.title.length > e.b.title.length || (b.by && !e.b.by)) e.b = { ...b, by: b.by || e.b.by };
    e.when.push({ d, s }); books.set(k, e);
  }
  const groups = subjectsUsed().map(sec => ({ sec, list: [...books.values()].filter(e => e.b.subject === sec.id) }));
  const other = [...books.values()].filter(e => !e.b.subject);
  if (other.length) groups.push({ sec: { id: "", title: "أخرى" }, list: other });
  const when = w => `<a class="sk-chip" href="#d-${w.d.k}" data-day="${w.d.k}">${w.d.t}<small>${SLOTS[w.s.after].p}، ${esc(SCHEDULE.places[w.s.place].town || SCHEDULE.places[w.s.place].name)}</small></a>`;
  return `<div class="sk-index">${groups.map((g, i) => `<section class="sk-ig" data-s="${g.sec.id}" style="--i:${i}" aria-labelledby="ig-${g.sec.id || "x"}">
    <h3 id="ig-${g.sec.id || "x"}">${g.sec.title} <small>${counted(g.list.length, "book")}</small></h3>
    <ul role="list">${g.list.map(e => { const h = bookHref(e.b), t = `${esc(e.b.title)}${e.b.by ? ` <small>${esc(e.b.by)}</small>` : ""}`;
      return `<li data-s="${e.b.subject}"><span class="sk-it">${h ? `<a href="${h}">${t}</a>` : t}</span><span class="sk-iw">${e.when.map(when).join("")}</span></li>`; }).join("")}</ul></section>`).join("")}</div>`;
}
function skPlaces() {
  return `<div class="sk-places">${Object.values(SCHEDULE.places).map((p, i) => {
    const at = SCHEDULE.week.map(d => ({ d, ss: d.sessions.filter(s => s.place === p.k) })).filter(x => x.ss.length);
    if (!at.length) return "";
    return `<article class="sk-pl" style="--i:${i}"><p class="sk-pt">${ic("map-pin", 20)}<span><strong>${esc(p.name)}</strong>${p.town ? `<span>${esc(p.town)}</span>` : ""}</span></p>
      ${p.note ? `<p class="sk-pn">${esc(p.note)}</p>` : ""}
      <ul role="list">${at.map(x => `<li><a href="#d-${x.d.k}" data-day="${x.d.k}">${x.d.t}</a> ${x.ss.map(s => SLOTS[s.after].t).join(" و")}</li>`).join("")}</ul></article>`;
  }).join("")}</div>`;
}
function skStatus() {
  const tg = SCHEDULE.live ? `<a class="btn${SCHEDULE.status === "active" ? " brass" : ""}" href="${esc(SCHEDULE.live)}" target="_blank" rel="noopener">${brand("telegram", 18)} قناة الشيخ</a>` : "";
  return SCHEDULE.status === "active"
    ? `<div class="sk-status live" role="note"><span class="sk-dot" aria-hidden="true"></span><div><strong>${esc(SCHEDULE.notice || "الدروس قائمة")}</strong><p>تُبث الدروس مباشرة على قناة الشيخ في تيليجرام.</p></div>${tg}</div>`
    : `<div class="sk-status paused" role="note"><span class="sk-stamp" aria-hidden="true">معلّقة</span><div><strong>${esc(SCHEDULE.notice || "الدروس معلّقة في الفترة الحالية.")}</strong>
      <p>هذا جدول الدروس المعتاد. يُعلَن استئناف الدروس في قناة الشيخ، وتُبث منها مباشرة.</p></div>${tg}</div>`;
}
/* the home page block: the status and today's lessons (filled in by js/schedule.js), a link to the whole week */
export function scheduleTeaser() {
  const towns = [...new Set(Object.values(SCHEDULE.places).filter(p => SCHEDULE.week.some(d => d.sessions.some(s => s.place === p.k))).map(p => p.town).filter(Boolean))];
  const days = slotDays().length;
  return `<a class="sk-teaser${SCHEDULE.status === "paused" ? " paused" : ""}" href="${href.schedule()}">
    <span class="sk-tz-ic" aria-hidden="true">${ic("calendar-days", 30)}</span>
    <span class="sk-tz-b"><strong>${SCHEDULE.status === "paused" ? "الدروس معلّقة في الفترة الحالية" : "دروس هذا الأسبوع"}</strong>
    <span class="sk-tz-l" data-sk-line>${counted(days, "day")} في الأسبوع، بعد ${SCHEDULE.slots.map(k => SLOTS[k].p).join(" و")}، في ${towns.map(townIn).join(" و")}.</span></span>
    <span class="sk-tz-go">الجدول ${ic("chevron-left", 16)}</span></a>`;
}
function schedulePage() {
  const c = crumbs([{ t: "جدول الدروس" }]);
  const towns = [...new Set(Object.values(SCHEDULE.places).map(p => p.town).filter(Boolean))];
  const all = slotDays().flatMap(d => d.sessions.flatMap(s => s.books.map(b => b.title)));
  return mkPage({
    nav: "schedule", path: href.schedule(), wire: { t: "schedule" }, bandCls: "band-sk",
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("calendar-days", 34)}</span>`, "جدول الدروس",
      `دروس الشيخ في الأسبوع وأماكنها في ${towns.map(townIn).join(" و")}. المواعيد بعد الصلوات، وبجانب كل مجلس وقت الأذان تقريبًا.`),
    html: `${skStatus()}
      <section class="sk-now" id="sk-now" aria-label="اليوم" hidden></section>
      ${head2("الأسبوع")}${skFilter()}${skDays()}${skWeek()}
      ${head2("الكتب في الجدول")}<p class="sk-intro">كل كتاب مرة واحدة، ومعه أيام قراءته. اسم الكتاب يفتح تسجيلاته في المكتبة إن وُجدت.</p>${skIndex()}
      ${head2("أماكن الدروس")}${skPlaces()}
      <p class="sk-foot">${ic("clock", 15)} أوقات الأذان محسوبة بتقويم أم القرى لموقع كل مسجد، وقد تختلف دقيقة أو دقيقتين.${SCHEDULE.checked ? ` آخر مراجعة للجدول: ${fmtDate(SCHEDULE.checked)}.` : ""}</p>`,
    title: withSite("جدول الدروس الأسبوعي"),
    description: clip(`مواعيد دروس ${NAME_FULL} في الأسبوع وأماكنها${SCHEDULE.status === "paused" ? " (الدروس معلّقة حاليًا)" : ""}: ${[...new Set(all)].join("، ")}.`, 200),
    jsonld: [c.ld],
  });
}

/* Scholars' recommendations (photos + transcription) and written advice (PDFs), from DOCS in core.js */
const docTile = (d, i) => `<figure class="poster" style="--i:${i}"><a class="poster-img" href="${href.documents()}#${d.id}"><img src="${d.thumb}" alt="${esc(d.title)}" width="560" height="${d.h ? Math.round(d.h * 560 / d.w) : 725}" loading="lazy" decoding="async"></a>
    <figcaption><span class="t">${esc(d.title)}</span><span class="s">${ic("calendar", 14)} ${esc(d.date)}</span></figcaption></figure>`;
export const docsHome = () => [...DOCS.tazkiyat, ...DOCS.wasaya].slice(0, 4).map(docTile).join("");
function documentsPage() {
  const c = crumbs([{ t: "التزكيات والوصايا" }]);
  const letter = (d, i) => `<article class="doc" id="${d.id}" style="--i:${i}" aria-labelledby="${d.id}-h">
      <a class="doc-img" href="${d.image}" target="_blank" rel="noopener" aria-label="عرض الصورة بالحجم الكامل: ${esc(d.title)}"><img src="${d.thumb}" alt="صورة ${esc(d.title)}" width="560" height="${Math.round(d.h * 560 / d.w)}" loading="lazy" decoding="async"></a>
      <div class="doc-b"><h3 id="${d.id}-h">${esc(d.title)}</h3><p class="doc-m">${ic("calendar", 15)} ${esc(d.date)}</p>
        <div class="doc-text">${d.text.map(t => `<p>${esc(t)}</p>`).join("")}</div>${d.note ? `<p class="doc-note">${esc(d.note)}</p>` : ""}
        <div class="btns"><a class="btn" href="${d.image}" target="_blank" rel="noopener">${ic("external-link", 16)} الصورة بالحجم الكامل</a><a class="btn" href="${d.image}" download="${esc(d.title)}.jpg">${ic("download", 16)} تحميل الصورة</a></div></div></article>`;
  const advice = (d, i) => `<article class="book" id="${d.id}" style="--i:${i}"><a class="doc-pdf" href="${d.pdf}" target="_blank" rel="noopener" aria-label="قراءة: ${esc(d.title)}"><img src="${d.thumb}" alt="" width="560" height="725" loading="lazy" decoding="async"></a>
      <div class="book-b"><h3>${esc(d.title)}</h3><p class="doc-m">${ic("file-text", 15)} كتبها: ${esc(d.by)}</p><p class="doc-m">${ic("calendar", 15)} ${esc(d.date)}</p>${d.desc ? `<p>${esc(d.desc)}</p>` : ""}
        <div class="btns"><a class="btn pri" href="${d.pdf}" target="_blank" rel="noopener">${ic("book-open", 16)} قراءة (PDF، ${fmtNum(d.pages)} ${d.pages === 1 ? "صفحة" : "صفحات"})</a><a class="btn sm" href="${d.pdf}" download>${ic("download", 15)} تحميل</a></div></div></article>`;
  return mkPage({
    nav: "documents", path: href.documents(),
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("award", 34)}</span>`, "التزكيات والوصايا", "تزكيات أهل العلم للشيخ، ووصاياه التي نقلها عنه طلابه مكتوبة."),
    html: `<section aria-labelledby="tz-h">${head2('<span id="tz-h">تزكيات أهل العلم للشيخ</span>')}<div class="docs">${DOCS.tazkiyat.map(letter).join("")}</div></section>
      <section aria-labelledby="ws-h">${head2('<span id="ws-h">وصايا الشيخ مكتوبة</span>')}<div class="books">${DOCS.wasaya.map(advice).join("")}</div></section>`,
    title: withSite("التزكيات والوصايا"), description: `تزكيات أهل العلم ل${NAME_FULL.slice(1)}، ووصاياه المكتوبة.`, jsonld: [c.ld],
  });
}

/* Bio text blocks: a string is a paragraph, an array a bullet list, {ol:[…]} a numbered list, {h:"…"} a sub-heading, {links:[{label,url}]} a list of links.
   Older bio.json files with `paragraphs` + `items` still work. Links: https URLs, or a path on this site (e.g. a PDF under /files/). */
const aboutLink = x => {
  const own = typeof x.url === "string" && /^\/[\w./-]+$/.test(x.url);
  const href = esc(own ? x.url : safeUrl(x.url)), ext = own ? "" : ' target="_blank" rel="noopener"';
  if (!x.kind) return `<a href="${href}"${ext}>${esc(x.label || x.url)}</a>`;
  return `<a class="linkcard" href="${href}"${ext}><span class="lc-ic" aria-hidden="true">${ic(x.kind === "pdf" ? "file-text" : "external-link", 22)}</span><span class="lc-tx"><span class="lc-t">${esc(x.label || x.url)}</span>${x.note ? `<span class="lc-n">${esc(x.note)}</span>` : ""}</span><span class="lc-go" aria-hidden="true">${ic("chevron-left", 18)}</span></a>`;
};
const aboutBlocks = sec => {
  const blocks = Array.isArray(sec.blocks) ? sec.blocks : [...(sec.paragraphs || []), ...(sec.items && sec.items.length ? [sec.items] : [])];
  const li = x => `<li>${esc(x).replace(/ \(([^()]+)\)$/, ' <span class="note">($1)</span>')}</li>`;   // a trailing «(مرتين)» is drawn quieter
  return blocks.map(b => Array.isArray(b) ? `<ul>${b.map(li).join("")}</ul>`
    : b && typeof b.h === "string" ? `<h3>${esc(b.h)}</h3>`
    : b && Array.isArray(b.ol) ? `<ol>${b.ol.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`
    : b && Array.isArray(b.links) ? `<ul class="links">${b.links.map(x => `<li>${aboutLink(x)}</li>`).join("")}</ul>`
    : `<p>${esc(b)}</p>`).join("");
};

function aboutPage() {
  const b = state.bio; if (!b) return null;
  const c = crumbs([{ t: "عن الشيخ" }]);
  const photo = b.photo && /^(\/[\w./-]+|https:\/\/.+)$/.test(b.photo) ? b.photo : "";
  const pre = Array.isArray(b.preface) ? b.preface.filter(x => typeof x === "string") : [];   // opening paragraphs before the first section
  const html = `<div class="about">${c.html}
    <header class="about-h">${photo ? `<img class="about-photo" src="${esc(photo)}" alt="${esc(NAME)}" width="220" height="220">` : ""}<div>${b.basmala ? `<p class="about-basmala">${esc(b.basmala)}</p>` : ""}<h1 class="page-h">${esc(b.title || NAME)}<span class="dua"> حفظه الله</span></h1>${!pre.length && (b.lede || b.summary) ? `<p class="lede">${esc(b.lede || b.summary)}</p>` : ""}</div></header>
    ${pre.length ? `<div class="about-pre">${pre.map(x => `<p>${esc(x)}</p>`).join("")}</div>` : ""}
    ${(b.sections || []).map(sec => `<section class="about-sec${sec.extra ? " about-extra" : ""}${sec.cols ? " about-cols" : ""}"><h2>${esc(sec.title || "")}</h2>${sec.intro ? `<p class="about-intro">${esc(sec.intro)}</p>` : ""}${aboutBlocks(sec)}</section>`).join("")}
    ${b.sources && b.sources.length ? `<section class="about-sec"><h2>المصادر</h2><ul>${b.sources.map(x => `<li>${x.url ? `${aboutLink(x)}` : esc(x.label || "")}</li>`).join("")}</ul></section>` : ""}</div>`;
  return mkPage({
    nav: "about", path: "/about/", html, ogType: "profile",
    title: withSite("عن الشيخ"), description: clip(b.summary || `نبذة عن ${NAME_FULL}.`, 160),
    jsonld: [c.ld, { "@context": "https://schema.org", "@type": "Person", name: FULL_NAME, alternateName: ["إبراهيم ظفراني", "الشيخ إبراهيم ظفراني", NAME], honorificPrefix: "الشيخ", url: SITE + "/about/", ...(photo ? { image: photo.startsWith("/") ? SITE + photo : photo } : {}), sameAs: LINKS.map(x => x.h) }],
  });
}

/* «تواصل معنا»: a form posted to the Worker (worker/contact.js). Works without JS (303 to /contact/sent/ or /contact/error/);
   with JS, app.js sends it with fetch and answers in place. Field limits match LIMITS in worker/contact.js. */
const CF_ERR = ["name", "email", "message", "busy"];
function contactPage(step = "", params = new URLSearchParams()) {
  const c = crumbs(step ? [{ t: "تواصل معنا", h: href.contact() }, { t: step === "sent" ? "تم الإرسال" : "تعذّر الإرسال" }] : [{ t: "تواصل معنا" }]);
  const err = step === "error" ? oneOf(params.get("e"), CF_ERR, "fail") : "";
  const note = step === "sent" ? `<p class="cf-st ok" role="status">${ic("circle-check", 20)} ${CONTACT_MSG.sent}</p>`
    : err ? `<p class="cf-st bad" role="alert">${ic("circle-alert", 20)} ${CONTACT_MSG[err]}</p>` : `<p class="cf-st" id="cf-st" role="status" aria-live="polite"></p>`;
  const field = (id, label, input, hint = "") => `<div class="cf-f"><label for="cf-${id}">${label}</label>${input}${hint ? `<small id="cf-${id}-h">${hint}</small>` : ""}</div>`;
  const form = step === "sent" ? `<p><a class="btn" href="${href.contact()}">${ic("send", 16)} إرسال رسالة أخرى</a> <a class="btn pri" href="/">العودة للرئيسية</a></p>`
    : `<form class="cf" id="cf" action="/contact" method="post" accept-charset="utf-8">
      <div class="cf-row">${field("name", "الاسم", `<input id="cf-name" name="name" type="text" required maxlength="80" autocomplete="name">`)}
      ${field("email", "البريد الإلكتروني", `<input id="cf-email" name="email" type="email" required maxlength="200" autocomplete="email" dir="ltr" aria-describedby="cf-email-h">`, "يصلك الرد عليه، ولا يُنشر.")}</div>
      ${field("subject", 'الموضوع <span class="opt">(اختياري)</span>', `<input id="cf-subject" name="subject" type="text" maxlength="150">`)}
      ${field("message", "الرسالة", `<textarea id="cf-message" name="message" required minlength="10" maxlength="5000" rows="7"></textarea>`)}
      <div class="cf-hp" aria-hidden="true"><label>اترك هذا الحقل فارغًا <input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>
      <input type="hidden" name="t" value="">
      <div class="cf-go"><button type="submit" class="btn brass cf-send"><span class="cf-send-in">${ic("send", 18)} إرسال الرسالة</span></button></div>
    </form>`;
  return mkPage({
    nav: "contact", path: step ? `/contact/${step}/` : href.contact(), noindex: !!step,
    band: pageBand(c, `<span class="sec-ic" aria-hidden="true">${ic("mail", 34)}</span>`, "تواصل معنا", "لإرسال سؤال أو ملاحظة أو اقتراح إلى القائمين على الموقع الرسمي."),
    html: `<div class="cf-wrap"><section class="cf-card" aria-label="نموذج التواصل">${note}${form}</section>
      <aside class="cf-side"><h2 class="cf-h">حسابات الشيخ الرسمية</h2><p>للدروس والإعلانات أولًا بأول:</p>${socials("sm")}</aside></div>`,
    title: withSite(step === "sent" ? "تم الإرسال" : "تواصل معنا"), description: `راسل القائمين على الموقع الرسمي ل${NAME_FULL.slice(1)}.`, jsonld: [c.ld],
  });
}

export function notFoundPage() {
  return mkPage({ status: 404, noindex: true, nav: "", path: "/404.html", title: withSite("الصفحة غير موجودة"), description: "الصفحة المطلوبة غير موجودة.",
    html: `<div class="empty"><h1>الصفحة غير موجودة</h1><p><a class="btn pri" href="/">العودة للرئيسية</a> <a class="btn" href="/search/">البحث في المكتبة</a></p></div>` });
}

/* path -> page. Unknown or malformed paths give the 404 page. */
export function resolve(pathname, params = new URLSearchParams()) {
  const raw = String(pathname).split("/").filter(Boolean);
  const segs = raw.map(x => safeDecode(x).slice(0, 80));
  if (segs.some((x, i) => x === "" && raw[i] !== "")) return notFoundPage();      // malformed %-encoding
  const [a, b] = segs;
  let p = null;
  if (!a || a === "index.html") p = home();
  else if (segs.length === 1 && a === "library") p = library();
  else if (segs.length === 1 && a === "books") p = booksPage();
  else if (segs.length === 1 && a === "articles") p = articlesPage();
  else if (segs.length === 2 && a === "article") p = articlePage(b);
  else if (segs.length === 1 && a === "about") p = aboutPage();
  else if (segs.length === 1 && a === "announcements") p = announcementsPage();
  else if (segs.length === 1 && a === "schedule" && hasSchedule()) p = schedulePage();
  else if (segs.length === 1 && a === "tazkiyat" && hasDocs()) p = documentsPage();
  else if (segs.length === 1 && a === "contact") p = contactPage();
  else if (segs.length === 2 && a === "contact" && (b === "sent" || b === "error")) p = contactPage(b, params);
  else if (segs.length === 1 && a === "search") p = searchPage(params);
  else if (segs.length === 2 && a === "section") p = sectionPage(b);
  else if (segs.length === 2 && a === "series") p = seriesPage(b);
  else if (segs.length === 2 && a === "lesson") p = lessonPage(b);
  return p || notFoundPage();
}


/* ───────── Chrome: header, drawer, docked player, bottom bar, footer, <head> ───────── */
const navItems = () => {
  const items = [...visible().map(s => ({ id: s.id, t: s.title, i: s.icon, h: href.section(s), n: s.id === "books" ? 0 : sectionCount(s.id) }))];
  if (state.articles.length) items.splice(items.findIndex(x => x.id === "books") + 1 || items.length, 0, { id: "articles", t: "المقالات", i: "scroll-text", h: href.articles(), n: state.articles.length });
  if (state.bio) items.push({ id: "about", t: "عن الشيخ", i: "book-marked", h: href.about() });
  return items;
};
const extraItems = () => [...(hasSchedule() ? [{ id: "schedule", t: "جدول الدروس", i: "calendar-days", h: href.schedule() }] : []), ...(state.ann.length ? [{ id: "announcements", t: "إعلانات الدروس", i: "calendar", h: href.announcements(), n: state.ann.length }] : []),
  ...(hasDocs() ? [{ id: "documents", t: "التزكيات والوصايا", i: "award", h: href.documents() }] : []), ...(CONTACT ? [{ id: "contact", t: "تواصل معنا", i: "mail", h: href.contact() }] : [])];
const SHORT_HEAD = "الشيخ إبراهيم ظفراني";   // the header on phones, where the full name would wrap into the buttons
const cur = (nav, id) => nav === id ? ' class="on" aria-current="page"' : "";
export function chromeTop(nav) {
  const items = navItems();
  const drawerItems = [{ id: "home", t: "الرئيسية", i: "house", h: "/" }, { id: "library", t: "كل الأقسام", i: "layout-grid", h: href.library() }, { id: "search", t: "بحث", i: "search", h: href.search() }, ...extraItems(), ...items];
  return `<header class="top"><div class="wrap top-in">
    <a class="brand" href="/"><span class="mark" aria-hidden="true">${STAR}</span><span><strong><span class="nm-l">${NAME}</span><span class="nm-s">${SHORT_HEAD}</span> <span class="hd">حفظه الله</span></strong><small>دروس وخطب ومجالس سرد</small><span class="sr-only">، الصفحة الرئيسية</span></span></a>
    <nav class="nav" id="nav" aria-label="الأقسام"><a href="/" data-nav="home"${cur(nav, "home")}>الرئيسية</a>${items.map(x => `<a href="${x.h}" data-nav="${x.id}"${cur(nav, x.id)}>${x.t}</a>`).join("")}${hasSchedule() ? `<a href="${href.schedule()}" data-nav="schedule"${cur(nav, "schedule")}>الجدول</a>` : ""}</nav>
    <a class="icon-btn" id="hsearch" href="${href.search()}" aria-label="بحث">${ic("search", 19)}</a>
    <button type="button" class="icon-btn" id="theme" aria-label="تبديل الوضع الليلي">${ic("moon", 19)}</button>
    <button type="button" class="icon-btn burger" id="burger" aria-label="القائمة" aria-expanded="false" aria-controls="drawer">${ic("menu", 21)}</button>
  </div></header>
  <div class="scrim" id="scrim" hidden></div>
  <aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="القائمة الرئيسية" aria-hidden="true">
    <div class="drawer-h"><span>القائمة</span><button type="button" class="icon-btn" id="drawer-x" aria-label="إغلاق">${ic("x", 21)}</button></div>
    <nav class="drawer-nav" id="drawer-nav" aria-label="القائمة">${drawerItems.map(x => `<a href="${x.h}" data-nav="${x.id}"${cur(nav, x.id)}>${ic(x.i, 21)}<span>${x.t}</span>${x.n ? `<small>${fmtNum(x.n)}</small>` : ""}</a>`).join("")}</nav>
    <div class="drawer-f"><span class="drawer-fh">قنوات الشيخ وحساباته</span>${socials("sm")}</div>
  </aside>`;
}
/* The docked player: one <audio> for the whole visit, so listening carries on while the visitor browses. Filled by app.js. */
const dock = () => `<div class="dock" id="dock" hidden><div class="wrap dock-in">
    <a class="d-l" id="d-link" href="/"><span class="art mini" id="d-art" aria-hidden="true"></span><span class="tt"><span class="t" id="d-title"></span><span class="s" id="d-sub"></span></span></a>
    <div class="d-ctl">${cbtn("d-next", "skip-forward", "الدرس التالي", 20)}${cbtn("d-fwd", "rotate-cw", "تقديم ١٥ ثانية", 22)}${cbtn("d-play", "play", "تشغيل", 22, "cb play")}${cbtn("d-back", "rotate-ccw", "رجوع ١٥ ثانية", 22)}${cbtn("d-prev", "skip-back", "الدرس السابق", 20)}</div>
    <div class="d-pr"><span id="d-cur">0:00</span><input type="range" class="seek" id="d-seek" min="0" max="0" value="0" step="1" aria-label="موضع التشغيل"><span id="d-dur"></span></div>
    <button type="button" class="d-rate" id="d-rate" aria-label="سرعة التشغيل">${speedLabel(1)}</button>
    ${cbtn("d-q", "list-video", "قائمة التشغيل", 21)}${cbtn("d-x", "x", "إغلاق المشغل", 20)}
    <audio id="d-aud" preload="none"></audio></div>
    <div class="qp" id="qp" hidden role="dialog" aria-label="قائمة التشغيل"><div class="qp-h"><span><strong>قائمة التشغيل</strong><small id="qp-sub"></small></span>${cbtn("qp-x", "x", "إغلاق قائمة التشغيل", 20)}</div><ol class="qp-l" id="qp-l"></ol></div></div>`;
export function chromeBottom(nav) {
  const vis = navItems(), extra = ["khutab", "sard", "books"].map(id => vis.find(s => s.id === id)).filter(Boolean)[0];
  const items = [{ id: "home", t: "الرئيسية", i: "house", h: "/" }, { id: "library", t: "الأقسام", i: "layout-grid", h: href.library() }, { id: "search", t: "بحث", i: "search", h: href.search(), mid: true }];
  if (hasSchedule()) items.push({ id: "schedule", t: "الجدول", i: "calendar-days", h: href.schedule() });
  else if (extra) items.push({ id: extra.id, t: extra.t.replace("الدروس ", ""), i: extra.i, h: extra.h });
  return `${dock()}<nav class="bottom" id="bottom" aria-label="التنقل السريع">${items.map(x => `<a class="bn${x.mid ? " mid" : ""}" href="${x.h}" data-nav="${x.id}"${nav === x.id ? ' aria-current="page"' : ""}><span class="bn-i">${ic(x.i, x.mid ? 24 : 22)}</span><span>${x.t}</span></a>`).join("")}
    <a class="bn" href="#" role="button" data-nav="more" id="bn-more"><span class="bn-i">${ic("menu", 22)}</span><span>المزيد</span></a></nav>`;
}
/* Footer: a dark band like the header (star mark and name, the site's pages, the Sheikh's accounts, contact). */
export const footer = () => {
  const pages = [{ t: "كل الأقسام", h: href.library() }, ...(state.articles.length ? [{ t: "المقالات", h: href.articles() }] : []), ...(state.DB.books.length ? [{ t: "الكتب", h: href.books() }] : []), ...(hasSchedule() ? [{ t: "جدول الدروس", h: href.schedule() }] : []), ...(state.ann.length ? [{ t: "إعلانات الدروس", h: href.announcements() }] : []),
    ...(state.bio ? [{ t: "عن الشيخ", h: href.about() }] : []), ...(hasDocs() ? [{ t: "التزكيات والوصايا", h: href.documents() }] : []), { t: "البحث", h: href.search() }];
  return `<footer class="foot band"><div class="wrap foot-in">
  <div class="foot-id">
    <a class="foot-brand" href="/"><span class="mark" aria-hidden="true">${STAR}</span><span><small>${OFFICIAL_PRE}</small><strong>${FULL_NAME}</strong><span class="hd">حفظه الله ورعاه</span></span></a>
    <p class="foot-tag">دروس الشيخ في ضمد وصبيا وما حولها من منطقة جازان، ومجالس السرد والخطب، مرتّبة في سلاسل.</p>
    ${CONTACT ? `<a class="btn brass foot-mail" href="${href.contact()}">${ic("mail", 18)} تواصل معنا</a>` : ""}
  </div>
  <nav class="foot-col" aria-label="صفحات الموقع"><h2 class="foot-h">صفحات الموقع</h2><ul class="foot-pages" role="list">${pages.map(x => `<li><a href="${x.h}">${x.t}</a></li>`).join("")}</ul></nav>
  <div class="foot-col foot-acc"><h2 class="foot-h">قنوات الشيخ وحساباته</h2>${socials()}</div>
  </div>
  <div class="foot-base"><div class="wrap foot-base-in"><p>المواد الصوتية مأخوذة من <a href="${TG_CHANNEL}" target="_blank" rel="noopener">قنوات الشيخ على تيليجرام</a>.</p><p>آخر تحديث للفهرس: ${fmtDate(state.DB.updated)}</p></div></div></footer>`;
};

export function headHtml(p) {
  const url = SITE + p.path;
  return `<title>${esc(p.title)}</title>
<meta id="m-desc" name="description" content="${esc(p.description)}">
<link id="m-canon" rel="canonical" href="${esc(url)}">
<meta id="m-robots" name="robots" content="${p.noindex ? "noindex, follow" : "index, follow, max-image-preview:large"}">
<meta property="og:site_name" content="${esc(OFFICIAL_NAME)}"><meta property="og:locale" content="ar_SA"><meta id="og-type" property="og:type" content="${p.ogType}">
<meta id="og-title" property="og:title" content="${esc(ogTitle(p))}"><meta id="og-desc" property="og:description" content="${esc(p.description)}">
<meta id="og-url" property="og:url" content="${esc(url)}"><meta id="og-img" property="og:image" content="${esc(p.image)}">${p.image === OG_DEFAULT ? `
<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(OFFICIAL_NAME)} حفظه الله ورعاه">` : ""}
<meta name="twitter:card" content="summary_large_image"><meta id="tw-title" name="twitter:title" content="${esc(ogTitle(p))}"><meta id="tw-desc" name="twitter:description" content="${esc(p.description)}"><meta id="tw-img" name="twitter:image" content="${esc(p.image)}">
<meta name="theme-color" content="#0b1a1c">
${p.jsonld.length ? `<script id="ld" type="application/ld+json">${jsonLd(p.jsonld)}</script>` : '<script id="ld" type="application/ld+json">[]</script>'}`;
}
