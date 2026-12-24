![KrishiHaat Server banner: an isometric database of five collections, an API rack with a JWT shield and a payment lock, beside the four request steps](docs/readme-hero.svg)

<div align="center">

# KrishiHaat Server

[![Live API](https://img.shields.io/badge/Live_API-1F6B43?style=for-the-badge&logo=render&logoColor=white)](https://krishihaat-s.onrender.com/api/health)
[![Live site](https://img.shields.io/badge/Live_site-0B2A1C?style=for-the-badge&logo=vercel&logoColor=white)](https://krishihaat-phi.vercel.app)
[![Client repository](https://img.shields.io/badge/Client_repo-0B2A1C?style=for-the-badge&logo=github&logoColor=white)](https://github.com/SamaunRezvi/KrishiHaat_C)
[![Endpoints](https://img.shields.io/badge/Endpoints-F5B53F?style=for-the-badge&logoColor=0B2A1C)](docs/api.md)
[![3D view](https://img.shields.io/badge/3D_view-F5B53F?style=for-the-badge&logoColor=0B2A1C)](#the-krishihaat-server-in-3d)

## The API behind every pre-order

**MODULAR EXPRESS 5** · **JWT AND ROLE GUARDS** · **NO OVERSELLING** · **SSLCOMMERZ VALIDATION** · **GEMINI ON THE SERVER**

[![Node.js, Express, TypeScript, MongoDB](https://skillicons.dev/icons?i=nodejs,express,ts,mongodb&theme=dark)](https://skillicons.dev)

</div>

REST API for KrishiHaat, a farm-to-home harvest pre-order platform for Bangladesh. Verified farmer groups (operators) post an upcoming harvest, buyers pre-order kilograms and pay with SSLCommerz, and an admin manages crops, operator verification and platform analytics.

- Live API: https://krishihaat-s.onrender.com/api (health check at `/api/health`)
- Live site: https://krishihaat-phi.vercel.app
- Front end repository: [KrishiHaat_C](https://github.com/SamaunRezvi/KrishiHaat_C)

## The KrishiHaat server in 3D

<div align="center">

![A 3D illustration of the KrishiHaat API: a database of five collections, a rack of API nodes under a JWT shield, a payment lock and the request to response flow](docs/readme-server.svg)

</div>

Five collections hold the data: users, crops, batches, orders and payments. Requests pass the JWT and role guards at the gateway, payments clear the SSLCommerz lock, and the batch stock is claimed atomically so nothing oversells.

## How a payment moves through the server

```mermaid
sequenceDiagram
    participant Client as KrishiHaat site
    participant API as Express API
    participant DB as MongoDB
    participant SSL as SSLCommerz

    Client->>API: POST /api/orders (verifyToken, verifyUser)
    API->>DB: Read the batch, check open, harvest date and kg rules
    API->>DB: Save the order as pending and unpaid with a tranId
    API->>SSL: Init payment with the server's success, fail and cancel URLs
    SSL-->>Client: GatewayPageURL
    SSL->>API: POST success callback
    API->>SSL: Validation API with val_id
    API->>DB: findOneAndUpdate availableKg $gte qty, $inc minus qty
    alt kg still available
        API->>DB: Order confirmed and paid, VALID payment saved
    else last kg already sold
        API->>DB: Order cancelled with refund_pending, VALID payment kept
    end
    API-->>Client: Redirect to /payment/success
```

```mermaid
flowchart LR
    R[Request] --> T{verifyToken}
    T -- no or bad token --> E401[401 Unauthorized]
    T -- valid --> Role{Role guard}
    Role -- wrong role --> E403[403 Forbidden]
    Role -- operator not verified --> E403
    Role -- allowed --> S[Controller and service]
    S --> M[(Mongoose model)]
```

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

- Express 5 with one folder per feature in `src/modules` (route, controller, service and Mongoose model): `user`, `crop`, `batch`, `order`, `payment`, `ai`, `operator`, `admin`, `stats`, `notification`.
- JWT protection: `verifyToken` (401 for a missing or bad token) and `verifyUser`, `verifyOperator`, `verifyVerifiedOperator`, `verifyAdmin` (403 for the wrong role or an unverified operator). The role is always read from the database.
- Order totals are calculated on the server. Stock is reduced with one atomic `findOneAndUpdate`, so the last kg can never be sold twice. A paid order that loses the race becomes `cancelled` with `refund_pending`.
- SSLCommerz sandbox: every payment is checked with the validation API, including amount and transaction id. Repeated callbacks are safe.
- Batch status flow (open, dispatched, delivered, cancelled) that moves all orders of the batch. Cancelling an open batch makes its paid orders Refund Pending.
- Server side search, filters, sort and pagination for batches.
- Operator and admin statistics with MongoDB aggregation pipelines.
- Google Gemini (key stays on the server): harvest assistant chat, batch description writer, price suggestion and storage tips. AI routes are rate limited.
- Notifications: `GET /api/notifications`, `PATCH /api/notifications/:id/read` and `PATCH /api/notifications/read-all`. A notice is delivered by email and role together, so one role never sees another role's notices. They are kept on the user document (newest 50, never returned by user or admin lists), so the project still has 5 collections.
- Admin tools: `PATCH /api/admin/users/:id/make-admin` turns a buyer into an admin and `PATCH /api/admin/users/:id/remove-admin` turns an admin back into a buyer (an admin cannot remove their own access). There is no admin sign up route. `DELETE /api/admin/users/:id` removes a buyer or operator account that has no orders, payments or batches. `DELETE /api/admin/batches/:id` removes a delivered or cancelled batch with its orders and payments.
- Helmet, CORS limited to `CLIENT_URL`, and a `/api/health` endpoint.

Collections: `users` (BetterAuth user collection), `crops`, `batches`, `orders`, `payments`. Ratings and reviews are stored on the order.

The endpoint list is in [docs/api.md](docs/api.md).

## Run it locally

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev
```

Seed order: run the client seed first (it creates the demo accounts), then `npm run seed` here.

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Start with file watching |
| `npm start` | Start for production |
| `npm run seed` | Fill crops, batches, orders, payments and reviews |
| `npm run typecheck` | TypeScript check |
| `npm test` | Run the tests against a throwaway database |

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

The README banner and 3D illustration are hand-built SVG, generated outside the server; they are not a dependency of the API.
