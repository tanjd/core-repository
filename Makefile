MAKEFLAGS += --no-print-directory

.PHONY: help setup setup-ci install-deps install-dev-tools install-goimports install-claude install-rtk install-govulncheck install-pre-commit verify affected new-bot docker-build golangci-verify nx-reset upgrade-nx upgrade-go upgrade-python upgrade-pnpm upgrade-deps check-required-targets prune-devcontainer-cache kill-dev-servers

.DEFAULT_GOAL := help

help: ## Show this help message
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} /^[a-zA-Z_-]+:.*?##/ { printf "\n\033[36m%-16s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) }' $(MAKEFILE_LIST)

##@ Development

setup: install-deps install-pre-commit install-dev-tools install-govulncheck ## Full local dev setup (deps + Playwright + pre-commit + goimports + Claude Code + rtk + govulncheck)

setup-ci: install-deps install-pre-commit install-govulncheck ## CI setup: deps + Playwright + pre-commit + govulncheck, skipping the dev-only Husky/Claude/Cursor tooling that has no business running in CI

install-deps: ## Install workspace deps and Playwright's chromium (needed by CI and local dev alike)
	pnpm install --frozen-lockfile
	pnpm exec playwright install --with-deps chromium

install-pre-commit: ## Install the pre-commit framework via uv (used by Husky locally and `pre-commit run --all-files` in CI)
	uv tool install pre-commit

install-dev-tools: install-goimports install-claude install-rtk ## Install local-only dev tools (goimports for Husky, Claude Code CLI, rtk for Claude/Cursor)

install-goimports: ## Install goimports (used by Husky lint-staged on staged .go files)
	go install golang.org/x/tools/cmd/goimports@latest

install-claude: ## Install the Claude Code CLI (native installer, into ~/.local/bin; dev-only, skipped in CI)
	curl -fsSL --retry 5 --retry-all-errors --retry-delay 5 https://claude.ai/install.sh | bash

install-rtk: ## Install rtk + init Claude/Cursor token-saving hooks
	curl -fsSL --retry 5 --retry-all-errors --retry-delay 5 \
		https://raw.githubusercontent.com/rtk-ai/rtk/master/install.sh | RTK_VERSION=v0.44.1 sh
	mkdir -p $(HOME)/.claude
	rtk init -g --auto-patch
	mkdir -p $(HOME)/.cursor
	rtk init -g --agent cursor --auto-patch

install-govulncheck: ## Install govulncheck (Go vulnerability scanner, used by the govulncheck Nx target)
	go install golang.org/x/vuln/cmd/govulncheck@latest

verify: ## Build, lint, and test every project (full local CI equivalent)
	pnpm nx run-many -t build lint test

affected: ## Lint and test only what changed vs main (what CI actually runs)
	pnpm nx affected -t lint test

nx-reset: ## Clear the Nx cache (use when a target result looks stale)
	pnpm nx reset

kill-dev-servers: ## Kill any locally running `nx serve` dev servers (Next.js, Vite, Go, uv/Python bots) and their child processes
	@bash tools/kill-dev-servers.sh

##@ Telegram Bots

new-bot: ## Scaffold a new bot: make new-bot NAME=my-bot
	@if [ -z "$(NAME)" ]; then echo "Usage: make new-bot NAME=my-bot"; exit 1; fi
	pnpm nx g ./tools/generators/telegram-bot/generators.json:telegram-bot $(NAME)

##@ Docker

docker-build: ## Build an app's Docker image: make docker-build APP=food-maps-backend
	@if [ -z "$(APP)" ]; then echo "Usage: make docker-build APP=<app-name>"; exit 1; fi
	docker build -f apps/$(APP)/Dockerfile -t $(APP) .

##@ Go

golangci-verify: ## Confirm golangci-lint actually loaded .golangci.yaml (not silently defaulting)
	cd apps/food-maps-backend && golangci-lint run -v 2>&1 | grep "Used config file"

##@ Maintenance

upgrade-nx: ## Upgrade the monorepo's Nx version
	npx nx migrate latest
	npx nx migrate --run-migrations

upgrade-go: ## Upgrade Go module dependencies for every project tagged lang:go (go get -u + go mod tidy)
	pnpm nx run-many -t update-deps --projects=tag:lang:go

upgrade-python: ## Upgrade Python dependencies for every project tagged lang:python (uv lock --upgrade + uv sync)
	pnpm nx run-many -t update-deps --projects=tag:lang:python

upgrade-pnpm: ## Upgrade pnpm workspace dependencies to their latest versions
	pnpm update -r --latest

upgrade-deps: upgrade-go upgrade-python upgrade-pnpm ## Upgrade Go, Python, and pnpm deps across the workspace (manual/on-demand — Dependabot already runs this weekly); run `make verify` after and review the diff before committing

check-required-targets: ## Verify every Go/Python project (by go.mod/pyproject.toml) is tagged lang:go/lang:python and defines update-deps
	@bash tools/check-required-targets.sh

prune-devcontainer-cache: ## Reclaim disk from stale entries in the persistent devcontainer caches (pnpm store, Go build cache, old Playwright browser versions)
	pnpm store prune
	go clean -cache
	@browsers_dir="$${PLAYWRIGHT_BROWSERS_PATH:-$$HOME/.cache/ms-playwright}"; \
	keep=$$(pnpm exec playwright install chromium --dry-run 2>/dev/null | grep 'Install location:' | awk '{print $$NF}' | xargs -n1 basename); \
	for dir in "$$browsers_dir"/*/; do \
		[ -d "$$dir" ] || continue; \
		name=$$(basename "$$dir"); \
		if ! printf '%s\n' "$$keep" | grep -qxF "$$name"; then \
			echo "Removing stale Playwright browser: $$name"; \
			rm -rf "$$dir"; \
		fi; \
	done
