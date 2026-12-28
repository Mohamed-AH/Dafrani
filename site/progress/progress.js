/* /progress/ — how far the audio upload (tools/fetch_audio.py) has got. Unlisted, for the people helping with the site.
   Reads, when it opens and every 5 minutes:
     /data/progress.json        (scripts/build.mjs) the lessons to host, by channel, with durations and series; a snapshot of what was hosted at build time
     media.json on GitHub       the live list of hosted lessons (raw.githubusercontent.com, cached there for about 5 minutes)
     the commits of media.json  each upload batch is one commit ("Audio: …"), so they give the time of the last batch and the pace
     /progress/r2.json          (worker/index.js) what is in the audio bucket right now, read every minute: files land there one by
                                one, before the batch that records them is pushed, so this moves between batches
   If GitHub can't be reached it shows the build's snapshot and says so. Everything is drawn with textContent: no HTML from data. */

export const PAUSED_AFTER_H = 3;   // no new batch for this long -> "paused"
export const PACE_DAYS = 7;        // the pace is the average over (at most) this many days
const POST = /^https:\/\/t\.me\/(?:c\/)?([A-Za-z0-9_]{4,32})\/(\d+)$/;
const HOUR = 3600e3, DAY = 24 * HOUR;
export const CHANNELS = { doros_dafrani: ["قناة الدروس", "Lessons channel"], khutb_dafrani: ["قناة الخطب", "Khutbahs channel"], ebrahimdafrani: ["مجالس السرد", "Sard sessions"] };

/* which lessons are hosted, per channel: a Set of post ids */
export function hostedSets(P, media) {
  const out = {};
  for (const ch of Object.keys(P.channels)) out[ch] = new Set(media ? [] : P.channels[ch].hosted);
  if (media) for (const k of Object.keys(media)) { const m = POST.exec(k); if (m && out[m[1]]) out[m[1]].add(+m[2]); }
  return out;
}

/* how many of the lessons to host a media.json lists */
export function countHosted(P, media) {
  const sets = hostedSets(P, media); let n = 0;
  for (const [ch, c] of Object.entries(P.channels)) for (const id of c.ids) if (sets[ch].has(id)) n++;
  return n;
}

/* the upload batches, newest first: commits of media.json whose message starts "Audio:" */
export function batches(commits) {
  return (Array.isArray(commits) ? commits : []).map(c => ({ sha: c?.sha, at: Date.parse(c?.commit?.committer?.date || c?.commit?.author?.date || ""), msg: String(c?.commit?.message || "") }))
    .filter(c => c.sha && Number.isFinite(c.at)).sort((a, b) => b.at - a.at);
}

/* which earlier state the pace is measured from: { sha, start } — the state just before the oldest batch of the last PACE_DAYS
   days (or, if the commit list doesn't reach that far back, the oldest commit in it) */
export function paceRef(commits, now) {
  const all = batches(commits), from = now - PACE_DAYS * DAY;
  const inWin = all.filter(c => /^Audio:/.test(c.msg) && c.at >= from);
  if (!inWin.length) return null;
  const oldest = inWin[inWin.length - 1], i = all.indexOf(oldest);
  return i + 1 < all.length ? { sha: all[i + 1].sha, start: oldest.at } : { sha: oldest.sha, start: oldest.at, self: true };
}

