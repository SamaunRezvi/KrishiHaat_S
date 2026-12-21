# KrishiHaat server

Express API with one folder per feature in `src/modules` (route, controller, service and Mongoose model each): `user`, `crop`, `batch`, `order`, `payment`, `ai`, `operator`, `admin` and `stats`.

## Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Start with file watching |
| `npm start` | Start for production |
| `npm run seed` | Fill crops, batches, orders and payments (create the demo accounts first from the client) |
| `npm test` | Run the tests against a throwaway database |

## Environment

Copy `.env.example` to `.env`. The Gemini key and the SSLCommerz store credentials live only here.

## Deploying

`vercel.json` and `api/index.js` run the same Express app as a serverless function. Set `CLIENT_URL` to the deployed client origin (CORS) and `SERVER_URL` to this server's public URL so the SSLCommerz success, fail and cancel URLs are not localhost.

The endpoint list is in [../docs/api.md](../docs/api.md).
