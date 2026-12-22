# CLAUDE.md

Guidance for `apps/ledger-lens-backend` specifically — see the repo-root `CLAUDE.md` for
cross-cutting conventions (Nx, Python/uv tooling, deployment, release process).

Python/uv + FastAPI + SQLModel API (portfolio CSV ingestion + analysis), migrated from the
standalone `tanjd/ledger-lens` repo's `backend/` directory (squash-imported, no preserved
history). Flattened directly into `apps/ledger-lens-backend` rather than nested under a
`backend/` subdir, which shifted `app/config.py`'s default `data_dir` and `app/main.py`'s
version-read path up one directory level — both adapted accordingly. `app/main.py`'s
`/api/version` used to read `importlib.metadata.version(...)` (sourced from `pyproject.toml`);
adapted to read `package.json` directly (the file `nx release` actually keeps current) since
`apps/ledger-lens`'s frontend sidebar version display depends on this staying accurate, same
class of fix as `table-talks`'s `version.py`.

Ruff's `src` setting (which does not propagate through the shared root `ruff.toml`'s `extend`) is
`["app", "tests"]` here, not `["src", "tests"]` — this app's package dir is `app/`, not `src/`.

Dockerized (GHCR) and versioned independently via `nx release` (`release.projects` in root
`nx.json`) — its first-release bootstrap (paired with `apps/ledger-lens`, both pinned to the
version already live on Docker Hub under the standalone repo for continuity) has already run;
every push to `main` versions it automatically now, same as every other `release.projects` entry.

## Realized P&L, risk, auth, maintenance

- `app/services/lots.py` rebuilds FIFO lots from raw `Trade` rows across _all_ statements (a 2025
  sell can close a 2022 lot), per (broker, account, symbol, currency). Sells with no matching buy
  are reported as `warnings`, never given a made-up gain. Long-term = held > 365 days. It exists
  because moomoo exports carry no realized P&L at all and IBKR's is per-year only; the IBKR figure
  is returned alongside as `broker_reported` for reconciliation.
- Stock splits are applied from IBKR's corporate-actions rows (`Split N for M` in the description,
  parsed by `parse_split_ratio`; deduped across overlapping statements). A split rescales lots open
  on its effective date (shares × ratio, unit cost ÷ ratio) and a trade on that day counts as
  post-split. Mergers/spin-offs/symbol changes are still not handled. Moomoo exports carry no
  corporate actions, so no splits apply to them.
- `GET /api/fx` returns exchange rates for the frontend's display-currency toggle, read only from
  IBKR's Forex Balances section (`parser/sections/fx.py` → `FxRate`; the close price on a statement's
  last day, newest statement wins per currency). There is deliberately no market-data feed, so every
  converted figure traces to a statement. Only currencies the account held a balance in appear, and
  rows ingested before this existed need a re-ingest to populate it.
- `Trade.quantity` is signed for IBKR but always positive for moomoo — lot matching keys off
  `direction`, not the sign.
- moomoo `Fill Amount` on an order row covers only its first partial fill, so `parse_moomoo_trades`
  derives proceeds from `Filled@Avg Price` (qty × avg price). Rows ingested before that fix keep the
  old (understated) proceeds until re-ingested: `POST /api/admin/reingest` (or the "Re-ingest all
  CSVs" button on Upload History).
- `LEDGER_API_TOKEN` gates every `/api` route except `/api/version` (`app/security.py`). The
  frontend proxy adds it server-side. Routers that need the _current_ settings/engine under the
  test fixture's module reloads must read `app.config.settings` / `app.database.engine` at call
  time (`import app.config as config`), not `from … import settings` — see `routers/admin.py`.
- Tests use synthetic fixtures in `tests/fixtures/` (fake account IDs and amounts). Never commit
  real statements; `data/` is gitignored for that reason.

## Ingest idempotency & broker accuracy

- `/api/upload` saves the CSV into the watched data dir, so the watcher used to ingest (and log)
  it a second time ~1.5s later. Every `UploadLog` row now stores the file's SHA-256 (`file_hash`);
  the watcher and startup scan skip bytes already ingested successfully under that filename, and
  upload / watcher / startup / re-ingest all run under `INGEST_LOCK` so they can't interleave. A
  _changed_ file with the same name still re-ingests. Log rows from before the column existed have
  no hash: the startup scan still skips them by filename (as before); a watcher change event on
  one is treated as an edit.
- Moomoo exports are approximate (user's own assessment). Don't blend them into IBKR figures:
  `/api/realized` summaries, per-year totals and per-symbol rows are keyed by broker, and the UI
  labels Moomoo sections "estimated". `/api/risk` still combines brokers by default (use `broker=`
  to isolate); its cash share is IBKR-only.
