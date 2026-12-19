/* Prayer (adhan) times, worked out on the visitor's device: no request leaves the site.
   The lessons are set «بعد العصر / بعد المغرب / بعد العشاء», so the schedule shows roughly when that is at each mosque.
   Method: Umm al-Qura, the calendar used in Saudi Arabia (Fajr at 18.5°, Asr by the standard shadow, Isha 90 minutes after
   Maghrib, 120 in Ramadan). The sun's position follows the PrayTimes.org formulas (LGPL, simplified). Times are in Riyadh
   time (UTC+3, no daylight saving) and can differ from a mosque's own clock by a minute or two. */

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const fix = (a, b) => { a -= b * Math.floor(a / b); return a < 0 ? a + b : a; };
const fixHour = h => fix(h, 24);

function sun(jd) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15;
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - fixHour(RA) };
}
const julian = (y, m, d) => {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
};

/* iso = "YYYY-MM-DD" (a Riyadh date). Returns minutes after midnight, Riyadh time: { fajr, dhuhr, asr, maghrib, isha }. */
export function prayerTimes(iso, lat, lng, ramadan = false) {
  const [y, m, d] = iso.split("-").map(Number);
  const jd = julian(y, m, d) - lng / (15 * 24);
  const noon = t => fixHour(12 - sun(jd + t / 24).eqt);
  const angleTime = (angle, t, before) => {
    const { decl } = sun(jd + t / 24), n = noon(t);
    const c = (-Math.sin(rad(angle)) - Math.sin(rad(decl)) * Math.sin(rad(lat))) / (Math.cos(rad(decl)) * Math.cos(rad(lat)));
    const T = deg(Math.acos(Math.max(-1, Math.min(1, c)))) / 15;
    return n + (before ? -T : T);
  };
  const asrAngle = t => { const { decl } = sun(jd + t / 24); return -deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - decl)))))); };
  /* two passes: the second evaluates the sun at the first pass's times */
  let t = { fajr: 5, dhuhr: 12, asr: 13, maghrib: 18 };
  for (let i = 0; i < 2; i++) {
    t = { fajr: angleTime(18.5, t.fajr, true), dhuhr: noon(t.dhuhr), asr: angleTime(asrAngle(t.asr), t.asr), maghrib: angleTime(0.833, t.maghrib) };
  }
  const shift = 3 - lng / 15;   // Riyadh time
  const min = h => Math.round((h + shift) * 60);
  const out = { fajr: min(t.fajr), dhuhr: min(t.dhuhr) + 1, asr: min(t.asr), maghrib: min(t.maghrib) + 1 };
  out.isha = out.maghrib + (ramadan ? 120 : 90);
  return out;
}

/* "3:24 م" style clock text, Arabic digits */
const ar = n => String(n).replace(/\d/g, x => "٠١٢٣٤٥٦٧٨٩"[x]);
export function clock(minutes) {
  const m = fix(Math.round(minutes), 1440), h = Math.floor(m / 60), mm = m % 60;
  return `${ar(h % 12 || 12)}:${ar(String(mm).padStart(2, "0"))} ${h < 12 ? "ص" : "م"}`;
}
