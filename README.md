# الموقع الرسمي لفضيلة الشيخ إبراهيم بن أحمد بن عبدالله ظفراني

The Sheikh's lessons, Friday sermons and sard sittings, taken from his three Telegram channels and arranged in series.
Same engine as [Ibrahim_elmohaymid](https://github.com/Mohamed-AH/Ibrahim_elmohaymid) (plain HTML/CSS/JS, no
dependencies, pre-rendered pages, a Cloudflare Worker with static assets, audio in R2), with its own design.

| | |
|---|---|
| Recordings | 8,191, in 164 series (doros_dafrani, khutb_dafrani and ebrahimdafrani, the sard channel) |
| Content | `site/data/library.json`, made by `tools/import_telegram.py` from `data/telegram/*.jsonl` |
| Build | `node scripts/build.mjs` → `dist/` (one HTML file per page, sitemap, robots, 404) |
| Hosting | Cloudflare Worker `dafrani` + R2 bucket `dafrani-media`, see [DEPLOY.md](DEPLOY.md) |
| Audio | `tools/fetch_audio.py` copies the Telegram audio to R2, see [docs/audio-hosting.md](docs/audio-hosting.md) |
| Design | «حبر وحُمرة», see [docs/design.md](docs/design.md) |

## Run it locally

```
SHOW_UNHOSTED=1 node scripts/build.mjs     # about 1.5 minutes, 8,366 pages
npx wrangler dev                           # or: npx serve dist
```

## Update the content from Telegram

1. In Telegram Desktop, export each channel as JSON (*Export chat history*, format JSON, no media needed).
2. `python3 tools/export_to_jsonl.py <path>/result.json doros_dafrani` (and `khutb_dafrani`, `sard_dafrani`).
3. `python3 tools/import_telegram.py --report` rewrites `site/data/library.json` and lists every series.
4. Fix what the rules get wrong (a title, a series split) in `data/telegram_overrides.json` and run step 3 again.

Every title, description and date comes from the posts themselves; nothing is written in by hand.

## Update the lesson schedule

Edit `site/data/schedule.json` only (its `_help` lines explain each field). Set `"status": "paused"` while lessons are
suspended and `"active"` when they run; add, move or remove books per day and prayer; set `checked` to the day you
compared it with the Sheikh's own timetable. The page, the home-page line and the menus follow the file.

## Layout

```
site/            the site: shell.html, styles.css, js/ (core, views, app), fonts/, data/library.json
scripts/build.mjs  pre-renders site/ into dist/
worker/index.js  /dl/<hash> (save a lesson under its title) and /health; everything else is static
tools/           Telegram import, audio mirror, icon and link-preview image makers
tests/           browser checks (Playwright): e2e.mjs, xss_check.mjs, a11y_check.mjs
data/telegram/   the channel exports, metadata only
```

## Tests

```
npm i -D playwright && npx playwright install chromium
SHOW_UNHOSTED=1 node scripts/build.mjs && node tests/e2e.mjs && node tests/xss_check.mjs && node tests/a11y_check.mjs
```