export function compute(P, media, commits, now, refCount = null, r2 = null) {
  const sets = hostedSets(P, media);
  const t = { total: 0, hosted: 0, secTotal: 0, secHosted: 0 }, chans = [], ser = P.series.map(([id, title]) => ({ id, title, total: 0, hosted: 0 }));
  for (const [ch, c] of Object.entries(P.channels)) {
    const r = { ch, name: CHANNELS[ch] || [ch, ch], total: c.ids.length, hosted: 0, secTotal: 0, secHosted: 0 };
    c.ids.forEach((id, i) => {
      const h = sets[ch].has(id), d = c.dur[i] || 0, s = ser[c.ser[i]];
      r.secTotal += d; if (h) { r.hosted++; r.secHosted += d; }
      if (s) { s.total++; if (h) s.hosted++; }
    });
    chans.push(r); t.total += r.total; t.hosted += r.hosted; t.secTotal += r.secTotal; t.secHosted += r.secHosted;
  }
  t.left = t.total - t.hosted; t.secLeft = t.secTotal - t.secHosted;
  t.bytes = media ? Object.values(media).reduce((a, m) => a + (Number.isFinite(m?.size) ? m.size : 0), 0) : P.hosted_bytes || 0;
  t.bytesLeft = t.secHosted > 0 ? t.bytes / t.secHosted * t.secLeft : null;

  const all = batches(commits), up = all.filter(c => /^Audio:/.test(c.msg));
  const r2New = r2 && r2.newest ? Date.parse(r2.newest) : NaN;
  const last = up[0] ? up[0].at : null, active = Math.max(last || 0, Number.isFinite(r2New) ? r2New : 0) || null;   // the last sign of uploading
  t.recent = up.slice(0, 6).map(c => c.at);
  t.today = up.filter(c => c.at >= now - DAY).length;
  t.last = last;
  t.status = t.left <= 0 ? "done" : active === null ? (commits ? "none" : "unknown") : now - active > PAUSED_AFTER_H * HOUR ? "paused" : "running";
  if (r2 && Number.isFinite(r2.count)) {   // files in the bucket that no pushed batch lists yet (one file can serve two lessons, hence the Set)
    t.r2 = { count: r2.count, lastHour: r2.last_hour || 0, newest: Number.isFinite(r2New) ? r2New : null,
      pending: media ? Math.max(0, r2.count - new Set(Object.values(media).map(m => m && m.key)).size) : null };
  }

  const ref = paceRef(commits, now);
  if (ref && Number.isFinite(refCount) && t.hosted > refCount) {
    const days = Math.max(now - ref.start, HOUR) / DAY;
    t.pace = (t.hosted - refCount) / days;
    t.paceDays = days; t.paceEarly = now - ref.start < DAY;
    t.eta = t.left > 0 ? now + t.left / t.pace * DAY : null;
  }
  ser.forEach(s => s.left = s.total - s.hosted);
  t.series = ser.filter(s => s.total).sort((a, b) => ((a.hosted > 0 && a.left > 0) ? 0 : a.left ? 1 : 2) - ((b.hosted > 0 && b.left > 0) ? 0 : b.left ? 1 : 2) || b.left - a.left);
  t.channels = chans.sort((a, b) => b.total - a.total);
  return t;
}

/* ───────── page ───────── */
const AR = new Intl.NumberFormat("ar-SA"), EN = new Intl.NumberFormat("en-US");
const AR1 = new Intl.NumberFormat("ar-SA", { maximumFractionDigits: 1 }), EN1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const TZ = "Asia/Riyadh";
const dAR = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-arab", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dEN = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const tAR = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-arab", { timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit" });
const tEN = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit" });
const rAR = new Intl.RelativeTimeFormat("ar-SA-u-nu-arab", { numeric: "auto" }), rEN = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
/* "N days" in Arabic: يوم واحد، يومان، ٣–١٠ أيام، ١١+ يومًا */
const arDays = n => n <= 1 ? "يوم واحد" : n === 2 ? "يومين" : n <= 10 ? `${AR.format(n)} أيام` : `${AR.format(n)} يومًا`;
const pct = (a, b) => b ? a / b * 100 : 0;
function ago(ms, now) {
  const s = Math.max(0, (now - ms) / 1000);
  const [v, u] = s < 3600 ? [Math.round(s / 60), "minute"] : s < 172800 ? [Math.round(s / 3600), "hour"] : [Math.round(s / 86400), "day"];
  return [rAR.format(-v, u), rEN.format(-v, u)];
}

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k != null) e.append(k); return e; };
/* one bilingual line: Arabic, then English under it */
const bi = (ar, en, cls = "") => el("span", "bi " + cls, el("span", "ar", ar), el("span", "en", en));
const en = n => { const e = el("span", "en"); e.lang = "en"; e.dir = "ltr"; e.textContent = n; return e; };
function bar(a, b, cls = "") {
  const outer = el("div", "pg-bar " + cls), inner = el("i");
  inner.style.width = Math.min(100, pct(a, b)).toFixed(2) + "%";
  outer.setAttribute("role", "progressbar"); outer.setAttribute("aria-valuemin", "0"); outer.setAttribute("aria-valuemax", String(b)); outer.setAttribute("aria-valuenow", String(a));
  outer.append(inner); return outer;
}
const fixLang = root => root.querySelectorAll(".en").forEach(e => { e.lang = "en"; e.dir = "ltr"; });
function stat(labelAr, labelEn, valAr, valEn, cls = "") {
  return el("div", "pg-stat " + cls, el("div", "pg-k", bi(labelAr, labelEn)), el("div", "pg-v", bi(valAr, valEn)));
}

