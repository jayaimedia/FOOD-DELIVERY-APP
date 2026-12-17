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
Live: phase 2 (theme) and phase 3 (customer). Partner, rider and admin layouts wait
for approval. Proposal: `docs/ui-proposal/index.html`. No photography yet.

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

## Built but not live
Contact/franchise forms, policy pages and admin "Messages". Before going live: add contact phone, email and
address in `apps/web/src/Info.tsx`, owner review of the draft policies, and add `/data/enquiries.json` to the backup.
Not yet checked in a browser.

## UI audit
`docs/ui-audit/AUDIT.md` (17 Dec) waits for owner approval. Do not repeat the audit.

## Customer redesign, round 2
Built, not live: `apps/web/src/Premium.tsx`, `premium.css`, `art.tsx`. Waits for owner approval before partner,
rider and admin. More than one photo per store or dish would need a database change (not approved).

## All-portal redesign (built 17 Dec, not live)
Customer, partner, rider and admin, plus a poster maker (`apps/admin/src/Posters.tsx`). Before deploying: owner approval, database backup (one new column), real
contact details and social/store links in `apps/web/src/Info.tsx`, review of policy text, add
`/data/enquiries.json` to the backup. Not tried on a real phone.

## Demo data
`DEMO=1` on `preview/server.mjs` adds sample stores and 1000 orders, locally only. Load more on long lists is live.

## Run locally
`npm run dev` in `apps/backend`, `apps/web` and `apps/admin`. Tests: `npm test` in `apps/backend`.
