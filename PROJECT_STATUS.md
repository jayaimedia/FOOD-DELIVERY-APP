# OORILO (repository folder: quickcart): project status

Last updated: 2026-12-19. Read this before scanning the repository.

## Target
Web-based pilot with four portals (customer, partner, rider, super admin) by **2026-12-19**.
This replaces the native iOS/Android scope in `PLAN.md` for the pilot.

## Rules
Work in this repo; no database reset or overwrite, large migration or framework change without owner approval;
never expose secrets; small targeted patches.

## Stack and layout
- `apps/backend`: Fastify 5 + Prisma 5 + SQLite, TypeScript ES modules, zod 4. Entry `src/index.ts`.
- `apps/web`: React 19 + Vite. One sign-in, screen chosen by role: customer (`App.tsx`, `Customer.tsx`), partner (`Partner.tsx`), rider (`Rider.tsx`).
- `apps/admin`: super admin app. `apps/mobile`: Flutter draft, not part of the pilot.
- `infrastructure/` (Caddy, Docker compose), `preview/` (local and free preview), `DEPLOY.md`.
- GitHub: `jayaimedia/FOOD-DELIVERY-APP` (public). CI runs builds and tests on every push.

## Live
https://oorilo.in and https://admin.oorilo.in, on a Hostinger KVM 1 server. Firewall allows ports 22, 80 and 443.
Nightly database backup, restore tested once (see `DEPLOY.md`).

## UI redesign
All four portals, ratings, extra dish photos, information pages and the admin poster maker are live (`ff4aeeb`).
Not tried on a real phone. No photography yet.
A second, more premium look is being applied screen by screen (drafts on the Claude Design canvas). All customer screens that were planned (home, store menu, cart, checkout, order tracking) are done in code (`redesign.css`, live); the partner, rider and admin portals are restyled too (admin in `apps/admin/src/App.css`). Live since 19 Dec 2026 (`4319469`), with real photos, the splash, big photo store cards and the orange-red accent. Not tried on real Android or iPhone devices.

## Features
Sign-up, admin activation, store approval, menus, cart, cash orders (delivery and pickup), rider jobs,
location picker with GPS detect (names the area) and area search, breadcrumbs, search suggestions (stores, dishes, cuisines), favourite stores and recent searches (kept on the device), filter chips, Telugu and Hindi (customer, partner, rider and admin screens; texts need native review), light/dark mode, a Settings sheet (accent colour, text size, reduce motion), nearby stores, live rider map, photo upload from the phone,
veg-only filter, order again, automatic opening hours, theme settings in admin. A moving seaside welcome
and sign-in screen opens first in the phone app. All four portals update live through a server stream. Admin has a Live map of active orders and riders, and the phone search has voice (both live). Orders can be booked for later (live; the small database migration ran on deploy).

## Open
| Item | Note |
|---|---|
| Orange-red partner/rider buttons and photo behind the quick tour | Live since 19 Dec 2026 |
| Design canvas items not built | Photo sign-in top, orange "On the way" pill |
| Dish popup restyle, logo fix, breadcrumbs removed | Built, not live yet (needs a front-end deploy) |
| Offer pictures, five home slides, banner photos | Live. The migration `20261218100000_offer_photo` (one empty column on `Coupon`) is applied on the server; checked 19 Dec 2026. |
| Real pilot data and a test on real phones | No real stores or riders yet |
| Email sign-in code works but has limits | Live since 18 Dec 2026 through a free Brevo account (300 emails a day). A real code was sent and arrived. The sender is a Gmail address, so codes may land in spam; a sender on oorilo.in with DKIM is better later. The server has the mail settings in its private `.env.production`. SMS codes are paid (DLT) and not planned |
| Phone sign-in by Firebase SMS | Deployed and shown on the sign-in sheet since 18 Dec 2026 (Firebase values are on the server), but **SMS cannot be sent yet** until these console steps are done: enable Phone sign-in and add `oorilo.in` as an authorized domain in the Firebase console (project `oorilo-3655c`); use the Blaze plan for real SMS (a few a day only on the free plan); the server settings and Caddyfile rules are already in place. To hide the option again, remove the `FIREBASE_*` lines from the server's `.env.production` and restart the API. Test with Firebase test numbers first. Not shown in the Android app |
| Password reset is off | Needs code delivery and a per-account attempt limit |
| No online payments | Cash only |
| Rider location | Website: only while the screen is on. Android app: also with the screen off (not tried on a phone) |
| Free OpenStreetMap maps and search | Fine for a small pilot, not for heavy traffic |
| Store opening hours | Automatic from the daily opening and closing times (India time); the switch closes early. Per-weekday hours are not editable |
| Backups | Nightly on the server, integrity-checked with a hash, 14 days kept, plus settings files and `env.production`; use `/root/backup-oorilo.sh predeploy` before deploys. The owner's computer has one copy from 18 Dec (`pull-backup.ps1`, run by hand; not yet hash-checked). No cloud copy |
| Rider-race test | Failed once, passed in four reruns; watch for it |
| Play Store and App Store apps | Not in the stores. An Android test app (`apps/android-app`, built by GitHub Actions) opens the live site; not yet tried on a phone. No iPhone app |

