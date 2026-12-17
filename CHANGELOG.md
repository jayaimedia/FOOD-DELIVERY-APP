# Changelog

## Unreleased
- Order notifications (not live): bell with a list and ring tone for customer, partner, rider and admin; optional
  alerts when the app is closed (Web Push, new `web-push` library, keys and notices in `push.json` beside the database).
- Payouts report also shows commission at each store's saved rate and the store share (not live).
- Site check every 15 minutes (`.github/workflows/uptime.yml`, starts once pushed) and
  `infrastructure/pull-backup.ps1` to copy the newest backup to a computer.
- Demo site setup (`demo.oorilo.in`, sample data, separate from the live database). On the server but not started: needs the DNS record and password.
- Admin "Payouts": delivered orders by store and rider for a date range, who holds the cash, spreadsheet download (not live).

## 2026-12-17 (third release, live)
- Poster maker in admin (coming soon, we are live, delivery partners, stores): three sizes, own photo, PNG download.
- Partner, rider and admin redesign; admin side menu, search, latest orders, confirm before suspending.
- New OORILO logo, "Recommended for you", star ratings with counts and a way to rate delivered orders.
- Up to four extra photos per dish, shown as a swipeable set. **Database migration** `product_more_images`
  (adds one empty column; applied on the live server after a backup). Nightly backup now includes form messages.
- Dark footer; security, help, report-fraud pages and cookie/content wording.
- Customer redesign, round 2: type scale, offer-free slider, dish and store carousels, slide-in menu,
  floating bottom bar, our own food drawings for missing photos, colours `#104E8B` / `#F3F7FC`.
- UI/UX audit and design proposal for all four portals: `docs/ui-audit/AUDIT.md` (no app code changed).
- Contact, franchise, privacy, terms and refund pages; copyright footer; form messages in admin .
- Demo data for the local test server (`DEMO=1`): 11 stores in 5 towns, 20 customers, 5 riders, 1000 orders.

## 2026-12-17 (second release)
- "Load more" on store, menu and order lists, which stopped at 50 (live).
- Rules for Claude (`CLAUDE.md`): every change is recorded here, in the status notes and in the README.
- Removed the unused Render demo setup.

## 2026-12-17
- New OORILO theme in all portals: blue palette, Plus Jakarta Sans, tagline "Your Town. Everything Delivered."
- Customer portal: illustrated blue header, cuisine tiles, 4:3 store cards, dish drawer, order progress bar,
  profile page (name, saved addresses), animated cart bar (Motion library).
- Photo upload from the phone, veg-only filter, order again.
- Stores open and close by their opening hours.
- Android test app built by GitHub Actions.
- Live on https://oorilo.in with a nightly backup; location picker, nearby stores and live rider map.
