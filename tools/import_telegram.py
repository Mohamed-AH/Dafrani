#!/usr/bin/env python3
"""Build site/data/library.json from the three Telegram channel exports in data/telegram/*.jsonl.

    python tools/import_telegram.py            # writes site/data/library.json and prints a summary
    python tools/import_telegram.py --report   # also lists every series with its lesson count

Channels and how their posts are laid out:

  doros_dafrani  (completed lesson series)  a text post announces a series («دروس كتاب "…"», «التعليق على كتاب […]»,
                 «#سلسلة_دروس_السرد … الكتاب الأول …»), short text posts under it name a part («[كتاب الطهارة]»,
                 «سورة البقرة», «باب الغسل ..»), and the audio posts that follow are its lessons, in order.
  khutb_dafrani  (Friday sermons)  each audio either carries its title and Hijri date in its caption, or the text post
                 just before it gives them («خطبــة || •• «…» ⬇»).
  sard_dafrani   (sard sittings: students read books to the Sheikh)  one or more audio posts, then a text post that
                 lists the books read in that sitting and often its Hijri date.

Corrections that the rules can't infer go in data/telegram_overrides.json (see the keys used below). Nothing is
invented: every title, description and date comes from the posts themselves.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "telegram"
OUT = ROOT / "site" / "data" / "library.json"
OVR = ROOT / "data" / "telegram_overrides.json"

SARD_CHANNEL_ID = 1790988066   # the sard channel has no public username: its posts are linked as t.me/c/<id>/<post>

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
INVISIBLE = re.compile(r"[\u200b-\u200f\u2066-\u2069\u202a-\u202e\ufeff]")
TATWEEL = "\u0640"
MONTHS = [("محرم", 1), ("صفر", 2), ("ربيع الأول", 3), ("ربيع الاول", 3), ("ربيع أول", 3), ("ربيع اول", 3),
          ("ربيع الثاني", 4), ("ربيع الآخر", 4), ("ربيع ثاني", 4), ("جمادى الأولى", 5), ("جمادى الاولى", 5), ("جمادى الأول", 5),
          ("جمادى الآخرة", 6), ("جمادى الثانية", 6), ("جمادى الاخرة", 6), ("رجب", 7), ("شعبان", 8), ("رمضان", 9), ("شوال", 10),
          ("ذي القعدة", 11), ("ذو القعدة", 11), ("القعدة", 11), ("ذي الحجة", 12), ("ذو الحجة", 12), ("الحجة", 12)]


def clean(s):
    return INVISIBLE.sub("", unicodedata.normalize("NFC", s or ""))


def text_of(m):
    t = m.get("text", "")
    s = t if isinstance(t, str) else "".join(x if isinstance(x, str) else x.get("text", "") for x in t)
    return clean(s).replace(TATWEEL, "")


def lines_of(s):
    return [ln.strip() for ln in s.split("\n") if ln.strip()]


def is_audio(m):
    return m.get("type") == "message" and (m.get("media_type") in ("audio_file", "voice_message")
                                             or (m.get("file") and (m.get("mime_type") or "").startswith("audio/")))


def tidy(s):
    s = clean(s).replace(TATWEEL, "")
    s = re.sub(r"\s+", " ", s).strip()
    return s.strip(" .،,:-–—|•▪️▫️◽️🔘⬇⏬✨🍃↓")


def norm(s):
    s = tidy(s).translate(AR_DIGITS)
    s = re.sub(r"[ًٌٍَُِّْ]", "", s)
    s = re.sub(r"[أإآ]", "ا", s).replace("ة", "ه").replace("ى", "ي")
    s = re.sub(r"\bال", "", s)
    return re.sub(r"[^\w]+", "", s)


def hijri(s):
    """'٢٣/ ١/ ١٤٣٩' or '١٠/ شوال/ ١٤٤٤' -> '1439-1-23' (the site's Hijri form), or ''."""
    s = s.translate(AR_DIGITS)
    m = re.search(r"(\d{1,2})\s*[/\-]\s*(\d{1,2})\s*[/\-]\s*(1[34]\d\d)", s)
    if m:
        d, mo, y = int(m[1]), int(m[2]), int(m[3])
        return f"{y}-{mo}-{d}" if 1 <= d <= 30 and 1 <= mo <= 12 else ""
    for name, mo in MONTHS:
        m = re.search(r"(\d{1,2})\s*[/\-]?\s*" + name + r"\s*[/\-]?\s*(1[34]\d\d)", s)
        if m and 1 <= int(m[1]) <= 30:
            return f"{int(m[2])}-{mo}-{int(m[1])}"
    return ""


def load(ch):
    rows = [json.loads(x) for x in (SRC / f"{ch}.jsonl").open(encoding="utf-8")]
    return rows[0], [m for m in rows[1:] if m.get("type") == "message"]


def post_url(ch, mid):
    return f"https://t.me/c/{SARD_CHANNEL_ID}/{mid}" if ch == "sard_dafrani" else f"https://t.me/{ch}/{mid}"


def lesson(ch, m, title, series, **kw):
    l = {"id": f"{ch.split('_')[0]}-{m['id']}", "title": title, "series": series, "kind": "audio", "src": "",
         "tg": post_url(ch, m["id"]), "date": (m.get("date") or "")[:10], "duration": int(m.get("duration_seconds") or 0)}
    l.update({k: v for k, v in kw.items() if v not in (None, "")})
    return l


# ───────── file names ─────────
def file_label(m):
    """'05باب_جواز_الصوم.mp3' -> (5, 'باب جواز الصوم')."""
    name = clean(m.get("file_name") or m.get("title") or "")
    name = re.sub(r"\.(mp3|m4a|amr|wav|ogg|opus|aac)$", "", name, flags=re.I).replace("_", " ")
    name = name.translate(AR_DIGITS)
    num = None
    mm = re.match(r"^\s*0*(\d{1,4})(?!\d)\s*[-.]?\s*", name)
    if mm and not re.match(r"^\s*\d+\s*(و|إلى|-)\s*\d", name):
        num, name = int(mm[1]), name[mm.end():]
    name = tidy(name)
    if re.match(r"^ح\s*\d", name):
        name = "الحديث " + name[1:].strip()
    return num, name


GENERIC = re.compile(r"^(تسجيل جديد.*|باب|درس|الدرس|خطبة|خطبة جمعة|خطبة الجمعة|\d*|new recording.*|audio.*)$", re.I)


def is_generic(name, series_title):
    if GENERIC.match(name.strip()):
        return True
    a, b = norm(name), norm(series_title)
    if not a:
        return True
    a2 = re.sub(r"\d+$", "", a)
    return len(a2) >= 4 and (a2 in b or b in a2)


def caption_title(cap):
    """First useful line of a caption, without a leading lesson number ('10/ باب الربع' -> 'باب الربع')."""
    for ln in lines_of(cap):
        ln = tidy(ln)
        if not ln or ln.startswith("http") or ln in ("..", "."):
            continue
        ln = re.sub(r"^[\d٠-٩]{1,4}\s*[/\-ـ]\s*", "", ln).strip()
        return ln
    return ""


def clip(s, n=110):
    s = tidy(s)
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0] + "…"


