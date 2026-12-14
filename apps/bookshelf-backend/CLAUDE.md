# CLAUDE.md

Guidance for `apps/bookshelf-backend` specifically — see the repo-root `CLAUDE.md` for
cross-cutting conventions (Nx, deployment, release process).

**Documentation:** `apps/bookshelf/README.md` is the user-facing product guide (self-hosting,
env vars, upgrades). This file is contributor/agent guidance — implementation conventions and
gotchas only; don't duplicate README content here. Detailed backup/restore steps below are linked
from README because they are ops procedures agents may need to reference or extend.

## Product scope

The app's job is identifying which books the community already owns and facilitating the
exchange (request/loan/return) around them — plus encouraging people to read more, e.g. via the
wishlist board. It is **not** trying to be a book metadata/discovery product: don't invest in
deeper metadata search, scraping, or enrichment (ratings, reviews, "more like this", richer
descriptions) beyond what's needed to identify a book (title/author/cover + an external key —
ISBN/OL key/Google Books ID) and dedupe it against the catalog or wishlist. If a member wants to
know more about a book, link out to an existing site (e.g. Google Books) rather than building that
surface here. Weigh new feature proposals against this scope — metadata-adjacent features are a
signal to link out, not to build in.

**Amendment (added when the Hardcover provider was introduced):** adding a metadata _provider_ to
the `internal/handlers/metadata.go` fan-out is in scope when its purpose is closing identification
gaps the existing sources miss — an ISBN/title/author/cover a book wouldn't otherwise resolve or
dedupe correctly against. This is not a reversal of the guardrail above: what stays out of scope is
mapping _provider-specific fields beyond that identification set_ into `BookMetadataResult`/`Book`
— community ratings, review counts, "more like this," or any other enrichment a provider's API
happens to return alongside the useful data must be left unmapped, even from an already-integrated
provider.

Ratings, reviews, and long-form book criticism remain out of scope under this guardrail — link out
to Google Books. A simple member "highly recommend this" thumbs-up is in scope, though (see
`apps/bookshelf/docs/book-recommendations-spec.md`), because it surfaces community reading
behaviour adjacent to the exchange flow without implying a rating average or duplicating an
external site's job.

## Migration history

