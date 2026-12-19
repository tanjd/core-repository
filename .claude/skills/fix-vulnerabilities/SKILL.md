---
name: fix-vulnerabilities
description: Check the whole monorepo for dependency vulnerabilities (pnpm, Go, Python/uv, GitHub Dependabot alerts) and fix them. Load this when asked to check, audit or fix vulnerabilities, CVEs, GHSAs or security alerts. Dependabot PRs are off in this repo, so this is how they get fixed.
---

# Check and fix vulnerabilities

## 1. Scan all four sources

No single source is complete, so run every one, even if an earlier one is clean.
They are independent; run them in parallel. Run from the repo root.

```bash
# GitHub alerts
gh api 'repos/{owner}/{repo}/dependabot/alerts?state=open&per_page=100' --paginate \
  --jq '.[] | [.number, .security_advisory.severity, .dependency.package.name,
    .dependency.manifest_path, .security_vulnerability.first_patched_version.identifier] | @tsv'

# Node
pnpm audit

# Go: every module
for d in $(git ls-files '*go.mod' | xargs -n1 dirname); do
  echo "== $d"; (cd "$d" && govulncheck ./...)
done

# Python: every uv project, including libs/
for d in $(git ls-files '*uv.lock' | xargs -n1 dirname); do
  echo "== $d"; (cd "$d" && uv audit --frozen)
done
```

Call a scanner clean only if it ran to completion. A network or registry error
is "not checked", so report it that way.

Alerts and `pnpm audit` can disagree: alerts also read the versions declared in
`package.json`, while `pnpm audit` reads what the lockfile resolved. An alert
with a clean audit usually means the declared version needs raising.

## 2. Fix

Make the smallest upgrade that reaches the patched version. Don't run
`make upgrade-deps`, which upgrades everything.

- **Node, direct dependency**: raise the version in the `package.json` that
  declares it, keeping its pinning style, then `pnpm install`.
- **Node, transitive**: prefer raising the direct parent. Otherwise add an entry
  under `overrides` in `pnpm-workspace.yaml`, with a comment naming the GHSA and
  when the override can be dropped. Check whether an existing override is now
  stale or is itself holding the vulnerable version.
- **Go module**: in that module, `go get <module>@<version> && go mod tidy`.
- **Go standard library or toolchain**: follow the
  `upgrade-devcontainer-toolchain` skill.
- **Python**: in that project, `uv lock --upgrade-package <name>==<version> && uv sync`.
  A change in `libs/telegram-bot-shared` also needs `uv lock` in each app that
  depends on it.

Ask before a major version bump, or if the only fix is to ignore an advisory.

## 3. Verify

Rerun the scanners from step 1, then:

```bash
pnpm nx affected -t lint test e2e
```

`lint` runs `govulncheck` for Go apps and caches it. Add `--skip-nx-cache` so an
old cached pass doesn't hide a new advisory.

## 4. Report

List what was fixed (package, old and new version, advisory), what has no fix
yet, and any scanner that didn't run. GitHub closes alerts only after the fix
is on `main`.

Commit and open a PR only if asked, using the `commit` and `create-pr` skills.
A fix that must ship in a released image needs a `fix(<project>)` title naming
each affected project, or `nx release` publishes nothing.
