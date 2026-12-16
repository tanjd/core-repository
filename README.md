# Core Repository

An Nx monorepo (TypeScript/Next.js + Go + Python/uv), managed with pnpm and
developed inside a devcontainer for a consistent environment across
contributors. Long-term home for side projects, starting with Telegram bots.

## 🛠 Tech Stack

- **Build System**: [Nx](https://nx.dev/) 24
- **Package Manager**: [pnpm](https://pnpm.io/) (pinned via
  `.devcontainer/devcontainer.json`, no `packageManager` field in
  `package.json`)
- **Languages & Frameworks**:
  - Python 3.15 (uv + Ruff)
  - Go 1.27 (huma APIs on SQLite, cgo)
  - Next.js, and React on Vite
- **Development Environment**: DevContainers
- **CI/CD**: GitHub Actions (`ci.yml` on every push/PR to `main`,
  `release.yml` on push to `main` for versioning, `publish.yml` on release
  for image publishing)

## 📁 Projects

| Project                                           | What it is                                                                   | Stack            |
| ------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------- |
| [`rifugio-alerter`](apps/rifugio-alerter)         | Telegram bot that alerts when a night opens at an Alta Via 1 (Dolomites) hut | Python           |
| [`index-watch`](apps/index-watch)                 | Telegram bot tracking stock index drawdowns                                  | Python           |
| [`table-talks`](apps/table-talks)                 | Telegram bot dealing conversation-starter cards                              | Python           |
| [`otobr-buddy`](apps/otobr-buddy)                 | Telegram bot for one-to-one Bible reading partnerships                       | Python           |
| [`bookshelf`](apps/bookshelf)                     | Community book-lending app                                                   | Next.js          |
| [`bookshelf-backend`](apps/bookshelf-backend)     | API for `bookshelf`                                                          | Go               |
| [`bookshelf-bot`](apps/bookshelf-bot)             | Links a Telegram account to `bookshelf` for notifications                    | Python           |
| [`ledger-lens`](apps/ledger-lens)                 | Portfolio analysis dashboard                                                 | Next.js          |
| [`ledger-lens-backend`](apps/ledger-lens-backend) | Portfolio CSV ingestion and analysis API                                     | Python (FastAPI) |
| [`food-maps`](apps/food-maps)                     | Browse saved places by country and city (early stage)                        | Next.js          |
| [`food-maps-backend`](apps/food-maps-backend)     | API for `food-maps`                                                          | Go               |
| [`jeddy-tan`](apps/jeddy-tan)                     | Personal portfolio site                                                      | React + Vite     |

Alongside them:

- `apps/bookshelf-e2e`, `apps/food-maps-e2e`: Playwright end-to-end tests
- `libs/food-maps-data`: shared TypeScript lib
- `libs/telegram-bot-shared`: shared Python lib for the bots
- `tools/generators/telegram-bot`: Nx generator for scaffolding new bots

## 🚀 Getting Started

### Prerequisites

1. [Docker](https://www.docker.com/get-started)
2. [VS Code](https://code.visualstudio.com/)
3. [VS Code Remote - Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)

### Development Setup

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd core-repository
   ```

2. Open in VS Code:

   ```bash
   code .
   ```

3. When prompted, click "Reopen in Container" or:
   - Press `F1`
   - Type "Reopen in Container"
   - Press Enter

4. The DevContainer will automatically install all required tools (Node.js,
   Python, Go, Docker-in-Docker, GitHub CLI, etc.) and run `make setup`.

### Development Commands

Prefer the `make` targets below over raw `pnpm nx` invocations — run
`make help` for the full, current list.

```bash
make setup      # full local dev: deps, Playwright chromium, pre-commit, govulncheck, goimports, Claude Code, rtk
make setup-ci   # what the devcontainer's post-create runs under CI (skips the dev-only goimports, Claude Code and rtk)
make verify     # nx run-many -t build lint test (full local check)
make affected   # nx affected -t lint test (what CI actually runs)
make nx-reset   # pnpm nx reset, when a cached result looks stale
make new-bot NAME=foo                   # scaffold a new Telegram bot
make docker-build APP=food-maps-backend # docker build -f apps/<app>/Dockerfile .
make golangci-verify                    # confirm .golangci.yaml is actually being loaded
```

For anything not covered by a `make` target, use Nx directly:

```bash
pnpm nx show projects          # list all projects
pnpm nx <target> <project>     # e.g. pnpm nx test food-maps-backend
```

Git commits run Husky (`.husky/pre-commit`): lint-staged (ESLint + oxfmt /
`gofmt` + `goimports` on staged files), the Python `pre-commit` framework's
generic sanity checks, `pnpm nx affected -t lint test e2e`, and a check that
every Go and Python project has its `update-deps` target, so failures surface
locally before a push.

## 🧱 Project Management

### Adding New Projects

#### Python Project (Telegram Bot)

```bash
make new-bot NAME=my-new-bot
```

Scaffolds `apps/<bot-name>/` with a `python-telegram-bot` skeleton, `Dockerfile`,
`.env.example`, `README.md`, and Nx targets that shell out to `uv`.

#### Go Project

```bash
pnpm nx g @nx-go/nx-go:project my-new-go-project
```

#### Next.js Project

```bash
pnpm nx g @nx/next:app my-new-next-app
```

### Running Projects

```bash
pnpm nx <target> <project>
# Example: pnpm nx test food-maps-backend
```

## 🚢 Deployment

Deployable apps own a `Dockerfile` under `apps/<name>/`, built with the repo
root as build context. An app opts in by declaring empty
`docker-build`/`docker-push` targets in its `project.json`; the shared
`docker buildx build` command lives once in `nx.json`'s `targetDefaults`.
Every app in the table above is dockerized except `food-maps` and `jeddy-tan`
(which deploys through Cloudflare Pages).

- `ci.yml` runs `nx affected -t docker-build` (build-only) on every push/PR
  to `main`.
- `release.yml` runs `nx release --skip-publish` on push to `main`, computing
  each affected project's next version from Conventional Commits and cutting
  a GitHub Release (versioning only, no image push).
- `publish.yml` reacts to that release, checks out the released tag, and
  runs `nx run <project>:docker-push`, tagging `latest`, the commit SHA, and
  the released `v<semver>`, pushed to `ghcr.io/tanjd/<app-name>`.

See the
[`release-and-deployment` skill](.claude/skills/release-and-deployment/SKILL.md)
for the full versioning/publishing pipeline, including the PAT-based
anti-recursion workaround.

## 🛠 DevContainer Features

- 🐍 Python 3.15 with uv
- 🟦 Node.js 26 with pnpm
- 🔷 Go 1.27 with golangci-lint
- 🐳 Docker-in-Docker with buildx
- 🔧 Pre-configured VS Code extensions (Ruff, oxc, Go, even-better-toml, …)
- 🐚 ZSH with helpful plugins, shell history, GitHub CLI

## 🤝 Contributing

1. Create a new branch for your feature
2. Make your changes
3. Run `make verify` (or at minimum `make affected`)
4. Submit a pull request — CI runs `nx affected` for `lint`,
   `test`, `e2e` and `docker-build` against `main`

## 📚 Additional Resources

- [Nx Documentation](https://nx.dev/getting-started/intro)
- [DevContainers Documentation](https://code.visualstudio.com/docs/remote/containers)
- [uv Documentation](https://docs.astral.sh/uv/)
- [Go Documentation](https://golang.org/doc/)

See `CLAUDE.md` for the full, detailed reference (Nx conventions, per-language
setup, deployment internals, known gaps).
