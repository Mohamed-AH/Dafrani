/* The schedule's live parts, in the browser only: today's day picked out, adhan times beside «بعد العصر» etc., the panel
   «اليوم» and, while lessons run (status "active"), the next lesson with how long until it. All in Riyadh time.
   The pages themselves are pre-rendered by views.js without any of this, so nothing on them goes stale between deploys. */
import { SCHEDULE, SLOTS, townIn, esc, ic, brand, fmtNum, fmtDate } from "./core.js";
import { sg } from "./views.js";
import { prayerTimes, clock } from "./prayer.js";

const ORDER = Object.keys(SLOTS);
const hijriMonth = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { month: "numeric", timeZone: "UTC" });
/* now in Riyadh (UTC+3 all year): its date, weekday and minutes after midnight */
export function riyadhNow(t = Date.now()) {
  const r = new Date(t + 3 * 3600e3);
  return { iso: r.toISOString().slice(0, 10), dow: r.getUTCDay(), min: r.getUTCHours() * 60 + r.getUTCMinutes() };
}
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const cache = new Map();
export function timesAt(placeKey, iso) {
  const p = SCHEDULE.places[placeKey];
  if (!p || p.lat == null || p.lng == null) return null;
  const k = placeKey + iso;
  if (!cache.has(k)) cache.set(k, prayerTimes(iso, p.lat, p.lng, hijriMonth.format(new Date(iso + "T12:00:00Z")) === "9"));
  return cache.get(k);
}
/* a sitting starts at its prayer's adhan and is taken to run until the next prayer's adhan (Isha's: two hours) */
function span(s, iso) {
  const t = timesAt(s.place, iso); if (!t) return null;
  const i = ORDER.indexOf(s.after), next = ORDER[i + 1];
  return { start: t[s.after], end: next && next !== "fajr" ? t[next] : t[s.after] + 120 };
}
/* the sittings from now on, over the coming week: [{ day, s, offset, start, end, now }] */
export function upcoming(now = riyadhNow()) {
  const out = [];
  for (let off = 0; off < 8; off++) {
    const iso = addDays(now.iso, off), day = SCHEDULE.week.find(d => d.js === (now.dow + off) % 7);
    for (const s of day ? day.sessions : []) {
      const sp = span(s, iso); if (!sp) continue;
      const start = off * 1440 + sp.start, end = off * 1440 + sp.end;
      if (end > now.min) out.push({ day, s, off, start, end, now: start <= now.min });
    }
  }
  return out;
}
const placeTxt = k => { const p = SCHEDULE.places[k]; return p ? `${esc(p.name)}${p.town ? "، " + esc(p.town) : ""}` : ""; };
/* «بعد ساعتين», «بعد ٣ ساعات», «بعد ١١ ساعة»: after «بعد» the dual is genitive */
const AFTER = { minute: ["دقيقة", "دقيقتين", "دقائق", "دقيقة"], hour: ["ساعة", "ساعتين", "ساعات", "ساعة"] };
const after = (n, k) => { const [one, two, few, many] = AFTER[k], r = n % 100;
  return "بعد " + (n === 1 ? one : n === 2 ? two : `${fmtNum(n)} ${r >= 3 && r <= 10 ? few : many}`); };
function inTime(mins) {
  if (mins < 60) return after(Math.max(1, mins), "minute");
  const h = Math.round(mins / 60);
  return h < 24 ? after(h, "hour") : "";
}
function whenTxt(u, now) {
  if (u.now) return "يُعقد الآن";
  const rel = inTime(u.start - now.min);
  return "الدرس القادم، " + (rel || (u.off === 1 ? "غدًا" : `يوم ${u.day.t}`));
}

