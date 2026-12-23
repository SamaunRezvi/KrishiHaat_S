# KrishiHaat Server

REST API for KrishiHaat, a farm-to-home harvest pre-order platform for Bangladesh. Verified farmer groups (operators) post an upcoming harvest, buyers pre-order kilograms and pay with SSLCommerz, and an admin manages crops, operator verification and platform analytics.

The front end lives in the companion repository, [KrishiHaat_C](https://github.com/SamaunRezvi/KrishiHaat_C).

- Live API: https://krishihaat-s.onrender.com/api (health check at `/api/health`)
- Live site: https://krishihaat-phi.vercel.app

## Demo accounts

Created by the client repository's seed script (BetterAuth owns the user collection and password hashing). Testing only.

| Role | Email | Password |
| :-- | :-- | :-- |
| Operator (verified) | karim@krishihaat.com | Karim@123 |
| Operator (verified) | rahima@krishihaat.com | Rahima@123 |
| Operator (not verified) | matin@krishihaat.com | Matin@123 |
| User (buyer) | buyer@krishihaat.com | Buyer@123 |

The admin login is not listed here because an admin has full control of the platform. It is shared privately with reviewers.

## What the server does

- Express 5 with one folder per feature in `src/modules` (route, controller, service and Mongoose model): `user`, `crop`, `batch`, `order`, `payment`, `ai`, `operator`, `admin`, `stats`.
- JWT protection: `verifyToken` (401 for a missing or bad token) and `verifyUser`, `verifyOperator`, `verifyVerifiedOperator`, `verifyAdmin` (403 for the wrong role or an unverified operator). The role is always read from the database.
- Order totals are calculated on the server. Stock is reduced with one atomic `findOneAndUpdate`, so the last kg can never be sold twice. A paid order that loses the race becomes `cancelled` with `refund_pending`.
- SSLCommerz sandbox: every payment is checked with the validation API, including amount and transaction id. Repeated callbacks are safe.
- Batch status flow (open, dispatched, delivered, cancelled) that moves all orders of the batch. Cancelling an open batch makes its paid orders Refund Pending.
- Server side search, filters, sort and pagination for batches.
- Operator and admin statistics with MongoDB aggregation pipelines.
- Google Gemini (key stays on the server): harvest assistant chat, batch description writer, price suggestion and storage tips. AI routes are rate limited.
- Notifications: `GET /api/notifications`, `PATCH /api/notifications/:id/read` and `PATCH /api/notifications/read-all`. A notice is delivered by email and role together, so one role never sees another role's notices. They are kept on the user document (newest 50, never returned by user or admin lists), so the project still has 5 collections.
- Admin promotion: `PATCH /api/admin/users/:id/make-admin` turns a buyer into an admin and `PATCH /api/admin/users/:id/remove-admin` turns an admin back into a buyer (an admin cannot remove their own access). There is no admin sign up route. `DELETE /api/admin/users/:id` removes a buyer or operator account that has no orders, payments or batches. `DELETE /api/admin/batches/:id` removes a delivered or cancelled batch with its orders and payments.
- Helmet, CORS limited to `CLIENT_URL`, and a `/api/health` endpoint.

Collections: `users` (BetterAuth user collection), `crops`, `batches`, `orders`, `payments`. Ratings and reviews are stored on the order.

The endpoint list is in [docs/api.md](docs/api.md).

## Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Start with file watching |
| `npm start` | Start for production |
| `npm run seed` | Fill crops, batches, orders, payments and reviews |
| `npm run typecheck` | TypeScript check |
| `npm test` | Run the tests against a throwaway database |

## Run it locally

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev
```

Seed order: run the client seed first (it creates the demo accounts), then `npm run seed` here.

## Environment variables

See `.env.example`. `JWT_SECRET` must match the client's `JWT_SECRET`. The Gemini key and the SSLCommerz store credentials live only here.

## Deploying on Render

The live API runs on Render as a normal Node web service:

- Build command: `npm install`
- Start command: `npm start`
- Set the variables from `.env.example`. `MONGODB_URI` can also be given as `STORAGE_MONGODB_URI`.
- Render sleeps free services after a while. Point an uptime monitor at `/api/health` to keep the first request fast.

## Deploying on Vercel

`vercel.json` and `api/index.ts` run the Express app as a serverless function. Import this repository as a Vercel project and set the variables from `.env.example`:

- `CLIENT_URL`: the deployed client origin (CORS). Comma separated for more than one.
- `SERVER_URL`: this server's public URL, so the SSLCommerz success, fail and cancel URLs do not point to localhost.
- `MONGODB_URI`: a MongoDB Atlas connection string (allow Vercel in Atlas Network Access).

## npm packages

`express`, `mongoose`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `jsonwebtoken`, `sslcommerz-lts`, `@google/generative-ai`, `tsx`, `typescript`.
