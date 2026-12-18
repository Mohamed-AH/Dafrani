#!/usr/bin/env python3
"""Renders site/og/default.png (1200x630), the picture shown when a link to the site is shared, with the site's own fonts.
    pip install cairosvg pillow   (Pillow built with libraqm, for Arabic shaping)   then   python3 tools/make_og.py"""
import io
from pathlib import Path
import cairosvg
from PIL import Image, ImageDraw, ImageFont, features

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "site" / "fonts"
INK, PAPER, SAFFRON, RUBRIC = "#071315", "#efe6d2", "#e8b04a", "#e4572e"
W, H = 1200, 630

zig = lambda y, c, op=1: "".join(f'<path d="M{x} {y}l12-12 12 12z" fill="{c}" fill-opacity="{op}"/>' for x in range(0, W, 24))
vol = lambda x, y, r, c: (f'<g transform="rotate({r} {x + 120} {y + 160})"><rect x="{x}" y="{y}" width="240" height="320" rx="6" fill="{c}"/>'
                          f'<rect x="{x + 10}" y="{y + 10}" width="220" height="300" fill="none" stroke="{SAFFRON}" stroke-opacity=".6" stroke-width="2"/>'
                          + "".join(f'<path d="M{x + 20 + i * 20} {y + 34}l10-10 10 10z" fill="{SAFFRON}" fill-opacity=".85"/>' for i in range(10)) + "</g>")
BG = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><defs>'
      f'<pattern id="l" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H26M0 0V26" stroke="{SAFFRON}" stroke-opacity=".06" stroke-width="1.5"/></pattern>'
      f'<radialGradient id="g" cx=".85" cy=".1" r=".7"><stop offset="0" stop-color="{SAFFRON}" stop-opacity=".16"/><stop offset="1" stop-color="{SAFFRON}" stop-opacity="0"/></radialGradient>'
      f'<radialGradient id="h" cx="0" cy="1" r=".6"><stop offset="0" stop-color="{RUBRIC}" stop-opacity=".18"/><stop offset="1" stop-color="{RUBRIC}" stop-opacity="0"/></radialGradient></defs>'
      f'<rect width="{W}" height="{H}" fill="{INK}"/><rect width="{W}" height="{H}" fill="url(#l)"/><rect width="{W}" height="{H}" fill="url(#g)"/><rect width="{W}" height="{H}" fill="url(#h)"/>'
      f'<g transform="translate(20 40) scale(.82)">{vol(96, 150, 6, "#5b4a14")}{vol(60, 160, -5, "#9c3a1c")}{vol(80, 150, 0, "#1d3b3d")}</g>{zig(H, RUBRIC)}'
      f'<g transform="translate(1032 70) scale(2.4)" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2">'
      f'<path d="M6 37c0-13 6-23 14-29c8 6 14 16 14 29" stroke="{SAFFRON}"/><path d="M3 37h34" stroke="{SAFFRON}"/>'
      f'<path d="M9.5 26l3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5" stroke="{RUBRIC}"/><path d="M17 37v-6a3 3 0 0 1 6 0v6" stroke="{SAFFRON}"/></g></svg>')


def main():
    if not features.check("raqm"): raise SystemExit("Pillow needs libraqm for Arabic shaping")
    img = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=BG.encode()))).convert("RGB")
    d = ImageDraw.Draw(img)
    f = lambda name, size: ImageFont.truetype(str(FONTS / name), size, layout_engine=ImageFont.Layout.RAQM)
    t = lambda xy, s, font, fill: d.text(xy, s, font=font, fill=fill, anchor="ra", direction="rtl", language="ar")
    R = 1000
    t((R, 36), "الموقع الرسمي لفضيلة الشيخ", f("changa-arabic-600-normal.woff2", 34), SAFFRON)
    name = f("katibeh-arabic-400-normal.woff2", 96)
    t((R, 136), "إبراهيم بن أحمد", name, PAPER)
    t((R, 236), "بن عبدالله ظفراني", name, PAPER)
    t((R, 372), "حفظه الله", f("katibeh-arabic-400-normal.woff2", 50), RUBRIC)
    t((R, 450), "دروس في شرح كتب السنة، ومجالس السرد، وخطب الجمعة", f("scheherazade-new-arabic-400-normal.woff2", 38), PAPER)
    (ROOT / "site" / "og").mkdir(parents=True, exist_ok=True)
    img.save(ROOT / "site" / "og" / "default.png", optimize=True)
    print("wrote site/og/default.png")


if __name__ == "__main__":
    main()
