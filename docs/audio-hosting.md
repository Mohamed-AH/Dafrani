# Hosting the audio in R2

The Telegram exports hold no audio files. Until a lesson's file is hosted, its page links to the Telegram post.
`tools/fetch_audio.py` fetches the files from Telegram, shrinks them and puts them in the R2 bucket `dafrani-media`;
after the next deploy those lessons play on the site and can be downloaded under their titles.

Run it on your own computer. It is resumable: stop it any time (Ctrl+C) and run it again later. Nothing is downloaded twice.

## One-time setup

1. Python 3.10+, ffmpeg, then `pip install -r tools/requirements-mirror.txt` (boto3 + telethon). `pip install cryptg`
   makes downloads much faster.
2. Telegram API key for your own account: https://my.telegram.org → *API development tools* → create an app. Copy
   `api_id` and `api_hash`.
3. The R2 bucket and its API token: [DEPLOY.md](../DEPLOY.md), step 2.
4. A `.env` file in the repo root (git-ignored):

```
TG_API_ID=1234567
TG_API_HASH=0123456789abcdef0123456789abcdef
R2_ACCOUNT_ID=<32-character account id>
R2_ACCESS_KEY_ID=<access key id>
R2_SECRET_ACCESS_KEY=<secret access key>
R2_BUCKET=dafrani-media
MEDIA_BASE=https://pub-….r2.dev            # or https://media.<site domain>
```

The first run asks for your phone number and the code Telegram sends. The login stays in `.telegram.session`
(git-ignored); treat that file like a password.

The sard channel's lessons link to its public address, `t.me/ebrahimdafrani/<post>`.

## Running it

```
python tools/fetch_audio.py --dry-run                     # what is still missing (newest first)
python tools/fetch_audio.py --limit 3                     # three lessons first; deploy and listen to them
python tools/fetch_audio.py --max-gb 3                    # a batch: stop after about 3 GB downloaded
python tools/fetch_audio.py --series khutab               # only some series
python tools/fetch_audio.py --export "~/Downloads/Telegram Desktop/ChatExport_…"   # use files you already exported
```

Then commit `site/data/media.json` (or pass `--commit-every 25`). Mind [DEPLOY.md](../DEPLOY.md) step 3:
once `media.json` exists, set `SHOW_UNHOSTED=1` to keep the lessons that aren't hosted yet.

## Watching it: `/progress/`

`/progress/` (not in the menu or the sitemap, `noindex`) shows, in Arabic and English, how many lessons are hosted and how
many are left (also by channel and by series), hours of audio and GB stored, the last batches, the pace, the expected
finish date, and whether uploads look paused (no new batch for 3 hours). It needs nothing to keep it current: the build
writes `data/progress.json` (the lessons to host), and the page reads `site/data/media.json` and its commits from GitHub
(`PROGRESS_REPO` / `PROGRESS_BRANCH` build variables, default `Mohamed-AH/dafrani` / `claude/dafrani-site`) when it opens
and every 5 minutes (and the Worker's `/progress/r2.json`, the files in the bucket right now, every minute). The pace is the lessons hosted per day over the last 7 days, pauses included. If GitHub can't be
reached (an address may call its API 60 times an hour), it shows the numbers of the last build.

## What it does with each file

1. Downloads the original from the post (one request every 4 seconds, waits when Telegram asks it to).
2. ffmpeg: mono 48 kbps AAC, loudness −16 LUFS, `faststart`. About 21 MB per hour of speech.
3. Uploads to `audio/<first 16 hex of sha256>.m4a`, cached for a year.
4. Records `Telegram post → {url, size, duration}` in `site/data/media.json`.

Other options: `--redo <t.me link> [--file x.m4a]` replaces one lesson's audio; `--relink` rewrites the links after
moving the bucket to a custom domain.
