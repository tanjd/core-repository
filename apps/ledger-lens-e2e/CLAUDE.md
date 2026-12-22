# CLAUDE.md

Guidance for `apps/ledger-lens-e2e` specifically — see the repo-root `CLAUDE.md` for
cross-cutting conventions, and `apps/bookshelf-e2e/CLAUDE.md` for the pattern this copies (real
servers, production `next build` as a cached Nx pre-step, direct `uvicorn`/`next start`
commands so Playwright owns the process tree).

Boots `ledger-lens-backend` (`uv run uvicorn`, :8000) and `ledger-lens` (`next start`, :3000).
`LEDGER_DATA_DIR=./data/e2e` is wiped on every run (`data/` is gitignored), so the suite never
touches a developer's real `data/` DB. There is no auth to seed; instead `src/seed.setup.ts`
uploads the synthetic fixtures in `src/fixtures/` through the real `/api/upload` endpoint.

- **Fixtures are copies** of `apps/ledger-lens-backend/tests/fixtures/` (fake account IDs,
  tickers and amounts — never real statements). Keep them in sync; the expected numbers in the
  specs (e.g. $243.80 IBKR + $38.57 moomoo realized) are derived from those files.
- **One worker, serial**: specs share one seeded DB, and re-uploading a statement replaces its
  rows.
- Chromium only — the dashboard is desktop-first and has no separate mobile code path worth a
  second project yet.
- `playwright.config.ts` blanks `LEDGER_API_TOKEN` for both servers so an exported token in a
  dev shell can't lock the suite out. To cover the token path end-to-end, run both servers with
  the same token; backend-side coverage lives in `tests/test_security_and_admin.py`.
- The Moomoo fixtures are stored as `moomoo-history.csv` / `moomoo-positions.csv` and given their
  required `History-Margin Account(…)…` / `Positions-Margin Account(…)…` names only at upload time
  (`seed.setup.ts`). Don't store files with spaces in their names: `.husky/pre-commit` expands
  `$STAGED_FILES` unquoted and fails on them.
