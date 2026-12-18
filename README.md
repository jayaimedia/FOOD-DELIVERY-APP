# OORILO

**Your Town. Everything Delivered.** A food and grocery delivery web app for Bapatla, Andhra Pradesh.

- App (customers, store partners, riders): https://oorilo.in
- Super admin: https://admin.oorilo.in (also reached from the main app: an admin who signs in at https://oorilo.in goes to https://oorilo.in/admin/)

## What works

| Portal | Features |
|---|---|
| Customer | Browse nearby stores by cuisine, search, veg-only filter, dish details, cart, cash checkout (delivery or pickup), live order tracking with rider map, order again, profile |
| Store partner | Order board with new-order sound, menu and stock, photo upload, opening hours, open/closed switch |
| Rider | Online switch, take delivery jobs, update progress, share location |
| Super admin | Activate accounts, approve stores, add riders, view orders, change app name, logo, colours and fonts |

Customers can sign in with a free email code (Brevo, 300 emails a day). Phone-number SMS codes (Firebase) are deployed but cannot send SMS until Phone sign-in is enabled in the Firebase console. Not available yet: password reset, online payments,
Play Store and App Store apps.

## Project layout

| Folder | Contents |
|---|---|
| `apps/backend` | API: Fastify, Prisma, SQLite, TypeScript |
| `apps/web` | Customer, partner and rider app: React, Vite |
| `apps/admin` | Super admin app: React, Vite |
| `apps/android-app` | Android test app that opens the live site |
| `apps/mobile` | Unused Flutter draft |
| `infrastructure` | Docker Compose and Caddy for the server |
| `preview` | Local test server with sample data |

## Run locally

In `apps/backend`, `apps/web` and `apps/admin`: `npm install`, then `npm run dev`.

Tests: `npm test` in `apps/backend`.

**Also live:** star ratings on delivered orders, up to five photos per dish, contact, franchise and policy pages,
and a poster maker in the admin (coming soon, we are live, hiring riders and stores).

**Payments:** cash, or UPI by QR code at handover once a UPI ID is saved in the admin (Payouts). No payment gateway.

**Demo data:** build the three apps, then start `preview/server.mjs` with `DEMO=1` and your own `PREVIEW_PASSWORD`
to get 11 stores in 5 towns and 1000 orders. Sign in as `customer@`, `merchant@`, `grocery@`, `driver@` or
`admin@quickcart.local`. The data is rebuilt on every start and never goes to the live site.

## Checks and the Android app

GitHub Actions builds and tests every commit to `main`.

**Android test app:** open **Actions > Android test app**, run it or pick the latest run, and download
`oorilo-test-apk`. See [apps/android-app](apps/android-app/README.md).

## Changing the project

[CLAUDE.md](CLAUDE.md) holds the rules: every change is recorded in the changelog and status notes, nothing is
deployed without the owner's approval, and no secrets go into this public repository.

## Production

See [DEPLOY.md](DEPLOY.md) for server setup and backups. Current progress is in
[PROJECT_STATUS.md](PROJECT_STATUS.md) and [CHANGELOG.md](CHANGELOG.md).
