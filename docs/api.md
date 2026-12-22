# KrishiHaat API

Base path: `/api`. Protected routes need `Authorization: Bearer <token>`. The client gets a short lived token from its own `/api/token` route after login.

A missing or invalid token returns **401**. A wrong role, or an unverified operator on a batch write, returns **403**.

## Public

| Method | Path | Purpose |
| :-- | :-- | :-- |
| GET | `/health` | App and database state |
| GET | `/batches` | Open batches. Query: `search`, `category`, `district`, `sort` (`latest`, `price-asc`, `price-desc`, `harvest-soonest`), `page`, `limit`, `available=true` |
| GET | `/batches/:id` | One batch with the farm rating |
| GET | `/crops` | Crops. Add `active=true` for active ones only |
| GET | `/stats` | Public platform counts for the home page |

`GET /batches` answers `{ batches, total, page, totalPages }`.

## User (buyer): `verifyToken`, `verifyUser`

| Method | Path | Purpose |
| :-- | :-- | :-- |
| POST | `/orders` | Create a pending order and start the SSLCommerz payment. Returns `{ gatewayUrl, tranId }` |
| GET | `/orders/my` | The buyer's own orders |
| GET | `/orders/tran/:tranId` | One of the buyer's orders by transaction id |
| POST | `/orders/:id/review` | Rate and review a delivered order, once |
| GET | `/payments/my` | The buyer's payment records |
| POST | `/ai/chat` | Harvest Assistant |
| POST | `/ai/tips` | Storage and recipe tips for a batch |

## Operator: `verifyToken`, `verifyOperator`

Creating and editing a batch also needs `verifyVerifiedOperator` (admin verified).

| Method | Path | Purpose |
| :-- | :-- | :-- |
| POST | `/batches` | Create a batch (verified operators only) |
| PATCH | `/batches/:id` | Edit an open batch (verified operators only) |
| DELETE | `/batches/:id` | Delete a batch that has no paid orders |
| PATCH | `/batches/:id/status` | `open` to `dispatched` or `cancelled`, `dispatched` to `delivered` |
| GET | `/batches/:id/orders` | Buyer list and summary for one batch |
| GET | `/operator/batches` | The operator's own batches |
| GET | `/operator/stats` | Aggregated overview numbers |
| GET | `/operator/recent-orders` | Latest paid orders |
| POST | `/ai/describe` | AI batch description writer |
| POST | `/ai/price` | AI price suggestion |

## Admin: `verifyToken`, `verifyAdmin`

| Method | Path | Purpose |
| :-- | :-- | :-- |
| POST, PATCH, DELETE | `/crops`, `/crops/:id` | Crop CRUD. A crop used by a batch cannot be deleted |
| GET | `/admin/users` | Users. Query: `role`, `search` |
| PATCH | `/admin/users/:id/verify` | Verify or unverify an operator |
| GET | `/admin/batches` | Every batch. Query: `status` |
| GET | `/admin/payments` | Every payment record. Query: `status`, `search` |
| GET | `/admin/stats` | Aggregated platform analytics |

## Any logged in user

| Method | Path | Purpose |
| :-- | :-- | :-- |
| GET, PATCH | `/users/me` | Read or update the profile. Role, email and verification cannot be changed here |

## SSLCommerz callbacks

`/payment/success`, `/payment/fail`, `/payment/cancel` and `/payment/ipn` are called by SSLCommerz and redirect the browser to the client pages. On success the server validates the payment with the validation API, checks the amount and transaction id, then reduces `availableKg` with one atomic conditional update. If the kg is gone, the order becomes `cancelled` with `refund_pending`.