function render(root, P, t, now, live) {
  const S = {
    running: ["الرفع جارٍ", "Uploading", "ok"], paused: ["الرفع متوقف حاليًا", "Uploads are paused", "warn"],
    done: ["اكتمل رفع جميع الدروس", "All lessons are uploaded", "ok"], none: ["لم يبدأ الرفع بعد", "Uploads haven't started", "warn"],
    unknown: ["تعذّر معرفة حالة الرفع الآن", "Can't tell right now whether uploads are running", "warn"] }[t.status];
  const kids = [];
  kids.push(el("header", "pg-head", el("h1", null, bi("تقدّم رفع الصوتيات", "Audio upload progress")),
    el("p", "pg-sub", bi("رفع دروس الشيخ إبراهيم ظفراني من تيليجرام إلى الموقع", "Copying Sheikh Ibrahim Dafrani's lessons from Telegram to the site"))));

  const lastAgo = t.last ? ago(t.last, now) : null;
  const st = el("section", "pg-status pg-" + S[2], el("div", "pg-dot"), el("div", null, el("strong", null, bi(S[0], S[1])),
    lastAgo ? el("div", "pg-small", bi(`آخر دفعة ${lastAgo[0]} (${tAR.format(t.last)} بتوقيت الرياض)`, `Last batch ${lastAgo[1]} (${tEN.format(t.last)}, Riyadh time)`)) : null,
    t.r2 && t.r2.newest ? el("div", "pg-small", bi(`آخر ملف رُفع ${ago(t.r2.newest, now)[0]}، و${AR.format(t.r2.lastHour)} ${t.r2.lastHour === 1 ? "ملف" : t.r2.lastHour >= 3 && t.r2.lastHour <= 10 ? "ملفات" : "ملفًا"} في الساعة الأخيرة`,
      `Last file uploaded ${ago(t.r2.newest, now)[1]}, ${EN.format(t.r2.lastHour)} ${t.r2.lastHour === 1 ? "file" : "files"} in the last hour`)) : null,
    t.status === "paused" ? el("div", "pg-small", bi(`لم يُرفع شيء منذ أكثر من ${AR.format(PAUSED_AFTER_H)} ساعات.`, `Nothing new has been uploaded for more than ${PAUSED_AFTER_H} hours.`)) : null));
  kids.push(st);

  kids.push(el("section", "pg-main",
    el("div", "pg-big", el("b", null, AR1.format(pct(t.hosted, t.total)) + "٪"), en(EN1.format(pct(t.hosted, t.total)) + "%")),
    bar(t.hosted, t.total, "pg-bar-big"),
    el("div", "pg-small", bi(`${AR.format(t.hosted)} من ${AR.format(t.total)} درسًا على الموقع`, `${EN.format(t.hosted)} of ${EN.format(t.total)} lessons on the site`))));

  const eta = t.eta ? [dAR.format(t.eta), dEN.format(t.eta)] : t.status === "done" ? ["اكتمل", "Done"] : ["—", "not known yet"];
  const etaNote = t.eta ? (() => { const d = (t.eta - now) / DAY; return d < 1 ? ["خلال يوم تقريبًا", "within about a day"] : [`بعد نحو ${arDays(Math.round(d))}`, `in about ${Math.round(d) === 1 ? "a day" : EN.format(Math.round(d)) + " days"}`]; })() : null;
  kids.push(el("section", "pg-grid",
    stat("على الموقع", "Uploaded", AR.format(t.hosted), EN.format(t.hosted)),
    stat("المتبقي", "Left", AR.format(t.left), EN.format(t.left), "pg-left"),
    stat("الموعد المتوقع للانتهاء", "Expected finish", eta[0], eta[1], "pg-eta"),
    stat("السرعة", "Pace", t.pace ? `${AR.format(Math.round(t.pace))} درسًا في اليوم` : "—", t.pace ? `${EN.format(Math.round(t.pace))} lessons a day` : "not known yet"),
    stat("ساعات الصوت", "Hours of audio", `${AR.format(Math.round(t.secHosted / 3600))} رُفعت، ${AR.format(Math.round(t.secLeft / 3600))} متبقية`, `${EN.format(Math.round(t.secHosted / 3600))} done, ${EN.format(Math.round(t.secLeft / 3600))} left`),
    ...(t.r2 ? [stat("الملفات في التخزين الآن", "Files in storage now", AR.format(t.r2.count) + (t.r2.pending ? ` (${AR.format(t.r2.pending)} قبل الدفعة القادمة)` : ""),
      EN.format(t.r2.count) + (t.r2.pending ? ` (${EN.format(t.r2.pending)} ahead of the next batch)` : ""), "pg-live")] : []),
    stat("المساحة", "Storage", `${AR1.format(t.bytes / 1e9)} غيغابايت` + (t.bytesLeft ? `، ونحو ${AR.format(Math.round(t.bytesLeft / 1e9))} غيغابايت متبقية` : ""), `${EN1.format(t.bytes / 1e9)} GB` + (t.bytesLeft ? `, about ${EN.format(Math.round(t.bytesLeft / 1e9))} GB more` : ""))));
  const notes = [];
  if (etaNote) notes.push(bi(etaNote[0] + " بالسرعة الحالية.", etaNote[1] + " at the current pace."));
  if (t.pace) {
    const h = Math.round(t.paceDays * 24), d = Math.round(t.paceDays);
    const span = t.paceDays < 1 ? [h <= 1 ? "ساعة" : h === 2 ? "ساعتين" : h <= 10 ? `${AR.format(h)} ساعات` : `${AR.format(h)} ساعة`, h <= 1 ? "hour" : `${EN.format(h)} hours`]
      : [d <= 1 ? "يوم" : arDays(d), d <= 1 ? "day" : `${EN.format(d)} days`];
    notes.push(bi(`السرعة متوسط آخر ${span[0]}، وتشمل أوقات التوقف${t.paceEarly ? "، وهي تقدير أولي حتى يمرّ يوم كامل على الرفع" : ""}.`,
      `The pace is the average over the last ${span[1]}, pauses included${t.paceEarly ? ". It's an early estimate until the upload has run for a full day" : ""}.`));
  }
  if (notes.length) kids.push(el("p", "pg-small pg-note", ...notes));

  const chs = el("section", "pg-card", el("h2", null, bi("حسب القناة", "By channel")));
  for (const c of t.channels) chs.append(el("div", "pg-row", el("div", "pg-row-h", bi(c.name[0], c.name[1]),
    el("span", "pg-num", bi(`${AR.format(c.hosted)} / ${AR.format(c.total)}`, `${EN.format(c.hosted)} / ${EN.format(c.total)}`))), bar(c.hosted, c.total)));
  kids.push(chs);

  if (live.commits && t.recent.length) {
    const ul = el("ul", "pg-batches");
    for (const at of t.recent) { const a = ago(at, now); ul.append(el("li", null, bi(`${tAR.format(at)} (${a[0]})`, `${tEN.format(at)} (${a[1]})`))); }
    kids.push(el("section", "pg-card", el("h2", null, bi("آخر الدفعات", "Latest batches")),
      el("p", "pg-small", bi(`كل دفعة نحو ٢٥ درسًا. عدد الدفعات في آخر ٢٤ ساعة: ${AR.format(t.today)}`, `Each batch is about 25 lessons. Batches in the last 24 hours: ${EN.format(t.today)}`)), ul));
  }

  const det = el("details", "pg-card", el("summary", null, bi(`حسب الكتاب والسلسلة (${AR.format(t.series.length)})`, `By book or series (${EN.format(t.series.length)})`)));
  const tb = el("div", "pg-series");
  for (const s of t.series) tb.append(el("div", "pg-row", el("div", "pg-row-h", el("span", "ar pg-title", s.title),
    el("span", "pg-num", bi(`${AR.format(s.hosted)} / ${AR.format(s.total)}`, `${EN.format(s.hosted)} / ${EN.format(s.total)}`))), bar(s.hosted, s.total, s.left ? "" : "pg-full")));
  det.append(tb); kids.push(det);
  const old = root.querySelector("details.pg-card");   // the page redraws every minute: keep the list open and where it was
  if (old && old.open) { det.open = true; const y = old.querySelector(".pg-series")?.scrollTop || 0; requestAnimationFrame(() => { tb.scrollTop = y; }); }

  const src = live.media ? [] : [bi(`تعذّر الوصول إلى GitHub الآن، فالأرقام من نسخة الموقع المبنية ${ago(Date.parse(P.built), now)[0]}.`,
    `GitHub couldn't be reached just now, so the counts come from the site build of ${ago(Date.parse(P.built), now)[1]}.`)];
  kids.push(el("footer", "pg-foot pg-small", ...src,
    bi(`تتحدّث الصفحة وحدها كل دقيقة. آخر تحديث: ${tAR.format(now)}. يُعدّ الرفع متوقفًا إذا لم يُرفع شيء خلال ${AR.format(PAUSED_AFTER_H)} ساعات.`,
      `This page updates itself every minute. Last updated ${tEN.format(now)}. Uploads count as paused when nothing new has been uploaded for ${PAUSED_AFTER_H} hours.`)));
  root.replaceChildren(...kids);
  fixLang(root);
}

