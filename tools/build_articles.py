#!/usr/bin/env python3
"""data/articles/<id>.txt -> site/data/articles.json (the Sheikh's articles, copied word for word from dafrani.net).

Each .txt file: a header of `key: value` lines (title, source, optional hd = Hijri date YYYY-MM-DD), a line `---`,
then the text, one paragraph per line. Markers kept as plain text for views.js to draw:
  "## "  a sub-heading      "**…**"  a bold line      "| "  a line of verse (consecutive lines make one poem)
The Word originals wrote ﷺ with the AGA Arabesque font, whose glyphs come through as a lone Latin "r" or "e";
they are turned back into ﷺ here.  Run:  python3 tools/build_articles.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "data" / "articles", ROOT / "site" / "data" / "articles.json"
GLYPH = re.compile(r"(?<![A-Za-z])[re](?![A-Za-z])")

def read(path):
    head, _, body = path.read_text(encoding="utf-8").partition("\n---\n")
    meta = dict(l.split(": ", 1) for l in head.splitlines() if ": " in l)
    lines = [GLYPH.sub("ﷺ", l.strip()) for l in body.splitlines() if l.strip()]
    if not meta.get("title") or not lines:
        sys.exit(f"{path.name}: needs a title and a text")
    hd = meta.get("hd", "")
    if hd and not re.fullmatch(r"1[34]\d\d-\d\d-\d\d", hd):
        sys.exit(f"{path.name}: hd must be YYYY-MM-DD (Hijri)")
    a = {"id": path.stem, "title": meta["title"].strip(), "body": "\n".join(lines)}
    if meta.get("source"): a["source"] = meta["source"].strip()
    if hd: y, m, d = hd.split("-"); a["hd"] = f"{int(y)}-{int(m)}-{int(d)}"
    return a

arts = [read(p) for p in SRC.glob("*.txt")]
# newest first where dated (Hijri), undated after them in title order
arts.sort(key=lambda a: (0, [-int(x) for x in a["hd"].split("-")]) if "hd" in a else (1, a["title"]))
OUT.write_text(json.dumps({"articles": arts}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{len(arts)} articles -> {OUT.relative_to(ROOT)}")