# ───────── doros_dafrani ─────────
HEADER_WORDS = re.compile(r"(^|[\s\"«(\[])(دروس|شرح|التعليق|تعليق|لفضيلة|تابع)(?=[\s:\"«\[]|$)|#سلسلة|ضمن سلسلة|↓↓")
TITLE_RX = [re.compile(r"\[\s*([^\[\]]{3,}?)\s*\]"), re.compile(r"[\"“«]\s*([^\"“”«»]{3,}?)\s*[\"”»]")]
PAREN_RX = re.compile(r"\(\s*([^()]{6,}?)\s*\)")
NOT_TITLE = re.compile(r"^(في (ضمد|صبيا|مسجد)|الشرح (القديم|الجديد|كان|بداية)|الدرس لا|من دروس|\s*الدروس المنتهية)")
SEPARATOR = re.compile(r"^[\s\-ـ.…_=~•]+$")


def header_title(text, parens=False):
    best = None
    for rx in TITLE_RX + ([PAREN_RX] if parens else []):
        for m in rx.finditer(text):
            t = tidy(m[1])
            if len(t) >= 3 and not NOT_TITLE.match(t) and not t.startswith("http"):
                if best is None or m.start() < best[0]:
                    best = (m.start(), t)
                break
    if best:
        return best[1]
    for ln in lines_of(text):
        t = tidy(re.sub(r"^(دروس|شرح)\s+", "", tidy(ln)))
        if len(t) >= 3 and not t.startswith("#") and not t.startswith("http"):
            return t
    return ""


