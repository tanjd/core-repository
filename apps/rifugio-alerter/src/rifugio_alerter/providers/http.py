"""Shared HTTP client settings for provider adapters."""

import httpx

USER_AGENT = "rifugio-alerter/0.1 (personal hut-availability notifier; low-frequency polling)"
TIMEOUT = httpx.Timeout(20.0)


def client() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        headers={"User-Agent": USER_AGENT}, timeout=TIMEOUT, follow_redirects=True
    )
