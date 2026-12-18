# CLAUDE.md

Guidance for `apps/rifugio-alerter` specifically — see the repo-root `CLAUDE.md` for cross-cutting
conventions (Nx, Python/uv tooling, deployment, release process).

Telegram bot that watches specific Alta Via 1 (Dolomites) hut/night pairs and pings when a night
opens up. Scaffolded via `make new-bot`; uses `python-telegram-bot[job-queue]` for the scheduler.

- **No central booking system** exists for AV1 huts: each hut has its own calendar, request form,
  or email/phone only. One _provider_ adapter per booking system lives in
  `src/rifugio_alerter/providers/` (interface + registry in `base.py`; register with `@register("name")`).
  `/watch <provider> <date> <party> <url> <hut name>` selects the adapter by name.
- Adapters return `Availability(available: bool | None)`. `None` = unknown (error / page changed)
  and **never** overwrites the stored status — a flaky scraper must not fake an "opened" alert.
- `checker.run_check` alerts on transitions only (full/unknown/never-seen → available) and sends
  one "checks keep failing" warning after `FAILURE_ALERT_THRESHOLD` consecutive unknowns.
- Tests use scripted fake providers and saved HTML/JSON fixtures; never hit live hut sites in tests.
- Email/phone-only huts can't be automated.

## Bot UX

- `/watch` with no args starts a `ConversationHandler` (hut buttons from `presets.PRESETS` → typed
  date, parsed by `inputs.parse_date` → party-size buttons); `/watch <hut> <date> <party>` adds
  directly. Either way `bot._add_watch` runs the first check immediately, so the confirmation shows
  the current status (and an alert fires if it's already open). A new hut in `presets.py` appears
  in the picker automatically.
- `/unwatch` with no args shows one button per watch (`rm:<id>` callbacks, plain stateless
  handlers in `on_button`, scoped to the chat); `/unwatch <id>` still works. The alert's
  "Stop watching" button uses `unwatch:<id>`.
- Telegram handler/job errors go through `bot.on_error` (network blips = one warning line).
- Handler tests drive the functions with fake update/context objects (`tests/test_wizard.py`).

## Scraper health, rate limits, access

- **Self-tests** (`Provider.selftest`, per adapter) check the site's _structure_, not whether
  nights are free: BookingSüdtirol (rooms list non-empty, availabilities shape, only known `rule`
  values), Bukly (`data-page` calendar keys), Lagazuoi (one day cell per day of the month), Planyo (JSONP list with `av` entries). A
  sold-out hut is healthy; a changed page/API is not. `selftest.run_selftest` alerts after
  `FAILS_BEFORE_ALERT` consecutive failures (once), and again on recovery; state lives in the
  `provider_health` table, keyed `<provider spec> <host>`. The `selftest_all` job runs hourly
  (`SELFTEST_INTERVAL_MINUTES`) and probes every watched site **plus every `PRESETS` hut**, watched or not (so an off-season break is caught early); watchers hear about their own sites, `ADMIN_CHAT_IDS` hear about all of them, and with no admins an unwatched hut is only logged. `/health` shows only the caller's watched sites. Run it by hand against every preset hut with
  `pnpm nx run rifugio-alerter:selftest` (live network - not part of `nx test`).
- When a new adapter is added it must implement `selftest`, with a test that feeds it a broken page.
- **Manual checks are throttled** per chat (`MANUAL_CHECK_COOLDOWN_SECONDS`, `ratelimit.Cooldown`)
  for `/check`, 🔄 Check now, and 🩺 Run self-test; they only touch the caller's own watches and
  skip watches checked within the cooldown. Max `MAX_WATCHES_PER_CHAT` watches per chat.
- **Access:** `ADMIN_CHAT_IDS` empty = open to everyone (each chat still only sees its own
  watches). When set, non-admins get a "private bot" reply to `/start` showing their chat ID (so a
  friend can send it to the owner) and everything else is ignored and logged; the `/` menu shows
  only `/start` to them (`_post_init` scopes the full menu to each admin chat).

## Providers (verified against live sites, Dec 2026)

Spec = `<adapter>[:arg...]`, resolved by `providers/base.get_provider`; known huts are in
`presets.py` (`/watch <hut> <date> <party>`).

- `bsuedtirol:<property_id>[:split]` — BookingSüdtirol public JSON API
  (`api.widgets.bookingsuedtirol.com/v6/properties/<id>/availabilities`). Used by Fanes (13308),
  Lavarella (13004, `split`), Pederü (10716), Fodara Vedla (12869; has private rooms, so no `split`). Only `rule == "departure_possible"` is bookable —
  `minimum_stay_not_fulfilled` entries are listed too. `split` sends each guest as their own room
  (`[[18],[18]]`), which Lavarella's dorm needs (it changes the result). Find a new hut's id by
  loading its page in a browser and watching network calls for `properties/<id>`.
- `bukly` — `<hut>.bukly.com/booking?freeSearch=1&rooms=<party>&checkin=&checkout=` embeds
  Inertia props in `<script data-page="app">`; a night is bookable iff its date is in
  `bookingEngine.calendarMinPrices.prices` (minus `calendarRestrictions.checkinRestricted`).
  `rooms` is the guest count. Used by Scotoni and Col Gallina. Host is taken from the watch URL
  and must end in `.bukly.com`.
- `lagazuoi` — scrapes the server-rendered month calendar (`td.libero` / `td.chiuso`, beds from
  the day modal, must cover the party). Month navigation reads the base page's `prm` and
  header month instead of hardcoding the index scheme.
- `planyo:<site_id>` — Planyo booking calendar (Biella, `planyo:67368`). The UI is one calendar per
  room, but `planyo.com/fetch-sch.php?id=<site>&is_day=1&start&end` (JSONP) returns every room in one
  call: per room per night `av` = free beds (0 when full/closed/unreleased). Available iff beds
  summed over all rooms >= party (the party may be split across rooms). Find a site's id in the
  `calendar=` param of its booking URL. Self-test: feed is a JSONP list with `av` entries.
- "Full", "closed" and "not yet released" are indistinguishable on all of these sites — all
  report `available=False`. Fixtures in `tests/fixtures/` are trimmed real responses.