def header_description(text, title):
    out = []
    for ln in lines_of(text):
        t = tidy(ln.replace("#سلسلة_دروس_السرد", "سلسلة دروس السرد").replace("#سلسلة_سرد_كتب_السنة", "سلسلة سرد كتب السنة")
                 .replace("_", " "))
        if not t or "http" in t or norm(title) and norm(title) in norm(t) and len(norm(t)) <= len(norm(title)) + 25:
            continue
        if re.search(r"لفضيلة الشيخ|ظفراني\s*-?\s*حفظه", t) or t in ("↓↓", "↓"):
            continue
        if re.match(r"^(الكتاب\s+\S+(\s+\S+)?(\s+والأخير)?)$", t):
            continue
        t = tidy(re.sub(r"^(التعليق على (كتابي|كتاب|رسالة)( بعنوان)?|على كتاب|شرح كتاب|تعليقات بديعة.*|حفظه الله.*)\s*:?", "", t))
        if not t:
            continue
        out.append(t)
    return clip("، ".join(out), 260) if out else ""


def is_series_header(text):
    ls = [tidy(x) for x in lines_of(text)]
    ls = [x for x in ls if x]
    if not ls:
        return False
    if "#سلسلة" in text or "لفضيلة الشيخ" in text:
        return True
    if not HEADER_WORDS.search(text):
        return False
    return bool(header_title(text)) and (len(ls) >= 2 or "↓↓" in text)


def section_title(text):
    ls = [tidy(re.sub(r"[\[\]«»]", " ", x)) for x in lines_of(text)]
    ls = [x for x in ls if x and not x.startswith("http") and x not in ("وفيه",)]
    return clip(ls[0], 90) if ls else ""


SEC_RULES = [
    ("tafsir", r"تفسير|فضائل القران|اضواء البيان"),
    ("tarikh", r"البدايه والنهايه|المغازي|السيره"),
    ("ulum", r"نخبه|نزهه النظر|تدريب الراوي|دليل ارباب|الاصطلاح|المصطلح|اجروميه|اجرميه|العوامل|القلاءد|البيقوني|"
             r"الرحله في طلب|شرف اصحاب|حليه طالب|كتاب العلم|اخلاق العلماء|التخريج|الاخطاء الحديثيه|المنار المنيف|"
             r"وصايا العلماء|ادب|مفتاح الجنه|رفع الملام|شعار اصحاب|الخضاب"),
    ("fiqh", r"زاد المستقنع|الممتع|الفراءض|عده الباحث|التوارث|اعلام الموقعين|الاصول من علم الاصول|احكام الجناءز|"
             r"صلاه الليل|الوصايه|المناسك"),
    ("aqeedah", r"توحيد|العقيده|اعتقاد|الايمان ومعالمه|الشريعه|السنه للامام|كتاب السنه|سنه لابي|الجهميه|الزنادقه|البدع|"
                r"الحمويه|الواسطيه|الطحاويه|معارج القبول|الصفات|القواعد المثلي|نواقض|مساءل الجاهليه|الاجوبه|اثبات الحد|"
                r"الحرف|المبتدعه|الاهواء|الصارم|صيانه الانسان|السجزي|الاعتقاد|خلق افعال|ابطال الحيل|التحفه العراقيه|الرد علي|"
                r"الحوادث|الشهادات المعصوميه|المشاهدات|الابانه|بعثت بالسيف|ذءبان|الحكم الجديره|عين الاصابه|الاعتصام"),
]


