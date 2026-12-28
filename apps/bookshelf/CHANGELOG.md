## 0.45.4 (2026-12-28)

### 🩹 Fixes

- **bookshelf-backend:** tighten session auth and contact redaction ([#311](https://github.com/tanjd/core-repository/pull/311))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.45.3 (2026-12-15)

This was a version bump only for bookshelf to align it with other projects, there were no code changes.

## 0.45.2 (2026-12-14)

### 🩹 Fixes

- **bookshelf:** harden cover handling, rate limiting, JWT parsing and session storage ([#274](https://github.com/tanjd/core-repository/pull/274))

### 🔥 Performance

- **bookshelf,ledger-lens,food-maps:** build with Turbopack ([#273](https://github.com/tanjd/core-repository/pull/273))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.45.1 (2026-12-10)

### 🩹 Fixes

- upgrade devcontainer toolchain and patch dependency vulnerabilities ([#271](https://github.com/tanjd/core-repository/pull/271))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.45.0 (2026-10-12)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** add "To Read" bookmark feature ([#198](https://github.com/tanjd/core-repository/pull/198))

### 🩹 Fixes

- **ledger-lens-backend:** annotate naive datetimes as NaiveDatetime ([#197](https://github.com/tanjd/core-repository/pull/197))

### Database migrations

Includes migration **000023** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.44.0 (2026-09-15)

### 🚀 Features

- add per-language dependency upgrade tooling ([#158](https://github.com/tanjd/core-repository/pull/158))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.43.3 (2026-09-11)

### 🩹 Fixes

- resolve known dependency vulnerabilities across the workspace ([#123](https://github.com/tanjd/core-repository/pull/123))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.43.2 (2026-09-08)

### 🩹 Fixes

- **bookshelf:** render fallback cover for authors with no covers ([#122](https://github.com/tanjd/core-repository/pull/122))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.43.1 (2026-09-08)

### 🩹 Fixes

- **bookshelf-backend,bookshelf:** normalize punctuation in search matching ([#121](https://github.com/tanjd/core-repository/pull/121))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.43.0 (2026-09-08)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** improve author tooling ([#120](https://github.com/tanjd/core-repository/pull/120))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.42.0 (2026-09-07)

### 🚀 Features

- **bookshelf,bookshelf-backend:** add cover thumbnails, search, and toggle icons to the Authors view ([#119](https://github.com/tanjd/core-repository/pull/119))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.41.0 (2026-09-07)

### 🚀 Features

- **bookshelf,bookshelf-backend:** add author view for browsing books by author ([#118](https://github.com/tanjd/core-repository/pull/118))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.40.3 (2026-09-07)

### 🚀 Features

- **bookshelf-backend:** include Hardcover in cover/description backfill ([#116](https://github.com/tanjd/core-repository/pull/116), [#115](https://github.com/tanjd/core-repository/issues/115))

### 🩹 Fixes

- **bookshelf,bookshelf-backend:** fix catalog pagination and harden API caching ([#117](https://github.com/tanjd/core-repository/pull/117))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.40.2 (2026-09-07)

### 🚀 Features

- **bookshelf-backend:** add Hardcover metadata provider ([#115](https://github.com/tanjd/core-repository/pull/115))

### Database migrations

Includes migration **000022** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.40.1 (2026-09-04)

### 🩹 Fixes

- **bookshelf,bookshelf-backend:** respect notification channel prefs in monthly digest ([#112](https://github.com/tanjd/core-repository/pull/112))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.40.0 (2026-09-04)

### 🚀 Features

- **bookshelf,bookshelf-backend:** add top contributors stat to admin dashboard ([#111](https://github.com/tanjd/core-repository/pull/111), [#109](https://github.com/tanjd/core-repository/issues/109))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.39.1 (2026-09-04)

### 🩹 Fixes

- **bookshelf:** reduce notification poll interval to 60s ([#110](https://github.com/tanjd/core-repository/pull/110))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.39.0 (2026-09-04)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-bot:** add Telegram bot integration ([#109](https://github.com/tanjd/core-repository/pull/109))

### Database migrations

Includes migration **000020**, **000021** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.38.1 (2026-09-02)

### 🩹 Fixes

- **bookshelf:** truncate admin dashboard stat card labels ([#103](https://github.com/tanjd/core-repository/pull/103))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.38.0 (2026-09-02)

### 🚀 Features

- **bookshelf,bookshelf-backend:** add sort option to admin users list ([#101](https://github.com/tanjd/core-repository/pull/101))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.37.0 (2026-09-02)

### 🚀 Features

- **bookshelf,bookshelf-backend:** expand digest email, fix LCP ([#100](https://github.com/tanjd/core-repository/pull/100))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.36.0 (2026-09-01)

### 🚀 Features

- **bookshelf,bookshelf-backend:** rework My Books list and bulk actions ([#99](https://github.com/tanjd/core-repository/pull/99))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.35.1 (2026-09-01)

### 🩹 Fixes

- **bookshelf:** stale-request guards, resend cooldown, and UX fixes ([#98](https://github.com/tanjd/core-repository/pull/98))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.35.0 (2026-08-31)

### 🚀 Features

- **bookshelf:** replace hardcoded +65 phone prefix with country picker ([#97](https://github.com/tanjd/core-repository/pull/97))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.34.0 (2026-08-30)

### 🚀 Features

- **bookshelf:** replace my-requests with unified loans page ([#96](https://github.com/tanjd/core-repository/pull/96))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.33.0 (2026-08-30)

### 🚀 Features

- **bookshelf,bookshelf-backend:** improve admin UX and invite-link discoverability ([#93](https://github.com/tanjd/core-repository/pull/93))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.32.0 (2026-08-30)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** redesign admin UX ([#92](https://github.com/tanjd/core-repository/pull/92))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.31.0 (2026-08-30)

### 🚀 Features

- **bookshelf:** add live confirm-password match indicator ([#87](https://github.com/tanjd/core-repository/pull/87), [#90](https://github.com/tanjd/core-repository/issues/90))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.30.0 (2026-08-30)

### 🚀 Features

- **bookshelf:** add 30s resend cooldown to registration verify step ([#89](https://github.com/tanjd/core-repository/pull/89))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.29.0 (2026-08-29)

### 🚀 Features

- **bookshelf:** add show/hide toggle to all password fields ([#88](https://github.com/tanjd/core-repository/pull/88))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.28.0 (2026-08-29)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** add invite-code registration ([#85](https://github.com/tanjd/core-repository/pull/85))

### Database migrations

Includes migration **000017**, **000018**, **000019** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.27.0 (2026-08-29)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** add monthly digest ([#84](https://github.com/tanjd/core-repository/pull/84))

### Database migrations

Includes migration **000016** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.26.0 (2026-08-28)

### 🚀 Features

- **bookshelf:** add book recommendations ([#82](https://github.com/tanjd/core-repository/pull/82))

### Database migrations

Includes migration **000015** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.25.0 (2026-08-27)

### 🚀 Features

- **bookshelf:** redesign changelog page into component based layout ([#81](https://github.com/tanjd/core-repository/pull/81))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.24.0 (2026-08-26)

### 🚀 Features

- **bookshelf:** require expected return date on every loan ([#80](https://github.com/tanjd/core-repository/pull/80))

### Database migrations

Includes migration **000014** — automatic on startup; no manual SQL required.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.23.0 (2026-08-26)

### 🚀 Features

- **bookshelf:** add changelog UX, upgrade notices, and self-host docs ([#79](https://github.com/tanjd/core-repository/pull/79))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.22.1 (2026-08-26)

### 🩹 Fixes

- **bookshelf:** preserve catalog page/filters across book navigation ([#78](https://github.com/tanjd/core-repository/pull/78))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.22.0 (2026-08-25)

### 🚀 Features

- **bookshelf:** redesign book detail page with ranked hero copy CTA ([#77](https://github.com/tanjd/core-repository/pull/77))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.21.0 (2026-08-25)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** surface community reading activity on books ([#75](https://github.com/tanjd/core-repository/pull/75))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.20.0 (2026-08-24)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** add contact note field and surface Telegram/WhatsApp in loan requests ([#72](https://github.com/tanjd/core-repository/pull/72))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.19.1 (2026-08-24)

### 🩹 Fixes

- **bookshelf,bookshelf-backend,bookshelf-e2e:** loan request UX fixes ([#71](https://github.com/tanjd/core-repository/pull/71))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.19.0 (2026-08-24)

### 🚀 Features

- **bookshelf:** expose registration-prune interval in admin jobs UI ([#70](https://github.com/tanjd/core-repository/pull/70))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.18.0 (2026-08-24)

### 🚀 Features

- **bookshelf-backend,bookshelf:** send registration approval and welcome emails ([#69](https://github.com/tanjd/core-repository/pull/69))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.17.3 (2026-08-24)

### 🩹 Fixes

- **bookshelf:** fix catalog cover sizing and back-navigation paging ([#67](https://github.com/tanjd/core-repository/pull/67))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.17.2 (2026-08-22)

### 🩹 Fixes

- **bookshelf,bookshelf-backend:** surface per-book results for cover-backfill job ([#66](https://github.com/tanjd/core-repository/pull/66))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.17.1 (2026-08-22)

### 🩹 Fixes

- **bookshelf,bookshelf-backend:** backfill book covers/descriptions and add My Books sort/filter ([#65](https://github.com/tanjd/core-repository/pull/65))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.17.0 (2026-08-22)

### 🚀 Features

- **bookshelf,bookshelf-backend:** cross-edition description backfill ([#64](https://github.com/tanjd/core-repository/pull/64))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.16.0 (2026-08-21)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** magic-link registration ([#63](https://github.com/tanjd/core-repository/pull/63))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.15.0 (2026-08-21)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** add fuzzy title/author match to book import ([#61](https://github.com/tanjd/core-repository/pull/61))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.14.0 (2026-08-21)

### 🚀 Features

- **bookshelf,bookshelf-e2e:** redesign mobile nav, cover-load fallback ([#60](https://github.com/tanjd/core-repository/pull/60))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.13.0 (2026-08-20)

### 🚀 Features

- **bookshelf,bookshelf-backend:** catalog UX polish + My Books search ([#59](https://github.com/tanjd/core-repository/pull/59))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.12.0 (2026-08-20)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** export and import books ([#58](https://github.com/tanjd/core-repository/pull/58))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.11.0 (2026-08-20)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** require phone at registration when community demands it ([#57](https://github.com/tanjd/core-repository/pull/57))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.10.0 (2026-08-20)

### 🚀 Features

- **bookshelf,bookshelf-backend,bookshelf-e2e:** magic-link auth, book cover fallback ([#55](https://github.com/tanjd/core-repository/pull/55))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.9.0 (2026-08-20)

### 🚀 Features

- **bookshelf,bookshelf-e2e:** landing page for logged-out visitors, e2e against real servers ([#54](https://github.com/tanjd/core-repository/pull/54))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.8.0 (2026-08-19)

### 🚀 Features

- **bookshelf,bookshelf-backend:** ISBN barcode scanning to sharing flow ([#53](https://github.com/tanjd/core-repository/pull/53))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.7.0 (2026-08-19)

### 🚀 Features

- **bookshelf:** add wishlist request anonymity
- **bookshelf:** add password reset flow
- **bookshelf:** add contact preferences and loan return tracking
- **bookshelf:** add registration pending-approval notifications
- **bookshelf:** add automatic backups and refresh admin console

Manually versioned: PR [#50](https://github.com/tanjd/core-repository/pull/50) squash-merged with
the non-conventional title "Add password reset, contact prefs, loan-return tracking, and backups",
so nx release's conventional-commits detection silently skipped this project despite the five
`feat` commits above shipping in it. See `.github/workflows/pr-title.yml`.

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.6.0 (2026-08-19)

### 🚀 Features

- **bookshelf:** add wishlist board with catalog auto-fulfillment ([#49](https://github.com/tanjd/core-repository/pull/49))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.5.1 (2026-08-19)

This was a version bump only for bookshelf to align it with other projects, there were no code changes.

## 0.5.0 (2026-08-19)

### 🚀 Features

- **bookshelf:** add admin-authored announcements with notification panel redesign ([#47](https://github.com/tanjd/core-repository/pull/47))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.4.2 (2026-08-18)

### 🩹 Fixes

- **bookshelf:** harden backend, fix admin UI and notification bugs ([#46](https://github.com/tanjd/core-repository/pull/46))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.4.1 (2026-08-18)

### 🩹 Fixes

- **bookshelf:** close SMTP injection, setup race, missing headers ([#45](https://github.com/tanjd/core-repository/pull/45))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.4.0 (2026-08-18)

### 🚀 Features

- **bookshelf:** verify email and phone before registration completes ([#43](https://github.com/tanjd/core-repository/pull/43))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.3.1 (2026-08-18)

### 🩹 Fixes

- **bookshelf:** close session-revocation gap, harden login and password rules ([#40](https://github.com/tanjd/core-repository/pull/40))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.3.0 (2026-08-18)

### 🚀 Features

- **bookshelf:** gate registration behind admin approval, fix audit findings ([#39](https://github.com/tanjd/core-repository/pull/39))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.2.1 (2026-08-17)

### 🩹 Fixes

- **docker:** serve standalone Next.js static assets from the correct path ([#34](https://github.com/tanjd/core-repository/pull/34))

### ❤️ Thank You

- Jeddy Tan @tanjd

## 0.2.0 (2026-08-16)

### 🚀 Features

- migrate bookshelf into the monorepo ([#30](https://github.com/tanjd/core-repository/pull/30))

### ❤️ Thank You

- Jeddy Tan @tanjd