Squash-imported from the standalone `tanjd/bookshelf` repo's `backend/` directory (personal
book-lending app backend, Go + Huma v2 + GORM/SQLite), no preserved history — same convention as
every other app migration in this repo. Paired with `apps/bookshelf` (the frontend, migrated from
the same source repo's `frontend/`).

- Go module renamed from `github.com/tanjd/bookshelf` to
  `github.com/tanjd/core-repository/apps/bookshelf-backend` to match `food-maps-backend`'s
  convention (module path mirrors its location in the monorepo); all internal imports were
  updated accordingly.
- Dockerfile rewritten for the repo-root build context (`docker build -f
  apps/bookshelf-backend/Dockerfile .`) and switched from the source repo's `golang:1.25-alpine`
  to `golang:1.25-bookworm` + `debian:bookworm-slim` — same fix `food-maps-backend` already
  needed for the same dependency: `mattn/go-sqlite3`'s cgo build references `off64_t`/`pread64`/
  `pwrite64`, which musl (Alpine) doesn't expose the way glibc does. `wget` is installed in the
  runtime stage (absent from `debian:bookworm-slim` by default) so the `docker-compose.example.yml`
  healthcheck command, carried over from the source repo, keeps working unchanged.
- Uses the shared root `.golangci.yaml` only — no per-app override, same as `food-maps-backend`.
  The root config enables `gocognit` (min complexity 15), which the standalone repo's own config
  never had; 15 ported functions initially exceeded it (`loan_requests.go`'s `createLoanRequest`
  peaked at 54 — a Huma handler doing copy-availability checks, borrower-eligibility checks
  spanning four admin settings, request construction, and auto-approve, all inline). Rather than
  raise the threshold or carry a per-app override, each was split into small, single-purpose
  helper methods (e.g. `getRequestableCopy`, `checkBorrowerEligibility`,
  `checkVerificationRequirements`, `buildLoanRequest`, `finalizeLoanRequest`) — pure extraction, no
  behavior changes. `mergeGroup` in `metadata_consolidate.go` also moved from twelve sequential
  `if merged.X == "" { merged.X = r.X }` lines to a generic `firstNonEmpty`/`firstNonZero` helper
  taking a field accessor, since that's the same "first non-empty value in priority order" pattern
  repeated per field.
- The standalone repo's own `.golangci.yaml` also enabled `gosec`, `revive`, `noctx`, `misspell`,
  and `gocritic`, which root didn't at migration time. Rather than drop them, they were measured
  against both `bookshelf-backend` and `food-maps-backend` (raw finding counts, not just what
  survived existing `//nolint` comments) and added to the _root_ config once real findings were
  fixed rather than suppressed: `NewMetadataHandler`/`NewInMemoryMetadataCache` reordered `ctx` to
  the first parameter (`revive`'s `context-as-argument`), the `CopyRepository` interface/impl and
  one local var renamed `copy` → `bookCopy` (`revive`'s `redefines-builtin-id`, shadowing the
  builtin), and three `score += 1` became `score++`. `food-maps-backend` needed its own fixes for
  the same pass: a `ReadHeaderTimeout` added to its `http.Server` (`gosec` G112, Slowloris),
  `sqlite.SQLiteDB`/`sqlite.SQLiteTx` renamed to `sqlite.DB`/`sqlite.Tx` (`revive`'s stutter check),
  a comment justifying its blank `mattn/go-sqlite3` import, and four `Ping`/`Exec` calls switched
  to `PingContext`/`ExecContext` (`noctx`). See the repo-root `CLAUDE.md`'s Go tooling notes — this
  now genuinely widens linting for every Go app in the workspace, not just this one.
- Dockerized (GHCR) and versioned independently via `nx release` (`release.projects` in root
  `nx.json`); numbering restarted from `0.1.0` at migration rather than continuing the source
  repo's own version history (that history wasn't preserved either, per the migration decision
  above) — current version is whatever `apps/bookshelf-backend/CHANGELOG.md`'s latest entry says,
  not necessarily `0.x`.

## Environment

- **Local dev:** `.env.example` → copy to `.env` in this directory.
- **Docker self-host:** `.env.compose.example` → copy to `.env` next to `docker-compose.yml`
  (from `docker-compose.example.yml`). Full install guide in `apps/bookshelf/README.md`.
- **Production (tanjd.com):** `compose/docker-compose.bookshelf.yml` — Traefik + Cloudflare,
  bind-mount at `/mnt/apps/bookshelf`, not the generic example compose.

## Go tooling

- Uses `golang-migrate/migrate/v4`-style SQL migration pairs under
  `internal/db/migrations/*.{up,down}.sql` — `make migrate-new NAME=...` from the source repo's
  `Makefile` isn't ported yet; add a new pair by hand (zero-padded 6-digit sequence number) until
  it is.
- ORM is GORM with SQLite (`mattn/go-sqlite3`, cgo) — `DB_PATH` defaults to `./data/bookshelf.db`
  (see `.env.example`); `data/` is gitignored via the root `.gitignore`'s catch-all `*.db` rule.
- Cached book cover images are written to `./data/covers` at runtime (created on boot in
  `cmd/server/main.go`) — also covered by the `data/` directory, not tracked.
- `nx run bookshelf-backend:lint` depends on `golangci-lint` and `govulncheck` (see `nx.json` →
  `targetDefaults.lint.dependsOn`), so a plain `nx affected -t lint` genuinely gates on both, not
  just `go vet`/`go fmt`.
- `govulncheck` also reports `GO-2026-5932` (`golang.org/x/crypto/openpgp` unmaintained/
  unsafe-by-design) at its lowest-confidence "module required" tier — this app only imports
  `golang.org/x/crypto/bcrypt` (`go mod why golang.org/x/crypto/openpgp` confirms the module
  doesn't need it); the finding has no fixed version and persists for as long as `x/crypto` is a
  dependency at all. Accepted as a known false-positive-for-this-app rather than suppressed
  (govulncheck has no suppression mechanism).
- Regenerating `apps/bookshelf`'s landing-page screenshots seeds a disposable `DB_PATH` (e.g.
  `./data/screenshot-seed.db`, gitignored via the same `*.db` rule) against a running instance of
  this server — see `apps/bookshelf-e2e/CLAUDE.md`'s note on `src/tools/generate-landing-screenshots.ts`
  for the actual mechanism and the exact commands to boot it.

## Security hardening notes

- **Cover paths**: a `cover_url` starting with `/` is accepted only if it matches
  `^/api/covers/[0-9a-f]{16}\.(jpg|png|webp)$` (`services.ValidateCoverURL`; enforced in
  `createBook`, wishlist `create`, and `DownloadCover`). `deleteCachedCover` additionally uses
  `services.LocalCoverFilename` and a `filepath.Rel` containment check. The scheduler's
  `downloadCover` re-checks `IsCoverURLAllowed` (a stored external URL isn't guaranteed to be
  allow-listed — `createBook` keeps it when the first download fails), and all cover fetches use
  `coverRedirectPolicy` so redirects can't leave the allowlist.
- **Client IP**: `middleware.ClientIP` only honours `X-Forwarded-For` when the direct peer is in
  `TRUSTED_PROXIES` (CIDRs/IPs; default empty = never), taking the right-most untrusted hop.
  Deployments must list the frontend container's network (and any CDN ranges) or every client
  shares one rate-limit bucket.
- **JWTs** are parsed with `jwt.WithValidMethods(["HS256"])` everywhere (`SetAuth`, unsubscribe,
  OTP link tokens) — keep it in sync with the `SigningMethodHS256` issuers.

## Wishlist board

`WishlistRequest` (`internal/models/models.go`, migration `000003_create_wishlist_requests`) lets
a member post "does anyone have X" for a book nobody's added to the catalog yet — book identity
comes from the same metadata-search external keys `/books`' `createBook` uses (ISBN/OL
key/Google Books ID), so a title always carries a resolvable key even before it exists as a
`Book` row.

- **Auto-fulfillment**: `BookHandler.createBook` calls `WishlistWorkflow.OnBookCreated`
  (`internal/services/wishlist_workflow.go`) after a genuinely new `Book` insert — never on the
  upsert-return-existing path. It matches by `OLKey`/`GoogleBooksID` only (`ISBN` isn't indexed
  for auto-match, only used in the create-time dedupe check below) and fulfills _every_ open
  request sharing the key, since multiple members can separately be looking for the same book.
  `BookHandler.wishlistWorkflow` is a nil-safe field so existing tests constructing a
  `BookHandler` without one keep working.
- **Single write site**: `fulfill()` in `wishlist_workflow.go` is the only place an open request
  transitions to `fulfilled` — both the auto-match path and the manual "link to an existing
  catalog book" path (`POST /wishlist/{id}/fulfill`, for a different edition/ISBN that didn't
  auto-match) route through it. It sets status/`FulfilledBookID`/`FulfilledAt`, creates a
  `wishlist_fulfilled` notification, and best-effort emails the requester (email failure doesn't
  fail the fulfillment).