def section_of(title):
    h2 = re.sub(r"[ًٌٍَُِّْ]", "", tidy(title))
    h2 = re.sub(r"[أإآ]", "ا", h2).replace("ة", "ه").replace("ى", "ي").replace("ئ", "ء")
    for sec, rx in SEC_RULES:
        if re.search(rx, h2):
            return sec
    return "hadith"


def parse_doros(ovr):
    ch = "doros_dafrani"
    _, msgs = load(ch)
    skip = set(ovr.get("skip_posts", []))
    as_section = set(ovr.get("section_posts", []))
    as_header = set(ovr.get("header_posts", []))
    ignore_sec = set(ovr.get("ignore_section_titles", []))
    series, lessons = [], []
    cur, sec_name, by_title, seen_headers = None, "", {}, set()
    singles = {"id": "mufradat", "title": "دروس مفردة", "_n": 0, "_post": 0, "sec": "mufradat",
               "description": "دروس ومجالس مفردة نُشرت في قناة الدروس، كل واحد منها قائم بنفسه."}
    dup = {"id": "", "_n": 0}   # a series posted a second time: its audio repeats the first posting
    series.append(singles)
    for m in msgs:
        mid = m["id"]
        if mid in skip:
            continue
        text = text_of(m)
        if not is_audio(m):
            if m.get("file") or not text.strip() or SEPARATOR.match(text):
                continue
            toc = sum(bool(re.match(r"^\W*(\[?[\d٠-٩]+\]?\s*)?(كتاب|أبواب|باب|مقدمة)", tidy(x))) for x in lines_of(text)) >= 4
            named = any(rx.search(text[:250]) for rx in TITLE_RX)
            header = mid not in as_section and (mid in as_header or is_series_header(text) and (named or not toc))
            if not header and sum(bool(re.match(r"^\W*(\[?[\d٠-٩]+\]?\s*)?(كتاب|أبواب|باب|مقدمة)", tidy(x))) for x in lines_of(text)) >= 4:
                continue                             # a table of contents for the series above it
            if header:
                title = header_title(text)
                key = norm(title)
                if norm(text) in seen_headers:      # the same announcement again: its lessons are re-posts
                    cur, sec_name = dup, ""
                    continue
                seen_headers.add(norm(text))
                if "تابع" in text[:40] and key in by_title:     # «تابع دروس "تفسير ابن كثير"»: continue that series
                    cur = by_title[key]
                else:
                    ramadan = "#سلسلة_دروس_السرد" in text and "رمضان" in text or "سلسلة_سرد_كتب" in text or "مجالس السرد" in text
                    cur = {"id": f"d{mid}", "title": title, "description": header_description(text, title), "_n": 0, "_post": mid,
                           **({"sec": "sard"} if ramadan else {})}
                    series.append(cur)
                    by_title.setdefault(key, cur)
                sec_name = ""
                continue
            if cur is not None:
                t = section_title(text)
                if t and t not in ignore_sec and len(lines_of(text)) <= 8 and len(text) < 400:
                    sec_name = t
            continue
        cap = text_of(m)
        if "لفضيلة الشيخ" in cap and "المجالس الظفرانية" not in cap or re.match(r"^\W*التعليق على كتاب", cap):
            t = header_title(cap, parens=True)
            if t:                                    # a lesson announced on its own: a single
                singles["_n"] += 1
                lessons.append(lesson(ch, m, clip(t, 110), "mufradat", note=header_description(cap, t), pd=True))
                cur, sec_name = singles, ""
                continue
        if cur is None or cur is dup:
            continue
        cur["_n"] += 1
        num, fname = file_label(m)
        cap = text_of(m)
        ctitle = caption_title(cap)
        if ctitle and len(ctitle) <= 90 and not re.match(r"^(من )?قول", ctitle) and not is_generic(ctitle, cur["title"]):
            title = ctitle
        elif fname and not is_generic(fname, cur["title"]):
            title = fname
        elif ctitle:
            title = clip(ctitle, 90)
        else:
            title = f"الدرس {cur['_n']}"
        note = clip(cap, 600) if cap.strip() and tidy(cap) != title else ""
        lessons.append(lesson(ch, m, title, cur["id"], n=None if cur is singles else cur["_n"], section=sec_name, note=note, pd=True))
    return series, lessons


