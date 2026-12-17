# OORILO (repository: quickcart): project status

Last updated: 2026-12-17. Read this before scanning the repository.

## Target
Web-based pilot, four portals (customer, partner, rider, super admin), by **2026-12-19**.
This replaces the native iOS/Android scope in `PLAN.md` for the pilot.

## Rules
Work in this repo; no database reset or overwrite, large migration or framework change without owner approval; never expose secrets; small targeted patches.

## Stack and layout
- `apps/backend`: Fastify + Prisma, SQLite (`prisma/dev.db`). Modules: auth, cart, merchant, order, address, rider, admin. Entry `src/index.ts` (holds its own copy of plugins; `src/plugins/` is unused by it).
- `apps/web`: React + Vite. One sign-in, screen chosen by role: customer (`App.tsx`, `Customer.tsx`), partner (`Partner.tsx`), rider (`Rider.tsx`).
- `apps/admin`: super admin app (port 5174). `api.ts` and `hooks.ts` are copies of the web ones.
- `apps/mobile`: Flutter draft, not part of the web pilot.
- Not a Git repository.

## Done on 2026-12-17
- All four portals: sign-up, approval, ordering, delivery and collection work together.
- Delivery addresses, rider approval and job accept, store approval, user suspend.
- Stock is reserved on order and returned on cancel. Payment is cash only.
- Fixed cart/order routes, order crashes, validation, account verification.
- New stores start unapproved. New accounts can be activated by the admin, which covers the missing code sending.

Checked: 48 four-role API checks and 25 earlier ones passed on database copies; web and admin type checks passed; partner, checkout, rider and admin screens opened in a browser (not every button clicked). `npm test` in `apps/backend` runs 52 checks, and GitHub Actions runs it on every commit.

Production build fixed: no type errors, `npm run build` works for all three apps, and the built server passed both check suites. Backend is now an ES module. `src/plugins/` is unused and excluded from the build.

## Open before a real pilot
| Item | Note |
|---|---|
| Not deployed | Setup is ready (`DEPLOY.md`); needs a server and domain. The Docker images have never been built (no Docker on this PC) |
| Seeded test accounts | In `dev.db` only. Production starts empty; do not copy `dev.db` to it |
| Codes are not sent | Admin activates users by hand until an email or SMS provider is added |
| Password reset is switched off | Needs email or SMS delivery and a per-account attempt limit first |
| No online payments | |
| Missing features | Item photos, admin reports, rider earnings, store hours enforcement, push notifications (screens poll every 10s) |
| Dependency upgrades | Fastify 5 and related major upgrades fix the remaining `npm audit` advisories; needs owner approval |
| Security review | High and medium findings in `docs/SECURITY_REVIEW.md` (kept out of Git) fixed except the dependency upgrades |

## Run locally
`npm run dev` in `apps/backend`, `apps/web` and `apps/admin`.