- **Dedupe check**: `WishlistRequestRepository.FindOpenMatch` (checks ISBN/OL key/Google Books ID,
  unlike the auto-match pair above) powers a create-time "this is already on someone's wishlist"
  prompt so members join an existing request instead of posting a duplicate.
- **Route ordering**: `/wishlist/mine` and `/wishlist/check` are registered before the
  `/wishlist/{id}` wildcard in `WishlistHandler.RegisterRoutes` — same care as `notifications.go`,
  otherwise huma's wildcard swallows the literal paths.

`LoanRequestRepository.ListActiveByBorrowerID` (added alongside this feature, for the frontend's
"currently borrowed" cards) sorts with `Order("expected_return_date ASC, requested_at ASC")` —
no NULLs-last handling needed since `return-date-default-spec.md` made `expected_return_date`
`NOT NULL`. `ListByBorrowerIDPaginated` also gained an optional `statuses []string` filter
(empty/nil = no filter) so the frontend can split "current" vs. "history" tabs without new
endpoints.

## Backup and restore

`internal/services/backup.go` (`BackupService`) creates a snapshot of the database plus the
cover-image cache, bundled into one `bookshelf-backup-<UTC-timestamp>.tar.gz` archive per run —
`bookshelf.db` (built via SQLite's `VACUUM INTO`, so it's a clean, WAL-safe single file with no
`-wal`/`-shm` sidecars to also copy) plus everything under `data/covers/`. Snapshots live in
`data/backups/`, created at boot the same way as `data/covers/` — this is **inside the existing
`bookshelf-data` Docker volume**, so no `docker-compose.example.yml`/`compose/*.yml` change was
needed to add it.

