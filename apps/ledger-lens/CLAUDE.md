# CLAUDE.md

Guidance for `apps/ledger-lens` specifically — see the repo-root `CLAUDE.md` for cross-cutting
conventions (Nx, deployment, release process).

Next.js + Tailwind CSS + shadcn/ui frontend for `apps/ledger-lens-backend`, migrated from the
standalone repo's `frontend/` directory (same squash-import, flattened the same way).

Its `Dockerfile` can't reuse the source repo's `npm ci`-based build — this app's `package.json`
is a bare version manifest like every other TS app here (no per-app dependencies; see the
repo-root `CLAUDE.md`'s "Release versioning" section), so the image build runs `pnpm install` at
the repo root and builds via `pnpm exec nx build ledger-lens` instead of a package.json `build`
script. This established the sub-pattern the first three dockerized apps (which have real
per-app dependency manifests — Go modules, `pyproject.toml`) didn't need.

Dockerized (GHCR) and versioned independently via `nx release` (`release.projects` in root
`nx.json`) — its first-release bootstrap (paired with `apps/ledger-lens-backend`, both pinned to
the version already live on Docker Hub under the standalone repo for continuity) has already run;
every push to `main` versions it automatically now, same as every other `release.projects` entry.

Pages added alongside the backend's lot/risk work: `/tax` ("P&L & Tax": FIFO realized gains, dividend
withholding, and the IBKR statement P&L tabs that used to be `/performance`, which now redirects) and `/risk` (concentration, currency/broker exposure, cash drag). The proxy route
forwards `LEDGER_API_TOKEN` (if set) as a bearer token server-side. E2E coverage lives in
`apps/ledger-lens-e2e`.

## UX conventions (added in the UI/UX pass)

- **Broker filter lives in the URL** (`?broker=ibkr`), via `BrokerContext` (needs the `<Suspense>`
  in `app/layout.tsx` because of `useSearchParams`). Build in-app links with `withBroker(href)`;
  last choice is restored from localStorage. Nav is one grouped list (`components/layout/
  nav-config.ts`); a page's `brokers` field says whose exports can feed it, and `PageGuard`
  explains instead of rendering an empty page.
- **Provenance**: `<Provenance kind>` / `KpiCard provenance` mark a figure `reported`, `computed`
  or `estimated`. Moomoo is in `ESTIMATED_BROKERS`; never sum Moomoo into an IBKR figure silently.
- **Don't compare unlike years**: a year-over-year delta is only valid when the same brokers
  cover both years (see `HeadlineRow`'s `sameCoverage`), and IBKR-only metrics (return, income,
  cash) show "—" for a year with no IBKR statement.
- **Tables** use `components/ui/data-table.tsx` (search, sort, sticky header, CSV, phone cards).
  Cells that show money should use right-aligned columns (they get `font-mono`, which the
  privacy blur targets) or `data-val`.
- **Gain/loss** is never colour-only: use `<Trend>` / `KpiCard trend` (▲/▼). Costs (withholding,
  commissions) are amber, not red.
- Charts share `lib/chart-colors.ts`; time-series charts get `RangeButtons` + `ChartTable`
  (`components/shared/ChartTools.tsx`). Allocation is sorted bars, not pies.
- Shortcuts: Cmd/Ctrl-K palette, Shift+P privacy. Theme via `next-themes` (system by default).
- **Display currency** (`context/CurrencyContext.tsx`, `lib/formatters.ts`): "USD" (default) shows
  every amount as reported. Picking another currency converts only amounts denominated in USD (the
  statements' base currency) with the rate IBKR printed in its Forex Balances section
  (`GET /api/fx`); amounts natively in another currency are never converted. The rate is pushed
  into the module-level `fmtUsd`/`fmtCurrency`/`fmtCompact` during render, and the provider re-keys
  its subtree on change — so ~100 call sites needed no edits, but any new money formatting must go
  through those helpers. One current rate is applied to every period (not historical) and
  `CurrencyNote` says so; CSV exports stay unconverted. The selector is hidden until a statement
  has a rate, so an existing database needs "Re-ingest all CSVs" once to populate `fx_rate`.
  Converted amounts print as `SGD 1,234.00` (not `$`), so they can't pass for USD.
- Pure helpers are unit-tested with Vitest (`pnpm nx test ledger-lens`); UI behaviour belongs in
  `apps/ledger-lens-e2e`.
