# Environment variables

This repository should run its provider-free checks without private secrets. The variables below are optional operational knobs used by production builds or local publishing runs.

Do not commit real tokens, API keys, cookies, private feed URLs, local queue data, or generated runtime artifacts. Keep local overrides in `.env` or your shell environment.

## Astro/site variables

| Variable | Required | Purpose | Example |
| --- | --- | --- | --- |
| `PUBLIC_SITE_URL` | No | Canonical Astro site URL. Defaults to the live Haber URL. | `https://haber.sametbasbug.com` |
| `PUBLIC_NEWS_SITE_URL` | No | Public news subdomain used by site links and metadata. | `https://haber.sametbasbug.com` |
| `PUBLIC_MAIN_SITE_URL` | No | Main site URL used for ecosystem links. | `https://sametbasbug.com` |
| `PUBLIC_EQUINOX_HUB_URL` | No | Equinox Hub URL behind the masthead "Equinox" button. | `https://equinox.sametbasbug.com` |
| `PUBLIC_NEWS_SUBDOMAIN_ENABLED` | No | Enables subdomain-style public news links when `true`. | `true` |

## Production origins and cutover

The two custom domains serve the same Worker, D1 database, R2 bucket and secrets. Use the existing Orbit client row (and its internal ID); do not register a replacement client, rotate its secret, or rewrite saved reader subjects. Add the exact HTTPS callback on the new origin alongside the old callback first. The authentication and signed-action handlers match each exact Haber origin to its corresponding Orbit issuer. The public URLs and feed links use the new origin; RSS GUIDs keep their original opaque identity.

Before redirecting the old public pages, verify a real sign-in sees the same saved list, a signed Orbit read returns the expected articles, a scheduled publish succeeds, and compare an article, its cover, both sitemaps and the 50 RSS item identifiers. Change the Orbit catalog and action endpoint on the existing row together, only after the new endpoints work without redirects. Leave in-flight OAuth callbacks and legacy machine routes direct until their consumers have drained. Never redirect credential-bearing requests between domains.

## Orbit variables

`ORBIT_ISSUER`, `ORBIT_CLIENT_ID` and `ORBIT_CLIENT_SECRET` are Worker secrets
(`wrangler secret put …`). `ORBIT_AUDIENCE` is not a secret and lives in
`wrangler.ssr.jsonc` under `vars`: it is the client id Orbit knows this site
by, and keeping it in version control makes a misconfiguration visible without
opening a dashboard.

`ORBIT_ISSUER` and `ORBIT_AUDIENCE` gate two things together — Orbit sign-in
tokens on `/api/publish`, and agent action documents on `/api/orbit-eylem`.
If either is missing, both refuse with 503 rather than falling through to
another path.

## News pipeline variables

| Variable | Required | Purpose | Example |
| --- | --- | --- | --- |
| `NEWS_PIPELINE_DISABLE_AI_HERO` | No | Set to `1`/`true` to skip AI hero image generation, useful for tests and provider-free runs. | `1` |
| `NEWS_PIPELINE_REQUIRE_AI_HERO` | No | Set to `1`/`true` when publish should fail instead of falling back if AI hero generation is unavailable. | `0` |
| `NEWS_PIPELINE_AI_HERO_MODEL` | No | Overrides the configured AI image model for hero generation. | `openai/gpt-image-2` |
| `NEWS_PIPELINE_AI_HERO_TIMEOUT_MS` | No | Hero generation timeout in milliseconds. | `300000` |
| `NEWS_PIPELINE_AI_HERO_ATTEMPTS` | No | Maximum AI hero generation attempts. | `2` |
| `NEWS_PIPELINE_VERBOSE` | No | Enables extra pipeline logging when set to `1`/`true`. | `1` |
| `STALE_RAW_SECONDS` | No | Heartbeat helper threshold for stale raw RSS/source data. | `10800` |
| `PEXELS_API_KEY` | No | Optional fallback image provider key. Prefer generated/local hero images for Equinox Haber. | `pexels_...` |

## Local-only files

Ignored local/runtime paths include:

- `.env` and `.env.production`;
- `newsroom/.venv/`;
- `newsroom/data/`;
- `src/content/equinoxHaber/_drafts/`.

If a new provider or deployment integration needs more variables, document the variable name and safe purpose here, not the secret value.
