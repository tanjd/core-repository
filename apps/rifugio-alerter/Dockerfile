# syntax=docker/dockerfile:1
#
# Build context is the repo root:
#   docker build -f apps/rifugio-alerter/Dockerfile .
#
# The image mirrors the repo's apps/<name> + libs/<lib> layout under /app (rather
# than flattening apps/rifugio-alerter straight to /app) so that this app's
# pyproject.toml `[tool.uv.sources]` path-dependency on ../../libs/telegram-bot-shared
# resolves identically here and on the host — see libs/telegram-bot-shared/README.md.

# -----------------------------------------------------------------------------
# Stage 1: builder - install deps and app with uv; venv stays in .venv
# -----------------------------------------------------------------------------
FROM python:3.15-slim AS builder

WORKDIR /app

RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir uv

COPY --link libs/telegram-bot-shared/pyproject.toml libs/telegram-bot-shared/README.md /app/libs/telegram-bot-shared/
COPY --link libs/telegram-bot-shared/src /app/libs/telegram-bot-shared/src/

COPY --link apps/rifugio-alerter/pyproject.toml apps/rifugio-alerter/uv.lock /app/apps/rifugio-alerter/
WORKDIR /app/apps/rifugio-alerter
RUN uv sync --frozen --no-dev --no-install-project

COPY --link apps/rifugio-alerter/src /app/apps/rifugio-alerter/src/
COPY --link apps/rifugio-alerter/README.md /app/apps/rifugio-alerter/
RUN uv sync --frozen --no-dev

# -----------------------------------------------------------------------------
# Stage 2: runtime - copy only venv + app; no uv, no build tools
# -----------------------------------------------------------------------------
FROM python:3.15-slim

WORKDIR /app/apps/rifugio-alerter

COPY --from=builder --link /app/apps/rifugio-alerter/.venv /app/apps/rifugio-alerter/.venv
COPY --from=builder --link /app/apps/rifugio-alerter/src /app/apps/rifugio-alerter/src
COPY --from=builder --link /app/libs/telegram-bot-shared/src /app/libs/telegram-bot-shared/src

RUN adduser --disabled-password --gecos "" appuser \
    && mkdir -p /app/apps/rifugio-alerter/data \
    && chown -R appuser:appuser /app

USER appuser

ENV PYTHONUNBUFFERED=1
ENV PATH="/app/apps/rifugio-alerter/.venv/bin:$PATH"
ENV PYTHONPATH="/app/apps/rifugio-alerter"

# Declare data directory as volume for SQLite persistence (the watches live here)
VOLUME ["/app/apps/rifugio-alerter/data"]

EXPOSE 8080

CMD ["python", "-m", "rifugio_alerter"]
