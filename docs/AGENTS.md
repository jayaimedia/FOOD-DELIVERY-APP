# Parallel work: rules for every agent

Read `PROJECT_STATUS.md` and this file first. Read only what your job needs.
All agents edit the **same folder** (no Git). Touch **only the files you own**; never rewrite or delete another agent's work.

## Rules
- Do not reset, delete or write to `apps/backend/prisma/dev.db`. Test on a copy (`DATABASE_URL=file:<absolute path to copy>`).
- No schema migration, framework change or new infrastructure. Ask the main session before adding a dependency.
- Never print or copy secrets from `.env`.
- Ports 3000, 5173 and 5174 may be the owner's servers: leave them alone. Use your own port and stop only processes you started.
- Another agent may be mid-edit: if a build fails in a file you don't own, note it and carry on.
- No Git commits.

## File ownership
| Agent | Owns |
|---|---|
| branding | `apps/backend/src/modules/config/**`, registration lines in `apps/backend/src/index.ts`, `apps/web/src/theme.ts`, `apps/web/src/main.tsx`, `apps/web/index.html`, all of `apps/admin/**`, `infrastructure/docker-compose.prod.yml` |
| customer-ui | `apps/web/src/App.tsx`, `App.css`, `Customer.tsx`, `index.css` |
| ops-ui | `apps/web/src/Partner.tsx`, `Rider.tsx`, new `portals.css` |
| quality | `apps/backend/test/**`, `apps/backend/package.json`, new `docs/SECURITY_REVIEW.md` |

`apps/web/src/api.ts`, `hooks.ts` and `tokens.css` are shared: read only (branding may change `tokens.css` defaults, not names).

## Theme contract
- Use the variables in `apps/web/src/tokens.css`. No hard-coded colours, fonts or durations in components. Size text in `rem`.
- Name, tagline, city and logo come from `useBrand()` in `theme.ts`. Keep its signature.
- Config shape: `{ appName, tagline, city, logoDataUrl, colors: { brand, brandContrast, bg, surface, text }, fontBody, fontDisplay, fontScale (0.875-1.25), radius (0-24), motion: 'full'|'reduced'|'off' }`
- API: `GET /api/v1/config` (public), `PUT /api/v1/admin/config` (admin only).

## Design standard
WCAG 2.2 AA contrast, 44px touch targets, keyboard and screen-reader usable, mobile first (360px wide up), motion 150-300ms on transform/opacity only, respects reduced motion, skeleton loading, clear empty and error states. Food-delivery layout patterns are fine; do not copy any company's logo, artwork or wording.

## When done
Type-check what you changed, check your screens or tests, and report: what changed, what you verified, what is left.