/* the home page line (data-sk-line) and the schedule page (#sk-now, the week): called on every page view */
export function paintSchedule(root) {
  if (!SCHEDULE.week.length) return;
  const now = riyadhNow(), today = SCHEDULE.week.find(d => d.js === now.dow), active = SCHEDULE.status === "active";
  const up = active ? upcoming(now) : [], next = up[0];
  const towns = ss => { const by = new Map(); ss.forEach(s => { const t = SCHEDULE.places[s.place].town || SCHEDULE.places[s.place].name; by.set(t, [...(by.get(t) || []), SLOTS[s.after].p]); });
    return [...by].map(([t, ps]) => `بعد ${ps.join(" و")} في ${townIn(t)}`).join("، و"); };

  const line = root.querySelector("[data-sk-line]");
  if (line && today) {
    line.textContent = today.sessions.length
      ? (active ? `اليوم ${today.t}: ${towns(today.sessions)}.` : `في مثل اليوم (${today.t}) تكون الدروس ${towns(today.sessions)}.`)
      : `لا دروس يوم ${today.t}.` + (next ? ` الدرس القادم ${next.off === 1 ? "غدًا" : "يوم " + next.day.t} ${SLOTS[next.s.after].t}.` : "");
  }

  const panel = root.querySelector("#sk-now");
  if (!panel || !today) return;
  /* adhan times beside each sitting, for this week's own dates */
  root.querySelectorAll(".sk-day").forEach(sec => {
    const d = SCHEDULE.week.find(x => x.k === sec.dataset.day); if (!d) return;
    const iso = addDays(now.iso, (d.js - now.dow + 7) % 7);
    sec.querySelectorAll(".sk-adh").forEach(el => {
      const t = timesAt(el.dataset.place, iso); if (!t) return;
      el.textContent = "الأذان " + clock(t[el.dataset.p]);
      el.title = `وقت أذان ${SLOTS[el.dataset.p].p} يوم ${d.t} القادم، تقريبًا`;
    });
  });
  /* today and the next sitting picked out */
  root.querySelectorAll("[data-day]").forEach(el => {
    const on = el.dataset.day === today.k;
    el.classList.toggle("is-today", on);
    if (el.matches(".sk-days a")) { if (on) el.setAttribute("aria-current", "date"); else el.removeAttribute("aria-current"); }
  });
  root.querySelectorAll(".sk-day .sk-tag").forEach(t => t.hidden = t.closest(".sk-day").dataset.day !== today.k);
  root.querySelectorAll(".sk-slot.is-next").forEach(x => x.classList.remove("is-next"));
  if (next) { const slot = root.querySelector(`#d-${next.day.k} .sk-slot[data-slot="${next.s.after}"]`); if (slot) { slot.classList.add("is-next"); slot.dataset.when = whenTxt(next, now); } }

  const t0 = today.sessions.map(s => ({ s, t: timesAt(s.place, now.iso), u: up.find(u => u.off === 0 && u.s === s) }));
  const row = ({ s, t, u }) => {
    const done = active && !u, tag = !active ? "" : u && u.now ? '<span class="sk-st now">الآن</span>' : done ? '<span class="sk-st done">انتهى</span>' : `<span class="sk-st">${esc(inTime(u.start - now.min) || "اليوم")}</span>`;
    return `<li class="${done ? "done" : ""}${u && u.now ? " now" : ""}"><span class="sk-nt">${sg(s.after, 24)}<b>${SLOTS[s.after].t}</b>${t ? `<span>الأذان ${clock(t[s.after])}</span>` : ""}</span>
      <span class="sk-nb">${s.books.map(b => esc(b.title)).join("، ")}</span><span class="sk-np">${ic("map-pin", 14)} ${placeTxt(s.place)}</span>${tag}</li>`;
  };
  const nextTxt = active
    ? (next && !(next.off === 0 && today.sessions.includes(next.s))
      ? `<p class="sk-next">${ic("clock", 17)} الدرس القادم: <a href="#d-${next.day.k}" data-day="${next.day.k}"><b>${next.off === 1 ? "غدًا، " : next.off ? next.day.t + "، " : ""}${SLOTS[next.s.after].t}</b></a> في ${placeTxt(next.s.place)}${inTime(next.start - now.min) ? "، " + inTime(next.start - now.min) : ""}.</p>` : "")
    : `<p class="sk-next muted">${ic("circle-alert", 17)} الدروس معلّقة الآن، وهذا ما يكون في مثل هذا اليوم من الجدول المعتاد.</p>`;
  panel.innerHTML = `<div class="sk-now-h"><span class="k">اليوم</span><strong>${today.t}</strong><span class="hj">${fmtDate(now.iso)}</span>${active && SCHEDULE.live ? `<a class="sk-live" href="${esc(SCHEDULE.live)}" target="_blank" rel="noopener">${brand("telegram", 16)} البث على تيليجرام</a>` : ""}</div>
    ${today.sessions.length ? `<ol class="sk-now-l${active ? "" : " usual"}">${t0.map(row).join("")}</ol>` : `<p class="sk-free">لا دروس يوم ${today.t}.</p>`}${nextTxt}`;
  panel.hidden = false;
}

/* /schedule/ only: the subject filter and the day links (smooth scroll, the address keeps the day) */
export function wireSchedule(root) {
  const week = root.querySelector(".sk-week"); if (!week || week.dataset.wired) return;
  week.dataset.wired = "1";
  root.querySelector(".sk-filter")?.addEventListener("click", e => {
    const b = e.target.closest("button[data-f]"); if (!b) return;
    const f = b.dataset.f;
    root.querySelectorAll(".sk-filter button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    root.querySelectorAll(".sk-books li[data-s], .sk-index li[data-s]").forEach(li => li.classList.toggle("dim", !!f && li.dataset.s !== f));
    root.querySelectorAll(".sk-slot:not(.sk-none)").forEach(sl => sl.classList.toggle("dim", !!f && !sl.querySelector(`li[data-s="${f}"]`)));
    root.querySelectorAll(".sk-ig").forEach(g => g.hidden = !!f && g.dataset.s !== f);
    const live = document.getElementById("sr-live"); if (live) live.textContent = f ? `تظهر الآن كتب ${b.textContent} وحدها` : "تظهر كل الكتب";
  });
}