# ───────── khutb_dafrani ─────────
def quoted(s):
    for rx in (re.compile(r"بعنوان\s*:?\s*[\"«“]\s*([^\"»”]{3,})[\"»”]"), re.compile(r"عنوان الخطبة\s*:?\s*[\"«“]\s*([^\"»”]{3,})[\"»”]"),
               re.compile(r"«\s*([^«»]{3,}?)\s*»"), re.compile(r"\"\s*([^\"]{3,}?)\s*\""), re.compile(r"“\s*([^“”]{3,}?)\s*”")):
        m = rx.search(s)
        if m and not re.match(r"^#?(خطبة|الجمعة)", tidy(m[1])):
            return tidy(m[1])
    m = re.search(r"بعنوان\s*:?\s*(.+)", s)
    return tidy(m[1].split("\n")[0]) if m else ""


def parse_khutab(ovr):
    ch = "khutb_dafrani"
    _, msgs = load(ch)
    skip = set(ovr.get("skip_posts", []))
    out, pending = [], ""
    for i, m in enumerate(msgs):
        if m["id"] in skip:
            continue
        text = text_of(m)
        if not is_audio(m):
            if text.strip():
                pending = text
            continue
        cap = text
        if tidy(cap) == "بامتداد آخر" and out and out[-1]["_doc"]:
            out.pop()            # the same sermon posted again in a better format: keep this one
        src = cap if quoted(cap) or hijri(cap) else pending
        title = quoted(cap) or quoted(pending)
        if not title:
            ct = caption_title(cap)
            title = ct if ct and tidy(cap) != "بامتداد آخر" and len(ct) <= 90 else ""
        if not title:
            _, fname = file_label(m)
            title = tidy(re.sub(r"^(خطبة|خطبه)\s*(الجمعة|جمعة|بعنوان)?\s*", "", fname)).strip("()") or "خطبة جمعة"
            if re.match(r"^[\d\-/ ]*(هـ)?$", title.translate(AR_DIGITS)):
                title = "خطبة جمعة"
        hd = hijri(cap) or hijri(pending) or hijri(m.get("file_name") or "")
        kind = "عيد" if "عيد" in (cap + pending) else ""
        l = lesson(ch, m, title, "khutab", hd=hd, note=clip(cap if quoted(cap) else pending, 400) if (cap or pending).strip() else "")
        l["_doc"] = not m.get("media_type")
        out.append(l)
        pending = ""
    for l in out:
        l.pop("_doc", None)
    return out


# ───────── sard_dafrani ─────────
DAY_RX = re.compile(r"(السبت|الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة)")


def sard_books(desc):
    books = re.findall(r"\[\s*([^\[\]]{3,}?)\s*\]", desc)
    if not books:   # «درس السبت ٢٩/ ١/ ١٤٤٤ / اضواء البيان / نيل الاوطار …» or «وفيه/ الصارم المسلول / …»
        books = [x for x in (tidy(y) for y in lines_of(desc))
                 if x and not hijri(x) and not re.match(r"^(درس|الكتب المسرودة|\.+|-|وفيه|التسجيل)", x) and len(x) < 80]
    return [tidy(b) for b in books if tidy(b)]


