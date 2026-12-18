#!/usr/bin/env python3
"""Home-screen and browser icons: the site's mark (a Tihama hut with the zigzag band) in saffron and vermilion on ink.
Writes site/apple-touch-icon.png (180, opaque), site/icons/icon-192/-512 (manifest "any"), site/icons/maskable-192/-512
(the mark inside the central 80 % safe circle), site/favicon.ico (16/32/48) and site/favicon.svg.
    pip install cairosvg pillow      then      python3 tools/make_icons.py      (commit the output)"""
import io
from pathlib import Path
import cairosvg
from PIL import Image

SITE = Path(__file__).resolve().parent.parent / "site"
INK, SAFFRON, RUBRIC = "#071315", "#e8b04a", "#e4572e"


def hut(k, sw=2.2):
    """the mark in a 40-unit box, scaled by k about the centre of a 512 canvas"""
    t = f"translate({256 - 20 * 12.8 * k} {256 - 20 * 12.8 * k}) scale({12.8 * k})"
    return (f'<g transform="{t}"><g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="{sw}">'
            f'<path d="M6 37c0-13 6-23 14-29c8 6 14 16 14 29" stroke="{SAFFRON}"/><path d="M3 37h34" stroke="{SAFFRON}"/>'
            f'<path d="M9.5 26l3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5 3.5-3.5 3.5 3.5" stroke="{RUBRIC}"/>'
            f'<path d="M17 37v-6a3 3 0 0 1 6 0v6" stroke="{SAFFRON}"/></g>'
            f'<path d="M20 1.5l2.4 2.9L20 7.3l-2.4-2.9z" fill="{RUBRIC}"/></g>')


LATTICE = ('<pattern id="l" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
           f'<path d="M0 0H30M0 0V30" stroke="{SAFFRON}" stroke-opacity=".07" stroke-width="2"/></pattern>')
ZIG = "".join(f'<path d="M{x} 512l16-16 16 16z" fill="{RUBRIC}" fill-opacity=".9"/>' for x in range(0, 512, 32))


def icon(k):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>{LATTICE}</defs>'
            f'<rect width="512" height="512" fill="{INK}"/><rect width="512" height="512" fill="url(#l)"/>{ZIG}{hut(k)}</svg>')


FAVICON = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="5" fill="{INK}"/>'
           f'<g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">'
           f'<path d="M7 36c0-12 5.5-21 13-27c7.5 6 13 15 13 27" stroke="{SAFFRON}"/><path d="M4 36h32" stroke="{SAFFRON}"/>'
           f'<path d="M11 26l3-3 3 3 3-3 3 3 3-3 3 3" stroke="{RUBRIC}"/></g><path d="M20 1.8l2.6 3.2L20 8.2l-2.6-3.2z" fill="{RUBRIC}"/></svg>')


def png(svg, size):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size))).convert("RGB")


def main():
    (SITE / "icons").mkdir(parents=True, exist_ok=True)
    full, mask = icon(.86), icon(.66)
    for name, svg, size in [("apple-touch-icon.png", full, 180), ("icons/icon-192.png", full, 192), ("icons/icon-512.png", full, 512),
                            ("icons/maskable-192.png", mask, 192), ("icons/maskable-512.png", mask, 512)]:
        png(svg, size).save(SITE / name, optimize=True)
    (SITE / "favicon.svg").write_text(FAVICON + "\n", encoding="utf-8")
    png(FAVICON, 48).save(SITE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("icons written")


if __name__ == "__main__":
    main()
