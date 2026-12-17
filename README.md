# OORILO

**Your Town. Everything Delivered.** A food and grocery delivery web app for Bapatla, Andhra Pradesh.

- App (customers, store partners, riders): https://oorilo.in
- Super admin: https://admin.oorilo.in

## What works

| Portal | Features |
|---|---|
| Customer | Browse nearby stores by cuisine, search, veg-only filter, dish details, cart, cash checkout (delivery or pickup), live order tracking with rider map, order again, profile |
| Store partner | Order board with new-order sound, menu and stock, photo upload, opening hours, open/closed switch |
| Rider | Online switch, take delivery jobs, update progress, share location |
| Super admin | Activate accounts, approve stores, add riders, view orders, change app name, logo, colours and fonts |

Not available yet: SMS or email codes (the admin activates each account), password reset, online payments,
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
| `preview` | Demo server with sample data |

## Run locally

In `apps/backend`, `apps/web` and `apps/admin`: `npm install`, then `npm run dev`.

Tests: `npm test` in `apps/backend`.

## Checks, preview and the Android app

GitHub Actions builds and tests every commit to `main`.

**Android test app:** open **Actions > Android test app**, run it or pick the latest run, and download
`oorilo-test-apk`. See [apps/android-app](apps/android-app/README.md).

**Free online preview** with sample data:
1. Sign up at https://render.com with your GitHub account.
2. **New > Blueprint**, choose this repository, **Apply**.
3. Open the service URL (apps) or `/admin/` (super admin). The sign-in password is `PREVIEW_PASSWORD` under the service's **Environment** tab.

Sample accounts: `customer@`, `merchant@`, `driver@`, `admin@quickcart.local`. Preview data resets on each restart.
Never use it for real customers.

## Production

See [DEPLOY.md](DEPLOY.md) for server setup and backups. Current progress is in
[PROJECT_STATUS.md](PROJECT_STATUS.md) and [CHANGELOG.md](CHANGELOG.md).
