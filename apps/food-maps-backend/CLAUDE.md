# CLAUDE.md

Guidance for `apps/food-maps-backend` specifically — see the repo-root `CLAUDE.md` for
cross-cutting conventions (Nx, deployment, release process).

## Go tooling

- Lint config is `.golangci.yaml` at the repo root — note the full "golangci", not "golanci".
  The installed `golangci-lint` is v2, which requires the v2 config schema (`version: "2"`,
  linter settings under `linters.settings`, not bare top-level keys). Verify a config change is
  actually being picked up with `make golangci-verify` (or `golangci-lint run -v`, looking for
  `[config_reader] Used config file ...`) — a silent fallback to defaults is exactly the bug that
  motivated this note.
- `nx run food-maps-backend:lint` depends on `golangci-lint` (see `nx.json` →
  `targetDefaults.lint.dependsOn`), so a plain `nx affected -t lint` genuinely gates on it, not
  just `go vet`/`go fmt`.
- `repository/sqlite`'s `DB`/`Tx` types were named `SQLiteDB`/`SQLiteTx` until root's
  `.golangci.yaml` gained `revive` (flagged as a stuttering name, `sqlite.SQLiteDB`) — see
  `apps/bookshelf-backend/CLAUDE.md`'s Go tooling notes for the full story of that config change,
  which also fixed a `gosec` G112 finding here (`ReadHeaderTimeout` on the `http.Server` in
  `cmd/main.go`) and four `noctx` findings (`Ping`/`Exec` → `PingContext`/`ExecContext`).

## Google Maps list import

`gmaps/` reads shared lists from Google's undocumented `entitylist/getlist`
endpoint (ported from the MIT-licensed `bexelbie/gmaps-list-export`). It errors
rather than returning a partial list, and only calls Google Maps hosts. Places
are matched across link and CSV imports by the `0x…:0x…` ID in Maps URLs
(`locations.cid`).

The `/api/...` routes serve the web app; the older `/locations` CRUD routes are
unused by it. There is no authentication.

## Known gaps

- Nx's version is gated workspace-wide by this app's Go plugin, `@nx-go/nx-go`: its `@nx/devkit`
  range decides the highest usable Nx. It blocked Nx 23 for months (`nx show projects` crashed
  entirely, not just Go targets, under 23.1.0 with nx-go 4.x); nx-go 24.0.0 (devkit `^24`) lifted
  that, and the workspace is now on Nx 24.1.x. Before the next Nx bump, check `npm view
  @nx-go/nx-go dependencies` and pin `nx migrate` to a version inside that range — see root
  `CLAUDE.md`'s "Known gaps".

Dockerized (GHCR) and versioned independently via `nx release` (`release.projects` in root
`nx.json`) — already bootstrapped; every push to `main` versions it automatically.
