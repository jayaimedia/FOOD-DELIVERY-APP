# API and test logins

## Swagger
| Where | Address |
|---|---|
| Local (`npm run dev` in `apps/backend`) | http://localhost:3000/docs |
| Phone or preview link | `<link>/docs` |
| File for Postman or other tools | [`openapi.json`](openapi.json) (server address inside is `localhost:3000`) |

## Test accounts

| Role | Email | Local password (from `apps/backend/prisma/seed.ts`) |
|---|---|---|
| Customer | `customer@quickcart.local` | `customer123` |
| Partner | `merchant@quickcart.local` | `merchant123` |
| Rider | `driver@quickcart.local` | `driver123` |
| Super admin | `admin@quickcart.local` | `admin123` |

**On the phone link or a Render preview these passwords do not work.** All four accounts use the preview password: the file `preview-password.log` on your computer, or `PREVIEW_PASSWORD` in Render.

Never use these accounts in production. A production database starts empty.

## Try an API call
1. Open Swagger and run `POST /api/v1/auth/login` with an email and password.
2. Copy `accessToken` from the response.
3. Press **Authorize**, paste it, and call any route allowed for that role. Tokens last 15 minutes.

## A full order, in Swagger
1. Customer: `GET /merchants`, `GET /merchants/{merchantId}/products`, `POST /cart`, `POST /orders` with `deliveryType: PICKUP`.
2. Partner: `PATCH /orders/{id}/status` with `CONFIRMED`, `PREPARING`, `READY_FOR_PICKUP`, then `DELIVERED`.

For delivery, the customer adds an address first (`POST /addresses`), and the rider uses `/rider/jobs`.