async function getJSON(url, opts) { const r = await fetch(url, opts); if (!r.ok) throw new Error(r.status + " " + url); return r.json(); }

async function refCountFor(P, ref) {
  if (!ref) return null;
  const k = "progress-ref:" + ref.sha;
  try { const v = localStorage.getItem(k); if (v !== null && /^\d+$/.test(v)) return +v; } catch {}
  const m = await getJSON(`https://raw.githubusercontent.com/${P.repo}/${ref.sha}/site/data/media.json`).catch(() => null);
  if (!m) return null;
  const n = countHosted(P, m);
  try { localStorage.setItem(k, String(n)); } catch {}   // a commit never changes, so its count is kept
  return n;
}

const S = { P: null, media: null, commits: null, refCount: null, r2: null, live: { media: false, commits: false } };

/* GitHub: the hosted list and the batches (every 5 minutes) */
async function loadGitHub() {
  const P = S.P, gh = `https://api.github.com/repos/${P.repo}`, br = encodeURIComponent(P.branch);
  const commits = await getJSON(`${gh}/commits?sha=${br}&path=site/data/media.json&per_page=100`, { headers: { Accept: "application/vnd.github+json" } }).catch(() => null);
  // media.json at the newest commit, by its id: the branch address is cached for up to 5 minutes, so a batch could show
  // as the last one while its lessons weren't counted yet. A commit's own address is new each time, so it is never stale.
  const head = Array.isArray(commits) && commits[0] && /^[0-9a-f]{40}$/.test(commits[0].sha) ? commits[0].sha : P.branch;
  const media = await getJSON(`https://raw.githubusercontent.com/${P.repo}/${head}/site/data/media.json`).catch(() =>
    head === P.branch ? null : getJSON(`https://raw.githubusercontent.com/${P.repo}/${P.branch}/site/data/media.json`, { cache: "no-store" }).catch(() => null));
  // no commit list (GitHub's limit for one address is 60 requests an hour): fall back to the build's record of the last batch
  S.commits = commits || (P.last_batch ? [{ sha: "build", commit: { committer: { date: P.last_batch.at }, message: P.last_batch.msg } }] : null);
  S.media = media && typeof media === "object" ? media : null;
  S.refCount = commits ? await refCountFor(P, paceRef(commits, Date.now())) : null;
  S.live = { media: !!media, commits: !!commits };
}

/* our own Worker: the bucket, file by file (every minute) */
async function loadR2() { S.r2 = await getJSON("/progress/r2.json", { cache: "no-store" }).catch(() => S.r2); }

function draw(root) { const now = Date.now(); render(root, S.P, compute(S.P, S.media, S.commits, now, S.refCount, S.r2), now, S.live); }

if (typeof document !== "undefined") {
  const root = document.getElementById("progress");
  const fail = e => { console.error(e); if (!root.querySelector(".pg-head")) { root.replaceChildren(bi("تعذّر تحميل البيانات. حدّث الصفحة بعد قليل.", "Couldn't load the numbers. Try reloading in a minute.", "pg-err")); fixLang(root); } };
  let lastGh = 0;
  const tick = async (force = false) => {
    try {
      if (!S.P) S.P = await getJSON("/data/progress.json", { cache: "no-store" });
      const jobs = [loadR2()];
      if (force || Date.now() - lastGh > 5 * 60e3) { lastGh = Date.now(); jobs.push(loadGitHub()); }   // GitHub allows 60 requests an hour
      await Promise.all(jobs);
      draw(root);
    } catch (e) { fail(e); }
  };
  tick(true); setInterval(tick, 60e3);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") tick(); });
}
