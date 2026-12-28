## 1.3.4 (2026-12-28)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.3.3 (2026-12-15)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.3.2 (2026-12-10)

### 🩹 Fixes

- upgrade devcontainer toolchain and patch dependency vulnerabilities ([#271](https://github.com/tanjd/core-repository/pull/271))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 1.3.1 (2026-10-12)

### 🩹 Fixes

- **ledger-lens-backend:** annotate naive datetimes as NaiveDatetime ([#197](https://github.com/tanjd/core-repository/pull/197))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 1.3.0 (2026-09-15)

### 🚀 Features

- add per-language dependency upgrade tooling ([#158](https://github.com/tanjd/core-repository/pull/158))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 1.2.5 (2026-09-04)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.2.4 (2026-08-26)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.2.3 (2026-08-19)

### 🚀 Features

- **otobr-buddy:** migrate app into monorepo, stop bot-token log leak ([#48](https://github.com/tanjd/core-repository/pull/48))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 1.2.2 (2026-08-19)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.2.1 (2026-08-17)

### 🩹 Fixes

- **index-watch:** honor DB_PATH env var for the SQLite file location ([#32](https://github.com/tanjd/core-repository/pull/32))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 1.2.0 (2026-08-16)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

## 1.1.0 (2026-07-31)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

# 1.0.0 (2026-07-30)

### 🚀 Features

- ⚠️ **index-watch:** add per-subscriber alerts, digests, and recovery notices ([#21](https://github.com/tanjd/core-repository/pull/21))

### ⚠️ Breaking Changes

- **index-watch:** add per-subscriber alerts, digests, and recovery notices ([#21](https://github.com/tanjd/core-repository/pull/21))
  alert_state's schema is now keyed by chat_id (was
  symbol+threshold only), and AlertState's methods gained a leading chat_id
  parameter. The schema migration runs automatically in init_db() on next
  startup; it may cause one duplicate alert per already-triggered threshold
  as a one-time side effect (no manual DB step required).
  Claude-Session: https://claude.ai/code/session_015MuauJJ1vrva2EdABJN1Q9

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.2.0 (2026-07-30)

### 🚀 Features

- **index-watch:** add MSCI World index and configurable history years ([#20](https://github.com/tanjd/core-repository/pull/20))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.1.1 (2026-07-30)

This was a version bump only for index-watch to align it with other projects, there were no code changes.

# CHANGELOG

<!-- carried over from the standalone tanjd/index-watch repo (pre-migration history, python-semantic-release format) -->

## v1.3.0 (2026-03-04)

### Features

- **bot**: Add admin-only /clearcache command ([#2](https://github.com/tanjd/index-watch/pull/2),
  [`4fe3c87`](https://github.com/tanjd/index-watch/commit/4fe3c8702391819850fd5f7e0bee7ecc38daaa34))

## v1.2.0 (2026-02-19)

### Features

- Add rate limiting, enhanced caching, and graceful degradation
  ([`20f2602`](https://github.com/tanjd/index-watch/commit/20f26022baf3d8a90f3f3af51df398968ae67a69))

## v1.1.0 (2026-02-17)

### Features

- Add database-backed subscriber management
  ([`7af564f`](https://github.com/tanjd/index-watch/commit/7af564f9ef22e8a6871762e423b5eed7fcfb1031))

## v1.0.1 (2026-02-16)

### Bug Fixes

- **docker**: Remove data copy, fix entrypoint and drop healthcheck
  ([`0107307`](https://github.com/tanjd/index-watch/commit/0107307994fbf1ea622c8b72499aba03b4190e6e))

## v1.0.0 (2026-02-16)

- Initial Release

<!-- nx release entries continue below this line -->