## Needed from the owner
Store commission and rider pay rules (see the Payouts page), and
Contact phone, email and address, social and app-store links (`apps/web/src/Info.tsx`), review of the policy
text, real store photos, and the first real stores and riders (the live site has no stores).

## Demo site
Live at https://demo.oorilo.in (started 17 Dec), beside production with its own data: `infrastructure/docker-compose.demo.yml`,
rebuilt with sample data on every start. Start, restart or update: `infrastructure/demo-up.sh` on the server; add
`password` to change the demo password, which the owner keeps.

## Fourth release (17 Dec, live, `588c487`)
Notifications with ring tone, Payouts report, site check, backup download. Not tried on a real phone; iPhone
alerts with the app closed need a web app manifest (not added). Stores have a saved commission rate of 15%:
the owner to confirm it, and give a rider pay rule.

Fifth release (live, `fa33172`): offer codes (platform pays the discount; tax is still worked out on the full food
value, to confirm with an accountant), admin detail pages, installable site.

Phone apps: the Android test app is a Capacitor shell; closed-app alerts in it need Firebase, screen-off rider
tracking is written but needs testing on a phone; iPhone needs a Mac and an Apple developer
account.

UPI on delivery is live but off. Owner to save the UPI ID (admin, Payouts) and scan a code to check the name.
Payment is checked by a person; a gateway would confirm it automatically. `payment.json` sits beside the database.

Play Store: preparation is in `docs/play-store/README.md`. Waiting for the owner: developer account, contact
email, real stores. The upload key was made on 17 Dec (two GitHub secrets set; the owner keeps the key file and password). Retake the screenshots with real stores. Redis is only used for one-time codes and
is not installed on the server.

Screen-off rider tracking is in the Android test app (web side live); not yet tried on a phone.
Heavy traffic still needs a paid map provider (`apps/web/src/maps.ts`) and, with approval, a move to PostgreSQL.

Restyle to `DESIGN_SYSTEM.md` (sea palette, live): tokens, shared pieces, Home, and Store and menu done (live). Cart done (live). Checkout done (live).
My orders and tracking done (live). Also live (18 Dec): a live order card on the home screen and a bike on the tracking map (tested with three browser windows locally, not on a phone). Redesign (19 Dec): Active and Past tabs on My orders, soft profile cards, notification cards, photo sign-in top, green "On the way" pill, photo admin side menu; matches the design canvas (screens not yet re-checked on real phones or in dark theme).
Sea Breeze look (19 Dec): sea-photo top on customer screens, sea teal buttons, white cards, compact partner menu rows, admin in teal. Chosen from Subframe (only home designed there). Cart, tracking, sign-in sheet, rider and admin follow the Subframe designs (colours, photo crown, cards). Account menu, settings, notifications, dish detail, quick tour and location sheet follow the Subframe layouts (19 Dec).
Next: sign-in and location. Icons and the Play Store banner are in sea colours (live); the Play Store phone screenshots are still the old look. Home banners are still to become small pills.

Sign-in: phone or email with password, and Google for customers (live, button off until a client ID is saved). Google needs the owner's
OAuth client ID; phone codes (Firebase) are deployed and shown, waiting for the Firebase console steps; email codes are live.

## Demo data
`DEMO=1` on `preview/server.mjs` adds sample stores and 1000 orders, locally only. Load more on long lists is live.

## Run locally
`npm run dev` in `apps/backend`, `apps/web` and `apps/admin`. Tests: `npm test` in `apps/backend`.
