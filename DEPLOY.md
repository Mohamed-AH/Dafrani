# Deploying to Cloudflare

Nothing is deployed yet. These are the steps, in order. The site works before any audio is hosted: each lesson page
then links to its Telegram post.

## 1. The Worker (the site)

Either connect the repository in the Cloudflare dashboard (*Workers & Pages* → *Create* → *Import a repository*,
pick `Mohamed-AH/Dafrani`, build command `node scripts/build.mjs`, deploy command `npx wrangler deploy`), so every push
to `main` deploys, or deploy from your computer:

```
npx wrangler login
SHOW_UNHOSTED=1 node scripts/build.mjs
npx wrangler deploy
```

The site is then at `https://dafrani.<your-subdomain>.workers.dev`.

Build variables (dashboard: the Worker → *Settings* → *Build* → *Variables and secrets*). They must be build variables: the site reads them only while it builds, so the same names under *Runtime variables and secrets* have no effect:

| Variable | Value | Why |
|---|---|---|
| `SITE_URL` | the real domain, once there is one (until then the code uses `https://dafrani.emah84.workers.dev`) | canonical links, sitemap, link previews |
| `SHOW_UNHOSTED` | `1` | keep every lesson on the site while its audio is still only on Telegram (see below) |
| `PUBLIC` | `1`, once the Sheikh approves the site | until then `robots.txt` asks search engines to stay away |

Limits checked: 8,398 files in `dist/` (a Worker allows 20,000), largest file 2.6 MB (limit 25 MB).

## 2. The R2 bucket (the audio)

1. Dashboard → *R2* → *Create bucket* `dafrani-media` (the name in `wrangler.jsonc`).
2. Public access: *Settings* → *Public access*: turn on the `r2.dev` URL for now, or connect a custom domain such as
   `media.<site domain>` once there is one.
3. *Manage R2 API tokens* → *Create API token*, *Object Read & Write* on this bucket only. Keep the Access Key ID and
   Secret Access Key for `.env` (never commit it).
4. Put the bucket's public address in `wrangler.jsonc` → `vars.MEDIA_BASE` (used by `/health`) and in `.env`.
5. Copy the audio: [docs/audio-hosting.md](docs/audio-hosting.md).

## 3. After the first audio is hosted

`site/data/media.json` appears. From then on the build publishes only lessons whose audio is in R2, unless
`SHOW_UNHOSTED=1` is set. Keep `SHOW_UNHOSTED=1` until the whole library is copied, or remove it if you'd rather show
only lessons that play on the site.

## 4. A domain

Worker → *Settings* → *Domains & Routes* → *Add custom domain*. Then set `SITE_URL` to it and rebuild.

## Checks

- `https://<site>/health` answers 200 when the site, its data and the bucket answer.
- `/dl/<hash>?n=<title>` saves a lesson under its title.
