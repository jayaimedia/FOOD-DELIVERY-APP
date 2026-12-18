# Changelog

## Unreleased

## 2026-12-18 (eighteenth release, live)
- Notification bell at the top right, beside Cart, for visitors who are not signed in too. It
  opens sign-in. Signed-in users already had the bell. On phones the bell panel now opens below the
  delivery line instead of covering it.

## 2026-12-18 (seventeenth release, live)
- New welcome screen for the phone app: when the app opens and nobody is signed in, it shows a
  moving seaside scene (sun, waves, floating seafood, groceries and dishes) with Sign in, Create account and
  "Look around first". It does not show on the website in a normal browser. Add `?app=1` to the address to try it.
  Looking around hides it until the app is opened again.

## 2026-12-18 (sixteenth release, live)
- The "Sign in" button at the top right is removed for visitors who are not signed in. They sign
  in from the menu, or when they add to cart. Signed-in users still see My orders and Profile.

## 2026-12-18 (fifteenth release, live)
- Phone top bar changed: the floating bottom bar is gone. The top now has My orders and the
  menu (three lines) on the left, the logo, and Cart with its count on the right. The delivery place sits on
  its own line under the logo. Profile and Sign in are in the menu.

## 2026-12-17 (fourteenth release, live)
- Home shows the sliding pictures again, in sea colours. The large seaside picture, its "Explore" tab and side
  links are removed.

## 2026-12-17 (thirteenth release, live)
- App icons, browser tab icons and the Play Store banner recoloured to the sea palette.

## 2026-12-17 (twelfth release, live)
- My orders and order tracking restyled: order cards with a status pill, a clearer timeline and a larger map.

## 2026-12-17 (eleventh release, live)
- Checkout restyled, with "Place order" always in reach on phones. Fixes the delivery/pickup switch, where the
  chosen option was barely marked.

## 2026-12-17 (tenth release, live)
- Home opens with a large seaside picture, an "Explore" tab and page links, in place of the sliding banner. The store menu now sits above the dish pictures, so it shows as soon as a store opens.
- Colours changed from black and gold to a light sea palette: sea mist, white and lagoon teal.
- Cart restyled: larger pictures, hairline rows and a total that stays in reach on phones.

## 2026-12-17 (ninth release, live)
- Sign in with a phone number or email. "Continue with Google" for customers, off until a client ID is saved in
  Admin > Appearance; it then asks for a phone number. Hidden in the Android app.
- New "quiet luxury" look (`DESIGN_SYSTEM.md`): obsidian surfaces, hairlines, champagne gold, Fraunces titles,
  in all portals; layout restyled so far for shared navigation, cards, buttons, Home, and the store and menu screen.

## 2026-12-17 (eighth release, live)
- Android app: rider location keeps being shared with the screen off, with a notification (needs a new app build;
  not yet tried on a phone).
- Screens out of sight refresh every 30 seconds instead of 10; map provider addresses are in one file.

## 2026-12-17 (seventh release, live)
- Fixed: on dishes without a photo, the drawing covered the "Add +" button.
- Faster store list, payouts and admin overview; four database indexes (**migration** `load_indexes`); riders see
  and are alerted only to jobs within about 8 km.

## 2026-12-17 (sixth release, live)
- Delete-account page (in the app and at `#delete-account`), needed by Google Play.
- Signed Play Store build (`android-release.yml`, `make-upload-key.ps1`), app icon in brand colours, listing
  text and pictures in `docs/play-store/`.
- Policy and help text mention UPI.

## 2026-12-17 (fifth release, live)
- UPI on delivery: QR code for the exact amount shown by the rider or store, who marks the order paid by UPI or
  cash. UPI ID is saved under Payouts in the admin; empty means UPI is off.
- Offer codes: admin "Offers", code box at checkout; once per customer. **Database migration** `coupons`
  (new table and one empty column, applied on the live server after a backup).
- Admin detail pages for a user, store and order; user search and "Load more" cover every account.
- The site can be installed on a phone's home screen (needed for iPhone alerts).
- Notices file is read once and kept in memory.

## 2026-12-17 (fourth release, live)
- Order notifications: bell with a list and ring tone for customer, partner, rider and admin; optional
  alerts when the app is closed (Web Push, new `web-push` library, keys and notices in `push.json` beside the database).
- Payouts report also shows commission at each store's saved rate and the store share.
- Site check every 15 minutes (`.github/workflows/uptime.yml`) and
  `infrastructure/pull-backup.ps1` to copy the newest backup to a computer.
- Demo site setup (`demo.oorilo.in`, sample data, separate from the live database). On the server but not started: needs the DNS record and password.
- Admin "Payouts": delivered orders by store and rider for a date range, who holds the cash, spreadsheet download.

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
