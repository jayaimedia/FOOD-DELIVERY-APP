# OORILO (repository folder: quickcart): project status

Last updated: 2026-12-17. Read this before scanning the repository.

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

## Features
Sign-up, admin activation, store approval, menus, cart, cash orders (delivery and pickup), rider jobs,
location picker with area search, nearby stores, live rider map, photo upload from the phone,
veg-only filter, order again, automatic opening hours, theme settings in admin.

## Open
| Item | Note |
|---|---|
| Real pilot data and a test on real phones | No real stores or riders yet |
| No codes are sent | Admin activates every account by hand until SMS (MSG91) or email is connected |
| Password reset is off | Needs code delivery and a per-account attempt limit |
| No online payments | Cash only |
| Rider location | Shared only while the rider's screen is open; needs a phone app for background sharing |
| Free OpenStreetMap maps and search | Fine for a small pilot, not for heavy traffic |
| Store opening hours | Automatic from the daily opening and closing times (India time); the switch closes early. Per-weekday hours are not editable |
| Backups | Kept on the same server only |
| Rider-race test | Failed once, passed in four reruns; watch for it |
| Play Store and App Store apps | Not in the stores. An Android test app (`apps/android-app`, built by GitHub Actions) opens the live site; not yet tried on a phone. No iPhone app |

## Needed from the owner
Contact phone, email and address, social and app-store links (`apps/web/src/Info.tsx`), review of the policy
text, real store photos, and the first real stores and riders (the live site has no stores).

## Demo data
`DEMO=1` on `preview/server.mjs` adds sample stores and 1000 orders, locally only. Load more on long lists is live.

## Run locally
`npm run dev` in `apps/backend`, `apps/web` and `apps/admin`. Tests: `npm test` in `apps/backend`.
