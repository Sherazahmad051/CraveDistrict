# API Contract (`/api/v1`)
All routes below are under `/api/v1` and exchange JSON. Enums accept and return names (for example
`Takeaway`, `Cash`, `Preparing`). Domain and request errors use ProblemDetails
(`application/problem+json`); authentication challenges return `401`/`403` without a body. Staff
routes need `Authorization: Bearer <accessToken>` from `POST /api/v1/auth/login`; access tokens
expire after 30 minutes. Existing frontend routes and response shapes are unchanged. For how the
Angular client in `Client/crave-district-web` consumes these routes (auth interceptors, guards,
`OrderApi`, SignalR service), see `FRONTEND_ARCHITECTURE.md`; for the screens that use them see
`UI_UX_BLUEPRINT.md`.

CORS: the API allows cross-origin requests with credentials from the origins in
`Cors:AllowedOrigins` (`appsettings.json`, default `http://localhost:4200`), so the Angular dev
server can call `https://localhost:7100` directly for both `/api/*` and `/hubs/orders`.

## Public endpoints
| Method | Route | Notes |
|---|---|---|
| POST | `/auth/login` | Body `{ email, password }`. `200 { accessToken }`; `401` for wrong credentials or a disabled account. Rate limit 5/minute/IP. |
| GET | `/categories` | `200 [{ slug, name }]` ordered by `SortOrder`. |
| GET | `/products?category=&search=&page=1&pageSize=24` | Active products. `page` is clamped to 1..10000 and `pageSize` to 1..100. Each item: `{ id, slug, name, description, category, featured, startingPrice, variants: [{ id, name, price }], addons: [{ id, name, price }] }`; variants sorted by price. |
| GET | `/products/{slug}` | Same product shape; `404` when missing or inactive. |
| POST | `/orders` | Header `Idempotency-Key` required, 16-64 chars. Body `{ name, phone, type, address?, tableNumber?, lines: [{ productId, variantId, addonIds, quantity }] }`; phone `03` + 9 digits; 1-50 lines; quantity 1-50. `200 { number, token, total }`; `400` for invalid/unavailable item, missing delivery address (`Delivery needs an address.`) or unknown type; `429` above 10 orders/minute/IP. Repeating the key returns the original order. |
| GET | `/tracking/{number}?token=` | `200 { number, status, total }`; `404` for wrong number or token. |

## Staff orders, POS and payments
| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/orders?page=1` | Administrator, Manager, Cashier, Kitchen | Newest first, 20 per page. Items: `{ number, status, type, createdAt, total, paid, items: [{ name, variant, addons, quantity }] }`. |
| POST | `/orders/{number}/status/{next}` | Administrator, Manager, Cashier, Kitchen | `204` on success, `404` unknown order, `409` invalid transition or concurrency conflict. Administrators/Managers may make any valid transition. Kitchen may only move to `Preparing` or `Ready`. Cashiers may make valid transitions except cancelling an order that is already `Preparing`. Others get `403`. |
| POST | `/pos/orders` | Administrator, Manager, Cashier | Header `Idempotency-Key` required (16-64 chars). Body `{ type, tableNumber?, lines }` with the same line shape as online orders. Dine-in needs `tableNumber` (`400 Enter the table number.`); `Delivery` is rejected at the counter (`400 Delivery is not supported at the counter yet.`). `200 { number, total }`. |
| POST | `/pos/orders/{number}/payment` | Administrator, Manager, Cashier | Body `{ method: Cash | Card, tendered }`. `200 { change }`; `404` unknown order; `409` underpayment (`Amount received is less than the total.`) or cancelled order. Card ignores `tendered` and charges the exact total. Paying an already-paid order returns the original `change`. |

`POST /orders` is also used for payment of online orders (same payment route).

## Kitchen and printing
| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/kitchen/orders` | Administrator, Manager, Kitchen | Active orders in `Confirmed`, `Preparing` or `Ready`, oldest first: `[{ number, status, type, tableNumber, createdAt, items: [{ name, variant, addons, quantity }] }]`. |
| GET | `/print/receipt/{number}` | Administrator, Manager, Cashier | `200` receipt data `{ restaurant, address, phone, receiptWidthMm, number, type, tableNumber, createdAt, items: [{ name, variant, addons, quantity, unitPrice, lineTotal }], subtotal, tax, deliveryFee, total, payment: { id, method, tendered, change } }`; restaurant details come from saved settings (or configuration defaults); `404` unknown; `409 The order is not paid yet.` |
| GET | `/print/kot/{number}` | Administrator, Manager, Cashier, Kitchen | `200 { number, type, tableNumber, createdAt, items: [{ name, variant, addons, quantity }] }`; `404` unknown. |

## Reports
| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Administrator, Manager | Both dates required; inclusive range up to 93 days, otherwise `400 Choose a range of up to 93 days.`. Includes paid, non-cancelled orders, with dates grouped in Pakistan time (UTC+5). Response `{ sales, orders, averageOrder, daily, products, categories, payments }`; list items are `{ label, value }`, top 10 for products/categories/payments. |

## Admin endpoints
Admin mutations return `204` on success. `ArgumentException` maps to `400`, EF persistence errors
(duplicate slug/SKU/name, concurrency) to `409`, model validation to `400`.

| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/admin/products` | Administrator, Manager | `[{ id, name, sku, description, category, isActive, isFeatured, price, largePrice }]`; `price`/`largePrice` come from the Regular/Large variants. |
| POST | `/admin/products` | Administrator, Manager | Body `{ name, sku, description?, category (slug), isActive, isFeatured, price, largePrice? }`. |
| PUT | `/admin/products/{id:int}` | Administrator, Manager | Same body; updates the product and Regular/Large variants. |
| POST | `/admin/categories` | Administrator, Manager | Body `{ name }`; slug generated from English letters/numbers, otherwise `400 The name needs English letters or numbers.`. |
| GET | `/admin/inventory` | Administrator, Manager | `[{ id, name, unit, quantity, low, history: [{ at, type, change, balance, reason }] }]`; `low` means quantity ≤ reorder level; history is the latest 5 transactions. |
| POST | `/admin/inventory` | Administrator, Manager | Body `{ name, unit, reorderLevel }`; new item starts at quantity 0. |
| POST | `/admin/inventory/{id:int}/stock` | Administrator, Manager | Body `{ type: In | Out | Adjustment, amount, reason }`; `Adjustment` sets the counted quantity. `400 Not enough stock.` when stock would go negative. |
| GET | `/admin/users` | Administrator | `[{ id, email, role, active }]`. |
| POST | `/admin/users` | Administrator | Body `{ email, password, role }`; role must be Administrator, Manager, Cashier or Kitchen; unknown role or Identity validation failure (including duplicate email) returns `400`. |
| POST | `/admin/users/{id}/active/{active}` | Administrator | `true` enables, `false` disables (lockout). Administrators cannot disable their own account (`400 You cannot disable your own account.`). Disabling does not revoke an already-issued token; it expires within 30 minutes. |

## Customers (admin)
Routes require Administrator or Manager. Mutations return `204`; validation and duplicate-phone
errors return `400` ProblemDetails.

| Method | Route | Notes |
|---|---|---|
| GET | `/admin/customers?search=` | `[{ id, name, phone, userId }]` ordered by name; `search` matches name or phone. |
| GET | `/admin/customers/{id:int}` | One customer; `404` unknown. |
| POST | `/admin/customers` | Body `{ name, phone, userId? }`; `phone` is `03` + 9 digits. Duplicate phone returns `400 A customer with this phone already exists.`. |
| PUT | `/admin/customers/{id:int}` | Same body; updates the customer; `400` unknown or duplicate phone. |
| DELETE | `/admin/customers/{id:int}` | `204`; existing orders keep their stored customer name/phone snapshot. |

## Settings
| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/settings` | Public | `200 { name, address, phone, taxRate, deliveryFee, receiptWidthMm }`. Returns the saved settings row, or configuration defaults (`Restaurant:Name|Address|Phone`, `Orders:TaxRate|DeliveryFee`, width 80) until saved. |
| PUT | `/admin/settings` | Administrator | Body `{ name, address?, phone?, taxRate, deliveryFee, receiptWidthMm }`; `taxRate` is a fraction (0.16 = 16%, 0..1), `deliveryFee` >= 0, `receiptWidthMm` 20..200. `204`. Saved values apply to new orders and receipt printing; existing orders keep stored totals. |

## Discounts
| Method | Route | Roles | Notes |
|---|---|---|---|
| POST | `/discounts/validate` | Public | Body `{ code, subtotal }`; `200 { valid, code, discountAmount, newTotal, message }`. Codes are case-insensitive; checks validity window, usage limit and minimum order. Validation never consumes the code. |
| GET | `/admin/discounts` | Administrator, Manager | `[{ id, code, type, value, validFrom, validTo, minOrder, usageLimit, timesUsed }]`, newest first. |
| POST | `/admin/discounts` | Administrator, Manager | Body `{ code, type: Percentage|FixedAmount, value, validFrom?, validTo?, minOrder?, usageLimit? }`. Codes are trimmed/uppercased; `Percentage` value 1..100; duplicate code returns `400`. `204`. |
| PUT | `/admin/discounts/{id:int}` | Administrator, Manager | Same body; updates the discount and keeps `timesUsed`. `204`. |
| DELETE | `/admin/discounts/{id:int}` | Administrator, Manager | `204`; `400` unknown id. |

Discounts are not applied to order totals or payments yet; redemption and usage counting arrive with
the checkout discount step.

## Billing
| Method | Route | Roles | Notes |
|---|---|---|---|
| GET | `/billing/orders/{number}` | Administrator, Manager, Cashier | `200` bill `{ number, status, type, tableNumber, createdAt, restaurant, address, phone, items: [{ name, variant, addons, quantity, unitPrice, lineTotal }], subtotal, tax, deliveryFee, total, paid, paymentMethod, tendered, change }`; works before and after payment; `404` unknown. |

## SignalR `/hubs/orders`
- Hub requires a staff JWT with role Administrator, Manager, Cashier or Kitchen. Browsers pass the token
  with `access_token` in the query string for WebSockets; the API accepts that query token only under
  `/hubs`.
- Server-to-client event: `OrdersChanged` (no payload), broadcast to all connected clients after a
  successful `POST` to `/api/v1/orders*` or `/api/v1/pos*` (order placed, status changed, POS order
  created, payment taken). The kitchen board reloads its list on this event; clients reload on
  reconnect. There are no server-side groups or order-specific events yet.

## Statuses and rules
- Order: `Pending -> Confirmed -> Preparing -> Ready -> Completed`; `Cancelled` allowed from `Pending`,
  `Confirmed` or `Preparing`. Paying a `Pending` order moves it to `Confirmed`.
- Stock transaction types: `In`, `Out`, `Adjustment`.
- Order numbers are `CD-yyMMdd-XXXXXXXX`; tracking tokens are random 192-bit values returned once at
  order creation.

## Planned work (not implemented)
The `ProductImage`, `ModifierGroup`, `ModifierOption`, `OrderItemModifier` and `KitchenTicket` tables
are schema-ready but have no endpoints. Planned but not exposed: auth refresh/logout,
`orders/quote`, `orders/{id}`, deals, modifiers, applying discounts to orders/bills, split
payments/invoices, customer accounts/loyalty/order history, and `reports/sales|products`.