- Runs as a second job on the existing `Scheduler` (`internal/services/scheduler.go`), alongside
  cover-refresh — `AppSetting` keys `backup_interval` (default `24h`) and
  `backup_retention_count` (default `7`) control it, editable from the admin UI's Jobs/Backups
  pages same as `cover_refresh_interval`. `BackupService.CreateSnapshot` prunes down to the
  retention count after every run (keeps the newest N, deletes the rest).
- `internal/handlers/backup.go` exposes `GET /admin/backups` (list), `DELETE
  /admin/backups/{filename}` (delete), and `GET /admin/backups/{filename}/download` (streams the
  archive via `huma.StreamResponse` — the one place this app returns a raw binary body through
  huma rather than JSON). Creating a snapshot on demand and configuring the schedule intentionally
  reuse the existing `POST /admin/jobs/backup/run` and `PATCH /admin/settings` endpoints rather
  than duplicating that surface.
- No DB table tracks backup history — `data/backups/` on disk is the source of truth (`ListSnapshots`
  reads the directory), matching how cover images have no DB-backed inventory either. Every
  filename-taking operation (download/delete) routes through `BackupService.ResolvePath`, which
  validates the name against a strict `bookshelf-backup-YYYYMMDDTHHMMSSZ.tar.gz` regex before
  touching the filesystem — the single guard against path traversal on this admin-controlled file
  I/O surface.
- **Restore is a manual, documented ops procedure — there is no in-app restore endpoint.**
  Swapping a live SQLite DB out from under a running server safely (in-flight requests, WAL state)
  isn't worth the risk for a single-admin self-hosted app; stopping the container first is simpler
  and safer:
  1. `docker compose stop bookshelf-backend` (the frontend can stay up; it'll show fetch errors
     until the backend restarts).
  2. Extract the chosen archive on the host: `tar -xzf bookshelf-backup-<ts>.tar.gz -C /tmp/restore`.
  3. Copy the volume's current contents aside as a safety net — it's a named volume, not a bind
     mount: `docker run --rm -v bookshelf-data:/data -v $(pwd)/pre-restore-backup:/backup alpine
     cp -r /data/. /backup/`.
  4. Replace `bookshelf.db` and `covers/` inside the volume with the extracted ones, same
     `docker run -v bookshelf-data:/data ...` pattern as step 3.
  5. `docker compose start bookshelf-backend`.
  6. Verify via `GET /health`, then spot-check book/user counts against expectations in the admin
     dashboard.

## Known gaps