def parse_sard(ovr):
    ch = "sard_dafrani"
    _, msgs = load(ch)
    skip = set(ovr.get("skip_posts", []))
    out, waiting = [], []

    def emit(m, desc, k=0, of=1):
        cap = text_of(m)
        own_books = sard_books(cap) if re.match(r"^\s*\W*(وفيه|[^\n]*\n+\s*وفيه)", cap) or "[" in cap else []
        books = own_books or sard_books(desc)
        fname = clean(m.get("file_name") or "")
        hd = hijri(cap) or hijri(desc) or hijri(fname)
        day = DAY_RX.search(cap) or DAY_RX.search(desc) or DAY_RX.search(fname)
        lead = f"مجلس {day[1].replace('الاحد', 'الأحد').replace('الاربعاء', 'الأربعاء').replace('الإثنين', 'الاثنين')}" if day else "مجلس السرد"
        title = lead + (": " + "، ".join(books[:2]) + ("، وغيرها" if len(books) > 2 else "") if books else "")
        own = caption_title(cap)
        if own and not own_books and not hijri(own) and own != "بامتداد آخر":
            title = clip(own, 90)
        elif of > 1:
            title += f" ({k + 1})"
        note = "\n".join(books) if books else ""
        out.append(lesson(ch, m, clip(title, 110), "sard-majalis", hd=hd, note=note))

    def flush(desc):
        for k, m in enumerate(waiting):
            emit(m, desc, k, len(waiting))
        waiting.clear()

    for m in msgs:
        if m["id"] in skip:
            continue
        text = text_of(m)
        if is_audio(m):
            fname = clean(m.get("file_name") or "")
            if re.match(r"^\s*\W*(وفيه|[^\n]*\n+\s*وفيه)", text):     # describes itself
                flush("")
                emit(m, "")
                continue
            if waiting and hijri(clean(waiting[-1].get("file_name") or "")) and hijri(fname):
                flush("")      # each dated recording is its own sitting
            waiting.append(m)
        elif text.strip() and waiting and not re.match(r"^\s*(تم نشر|رابط البث|\.+\s*$)", text) and "تم نشر" not in text[:60]:
            flush(text)
    flush("")
    return out


def main():
    ovr = json.loads(OVR.read_text(encoding="utf-8")) if OVR.exists() else {}
    o_doros, o_kh, o_sard = ovr.get("doros_dafrani", {}), ovr.get("khutb_dafrani", {}), ovr.get("sard_dafrani", {})
    series, lessons = parse_doros(o_doros)
    fix = o_doros.get("series", {})
    keep = []
    for s in series:
        f = fix.get(s["id"], {})
        if f.get("drop"):
            continue
        s.update({k: v for k, v in f.items() if k in ("title", "description", "sec")})
        s.setdefault("sec", section_of(s["title"]))
        if s["_n"]:
            keep.append(s)
    dropped = {s["id"] for s in series} - {s["id"] for s in keep}
    lessons = [l for l in lessons if l["series"] not in dropped]
    # the same book taught more than once: tell the series apart by their description
    seen = {}
    for s in keep:
        seen.setdefault(norm(s["title"]), []).append(s)
    for group in seen.values():
        if len(group) > 1:
            for k, s in enumerate(group):
                s["variant"] = k + 1
    kh = parse_khutab(o_kh)
    sard = parse_sard(o_sard)
    out_series = [{"id": s["id"], "title": s["title"], "sec": s["sec"], **({"description": s["description"]} if s.get("description") else {}),
                   **({"variant": s["variant"]} if s.get("variant") else {}), **({"ordered": True} if s["id"] != "mufradat" else {})} for s in keep]
    out_series += [{"id": "khutab", "title": "خطب الجمعة والمناسبات", "sec": "khutab",
                    "description": "خطب الجمعة والعيدين والكسوف كما نُشرت في قناة خطب الشيخ."},
                   {"id": "sard-majalis", "title": "مجالس السرد", "sec": "sard",
                    "description": "تسجيلات مجالس السرد: كتب تُقرأ على الشيخ ويعلّق عليها، وتحت كل مجلس أسماء الكتب المقروءة فيه."}]
    all_lessons = lessons + kh + sard
    lfix = ovr.get("lessons", {})
    for l in all_lessons:
        l.update({k: v for k, v in lfix.get(l["id"], {}).items() if k in ("title", "section", "hd", "note")})
    lib = {"series": out_series, "lessons": all_lessons, "books": []}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(lib, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    from collections import Counter
    c = Counter(s["sec"] for s in out_series)
    print(f"{len(out_series)} series, {len(lib['lessons'])} lessons ({len(lessons)} lessons, {len(kh)} khutab, {len(sard)} sard) -> {OUT.relative_to(ROOT)}")
    print("series per section:", dict(c))
    if "--report" in sys.argv:
        n = Counter(l["series"] for l in lib["lessons"])
        for s in out_series:
            print(f"{s['id']:>8} {s['sec']:<8} {n[s['id']]:>4}  {s['title'][:70]}  ‖ {s.get('description', '')[:80]}")


if __name__ == "__main__":
    main()
