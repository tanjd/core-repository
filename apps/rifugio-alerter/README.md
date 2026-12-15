# rifugio-alerter

Telegram bot: rifugio-alerter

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