- **`RequireAdmin` is checked per-handler, not as route middleware.** Every admin-only handler in
  `admin.go`/`announcements.go`/`backup.go`/`jobs.go`/`invite_codes.go` (20+ call sites) opens with
  `if err := middleware.RequireAdmin(ctx); err != nil { return nil, adminError(err) }`, copy-pasted
  rather than wired once as huma operation middleware the way `middleware.RateLimit` is (see
  `auth.go` on `/auth/register`'s `Middlewares`). Moving it to middleware was attempted and
  reverted: this package's tests (`admin_test.go` etc.) call handler methods directly
  (`h.getDashboardStats(fakeAuthedCtx(...), ...)`), bypassing `huma.Register`'s middleware chain
  entirely, so route-level enforcement is invisible to them — 9 subtests across 5 files failed
  because the 403/401 they expected no longer fired at that layer. Fixing it properly means
  adopting `huma/v2`'s `humatest` package (register routes on a real test API, issue HTTP requests
  with a JWT header, assert on the response) in place of direct handler calls — a legitimate option
  (already available transitively via the existing `huma/v2` dependency) but a test-architecture
  change across 5 files, not a small cleanup. Left as a deliberate tradeoff: the duplication is a
  maintainability smell, not a live gap (every current admin handler does have the check,
  verified by inspection), so the risk is only a _future_ route shipping without it. Revisit if
  that actually happens, or if `RateLimit`'s wiring ever needs the same kind of route-level test
  coverage this would also unlock.
- **Feature ideas from similar apps.** `apps/bookshelf/TODO.md` records which ideas surfaced while
  comparing bookshelf against other self-hosted community/library-style apps are worth replicating
  given this app's physical-lending scope — multi-provider metadata (Hardcover shipped, see
  `docs/metadata-search.md`), OIDC/SSO, and a staging/review import workflow are in scope;
  multi-format readers/OPDS/Kobo sync are not (would need a content-storage subsystem this app
  doesn't have and isn't meant to have).
- **`Copy` preload gotcha.** `CopyRepository.GetByIDWithAssociations`
  (`internal/repository/gorm/copy_repo.go`) is the only method that preloads both `Book` and
  `Owner` — use it for anything that reads `bookCopy.Book` (e.g. building an email/notification
  body), not a narrower-named sibling method. A prior bug (`LoanWorkflow.OnRequested` using a
  since-removed `GetByIDWithOwner`, which preloaded `Owner` only) silently sent "someone wants to
  borrow your book" emails with a blank book title, because GORM leaves an un-preloaded
  association as its zero value rather than erroring — caught by
  `TestCopyRepository_GetByIDWithAssociations_PreloadsBookAndOwner` in `copy_repo_test.go`.
- **Monthly digest non-goals (intentionally parked).** The digest service
  (`internal/services/digest.go`) sends sequentially with no worker pool, no per-recipient
  delivery ledger, and no daily budget counter. At ~100 members this is fine: even a full send
  fits within any relay's 300/day cap in a single run. If the membership grows significantly,
  add batching then; over-engineering it now would obscure the simple happy path. These three
  non-goals are called out explicitly in `apps/bookshelf/docs/monthly-digest-spec.md`.
  `/auth/register/send-phone-otp` and `/auth/register/verify-phone-otp` are registered, working
  and tested, but nothing calls them: registration is a single email step since the magic-link
  rework (`apps/bookshelf/docs/magic-link-registration-spec.md`), and phone is now a plain
  optional field. They're held against a future real SMS provider rather than deleted — see the
  tech-debt comment on `sendRegisterPhoneOTP` in `internal/handlers/auth.go` for the full removal
  list if that bet doesn't pay off. Two consequences worth knowing: the token
  `verifyRegisterPhoneOTP` mints has no validator any more (`/auth/register` was its only
  consumer), and `User.PhoneVerified` is never set true by anything, which is why
  `phoneOnFileFactor` checks `Phone != ""` instead — matching what `checkPhoneRequirement`
  (`loan_requests.go`) has always actually enforced at borrow time.
