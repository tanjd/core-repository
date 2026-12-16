# rifugio-alerter

Telegram bot that watches specific hut and night pairs along the Alta Via 1
(Dolomites) and sends a message when a night opens up. It doesn't book anything.

The huts share no central booking system, so each booking system has its own
provider adapter. Huts that only take email or phone requests can't be watched.

## Commands

- `/watch` — pick a hut, date and party size, or pass them as
  `/watch <hut> <date> <party>`
- `/list` — show what you're watching
- `/check` — check every watch now
- `/unwatch` — stop watching
- `/health` — show whether the scrapers still understand the hut sites

Preset huts live in `src/rifugio_alerter/presets.py`. See [CLAUDE.md](CLAUDE.md)
for how the providers and self-tests work.

## Development

```bash
# Run tests
pnpm nx test rifugio-alerter

# Lint
pnpm nx lint rifugio-alerter

# Run the bot locally (reads .env in this directory)
pnpm nx serve rifugio-alerter

# Build a Docker image
pnpm nx docker-build rifugio-alerter
```

Copy `.env.example` to `.env` and fill in `BOT_TOKEN` (or `BOT_TOKEN_DEV` for
local development) before running.

## Deployment

Pushing to `main` with changes affecting this app triggers
`.github/workflows/release.yml`, which builds this app's `Dockerfile` and
pushes it to `ghcr.io/tanjd/rifugio-alerter`.
