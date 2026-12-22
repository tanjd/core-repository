"""Optional shared-secret gate for the backend API.

Unset (the default) leaves the API open, matching the localhost / private-network setups this
app was built for.  Set ``LEDGER_API_TOKEN`` and every ``/api`` route except ``/api/version``
requires ``Authorization: Bearer <token>``.  The Next.js proxy route adds the header
server-side from its own ``LEDGER_API_TOKEN``, so the secret never reaches the browser — this
protects the *backend port*; gating who can open the frontend is a reverse-proxy concern.
"""

from __future__ import annotations

import hmac

from fastapi import Header, HTTPException

import app.config as config


def require_api_token(authorization: str | None = Header(default=None)) -> None:
    expected = config.settings.api_token
    if not expected:
        return
    scheme, _, supplied = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(supplied.encode(), expected.encode()):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid API token",
            headers={"WWW-Authenticate": "Bearer"},
        )
