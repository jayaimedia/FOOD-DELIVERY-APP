# OORILO

Food and grocery delivery: customer, partner, rider (`apps/web`), super admin (`apps/admin`) and API (`apps/backend`).

## Run locally
In `apps/backend`, `apps/web` and `apps/admin`: `npm install`, then `npm run dev`.

## CI and preview
Every commit to `main` is built and checked by GitHub Actions. To get a free online preview:
1. Sign up at https://render.com with your GitHub account.
2. **New > Blueprint**, choose this repository, **Apply**.
3. Open the service URL (apps) or `/admin/` (super admin). The sign-in password is `PREVIEW_PASSWORD` under the service's **Environment** tab.

Sample accounts: `customer@`, `merchant@`, `driver@`, `admin@quickcart.local`. Preview data resets on each restart. Never use it for real customers.

## Production
See [DEPLOY.md](DEPLOY.md).