- **Deleting a `Copy` orphans its `loan_requests.copy_id` history.** SQLite FK enforcement is off
  (no `PRAGMA foreign_keys=ON`), and that column has no `ON DELETE` action in the migration
  (`internal/db/migrations/000001_init.up.sql`), so `deleteCopy` (`internal/handlers/copies.go`)
  hard-deletes a copy while its past loan requests keep pointing at a now-missing ID. Considered
  low-stakes and left as-is: unlike the equivalent user-deletion gap (fixed — see `deleteUser`'s
  owned-copies/active-loans guard in `internal/handlers/admin.go`), an orphaned loan record is
  inert history, not an active-state problem, and GORM's `Preload` degrades to a zero-value `Copy`
  rather than erroring, so nothing currently breaks in practice. If this needs closing later, scope
  it to an `ON DELETE SET NULL`/`CASCADE` migration on that one FK — not a blanket
  `PRAGMA foreign_keys=ON` in `internal/db/db.go` (would also start enforcing every other
  no-`ON DELETE` FK in the schema, breaking `deleteCopy` outright instead of just leaving stale
  rows) and not a blocking guard on `deleteCopy` (would make any previously-borrowed copy nearly
  impossible to remove).
- **No sweep for orphaned cover files under `data/covers/`.** `maybeDeleteOrphanedBook`
  (`internal/handlers/copies.go`) cleans up a keyless book's cached cover on delete via
  `deleteCachedCover`, but that's the only cleanup path that exists. `refreshBookCover`
  (`internal/services/scheduler.go`) overwriting a `CoverURL` with a freshly re-downloaded
  image (different URL/content → different SHA-256 filename, see `DownloadCover` in
  `internal/services/covers.go`) leaves the old file behind, and nothing scans `data/covers/`
  against live `Book.CoverURL` values to catch stragglers. `BackupService` (`internal/services/backup.go`)
  archives the directory wholesale, so any accumulated orphans also bloat every backup
  snapshot, bounded only by the retention count. Left as-is: this is a personal, self-hosted
  app with a small catalog (dozens–low hundreds of books, each cover capped at 10MiB), so the
  disk-space impact is negligible in practice. If this needs closing later, a scheduled sweep
  job (list every `Book.CoverURL`, diff against `data/covers/`'s contents, delete
  unreferenced files) following the existing `RegisterJob` pattern is the natural fix.

## Release notes and migrations

`nx release` (`.github/workflows/release.yml` on green CI merges to `main`) writes
`CHANGELOG.md` entries from Conventional Commits. Bookshelf uses a custom changelog renderer
(`tools/bookshelf-changelog/renderer.js`, wired in root `nx.json` →
`release.changelog.projectChangelogs.renderer`) that extends Nx's `DefaultChangelogRenderer`.

When a release includes new `internal/db/migrations/*.up.sql` files (detected via
`git diff --diff-filter=A` since the last `bookshelf-backend@*` tag), the renderer injects a
`### Database migrations` subsection into **both** `apps/bookshelf/CHANGELOG.md` and
`apps/bookshelf-backend/CHANGELOG.md` before the Thank You block — default copy:
"automatic on startup; no manual SQL required." Pure helpers and tests live under
`tools/bookshelf-changelog/` (`pnpm nx test bookshelf-changelog`).

No manual CHANGELOG edit is needed for routine migrations. Amend the release entry only when the
default boilerplate is wrong (long-running migration, backup-first, irreversible change) — see
`apps/bookshelf/README.md` § Upgrading and `apps/bookshelf/docs/upgrade-changelog-spec.md` for
wording guidelines.

Migrations run automatically on backend startup (`internal/db/db.go`). `GET /health` exposes
`schema_version` (golang-migrate version) for ops checks on the in-app `/changelog` page.
