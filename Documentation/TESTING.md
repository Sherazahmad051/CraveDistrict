# Testing and production readiness

## Automated
Run from the repository root unless noted.

```powershell
cd Server
dotnet build CraveDistrict.sln
dotnet test CraveDistrict.sln
dotnet list CraveDistrict.sln package --vulnerable --include-transitive
dotnet ef migrations has-pending-model-changes --project CraveDistrict.Infrastructure --startup-project CraveDistrict.API --no-build

cd ..\Client\crave-district-web
npm run build
```

| Test project | Tests | Covers |
|---|---:|---|
| `Server/CraveDistrict.Domain.Tests` | 14 | Order status transitions/history, discount snapshot/total recalculation and discount guards (blank code, over-subtotal, applied twice), payments and change, starting price, stock in/out/adjustment and negative-stock guard |
| `Server/CraveDistrict.Application.Tests` | 30 | `OrderService` pricing/delivery/idempotency/validation plus promo codes (percentage before tax, fixed amount keeping delivery fee, invalid/usage-limit rejection without saving, idempotent retry counting once), `PosService` counter rules/payment/discount code, `ProductService` mapping and lookup, `SettingsService` defaults/update/validation, `CustomerService` CRUD/search, `DiscountService` CRUD/validation rules, `BillingService` bill mapping with discount |
| `Server/CraveDistrict.Infrastructure.Tests` | 5 | `ReportQuery` totals/exclusions/empty day, every planned entity mapped to its table, `DateTimeService` |
| `Server/CraveDistrict.API.IntegrationTests` | 13 | Real HTTP pipeline with `WebApplicationFactory` and an in-memory database: public catalogue, settings defaults, discount validation, order with promo priced on the server and usage counted once on retry, unknown promo code rejected, admin/auth challenges for customers/discounts/billing, CORS preflight, tracking 404 |

The integration tests use an in-memory database (no SQL Server and no seeding) and run in the
`Testing` environment.

## Live checks
- Start the API (`.\start.ps1` or `dotnet run --project CraveDistrict.API --launch-profile https`
  from `Server`, after trusting the development certificate with `dotnet dev-certs https --trust`).
- `.\smoke-test.ps1` runs against `https://localhost:7100` and creates a **real test order** — use a
  development database only. It checks menu load, idempotent order creation, server total, tracking
  token, admin auth, underpayment rejection, cash change, status flow, receipt and report inclusion.
- The full verification performed for this restructure made 64 live checks across catalogue, login,
  orders, tracking, payments, status transitions, POS, kitchen, receipt/KOT, reports, admin
  products/categories/inventory/users, RBAC and SignalR negotiate. Test rows were cleaned afterwards.
- After the frontend restructure the live API was started again in Development and the seeded
  administrator login returned a JWT whose role claim is
  `http://schemas.microsoft.com/ws/2008/06/identity/claims/role = Administrator`.
- After binding the frontend environment files and adding the backend features, live checks covered
  Swagger (28 paths), `GET /api/v1/settings` defaults, admin customers CRUD and duplicate-phone
  `400`, admin discounts CRUD and `POST /api/v1/discounts/validate`, admin settings update,
  authenticated `GET /api/v1/billing/orders/CD-NOPE` -> `404`, and CORS preflight from
  `http://localhost:4200` -> `204` with `Access-Control-Allow-Origin`. Test rows were deleted
  afterwards to restore the clean seeded database.
- Browser check: `http://localhost:4200/menu` loaded from the running dev server with direct
  requests to `https://localhost:7100/api/v1/categories` and `/api/v1/products?pageSize=100`, showed
  the seeded Zinger Burger, and logged no console errors. The full manual checklist below is still
  pending.
- Discount application live checks (Development API from the CLI, admin JWT from user-secrets read
  in memory): created promo `' save10 '` → `SAVE10` (admin list returned UTC `Z` timestamps);
  validate `Save10` on `1000` → `100.00` off / `900.00`; online order (Regular + Extra Cheese ×2,
  subtotal `1060.00`) → discount `106.00`, total `954.00`, same order on same-key retry; tracking,
  staff order list, receipt and bill all returned the discount snapshot; POS order (Large,
  `550.00`) → discount `55.00`, total `495.00`, cash `1000` → change `505.00`; unknown code →
  `400 Promo code not found.` with no order saved; `timesUsed` = `2` after 2 orders + 1 retry + 1
  validate; DELETE → `204`; test rows deleted and seeded counts restored (Orders 0, Payment 0,
  Discount 0, etc.); CLI API stopped so port 7100 is free.
- Discount checkout browser check (Angular dev server on `http://localhost:4200`, temporary
  SQL-inserted 10% code `BROWSER10`, API not running): added Zinger Burger to the cart, opened
  `/checkout` (showed `Subtotal: Rs. 450`), pressed Enter in the promo input → the form was not
  submitted and the page showed `BROWSER10 saves Rs. 45. After discount: Rs. 405 (tax and delivery
  are added by the server).` with the input disabled and Remove shown; Place order navigated to
  `/track/CD-270101-9EDA704B?token=…` showing `Discount (BROWSER10): - Rs. 45` and `Total: Rs.
  405`; cart cleared; no console errors. Test order and `BROWSER10` were removed afterwards.
  Not yet browser-checked while signed in: `/admin/discounts` screen and the POS promo input
  (their APIs were checked live).

## Manual
Frontend checklist (after `start.ps1`, API + `ng serve` running):
- [ ] Public pages `/`, `/menu`, `/menu/:category`, `/product/:slug`, `/cart`, `/checkout`, `/about`
      and an unknown URL render in the public layout; header/footer links work
- [ ] Staff logins at `/pos/login`, `/kitchen/login`, `/admin/login` land on `/pos/billing`,
      `/kitchen/orders` and `/admin/products`; guarded URLs redirect to the right login when signed out
- [ ] Role redirects: Cashier to `/admin/products` → `/admin/login`; Kitchen to `/admin/*` →
      `/admin/login`; Manager to `/admin/users` or `/admin/settings` → `/admin/products`
- [ ] POS: add item, F9/Create order, cash and card payment, leave-unpaid then pay from Orders;
      retry after stopping the API gives no duplicate order or payment
- [ ] Checkout: validation messages for phone/address; retry after failure reuses the same order;
      an applied promo code shows the server estimate, Enter applies without submitting, an
      unknown code shows `Promo code not found.`, and removing/changing cart lines clears it
- [ ] POS promo: create order with a valid promo code → payment panel and POS history show the
      discount and the reduced total; an invalid code keeps the ticket open and shows the detail
- [ ] Admin → Discounts (Administrator/Manager): add, edit (dates round-trip in local time),
      delete with confirmation, list shows usage; a new code applies at checkout/POS and its
      receipt shows `Discount (CODE)`
- [ ] Kitchen board updates live via SignalR, shows elapsed time and ember border at 15 minutes, and
      recovers after an API restart (status line switches between Live and Not live)
- [ ] Print routes `/print/receipt/:number` and `/print/kot/:number`: Back, 58mm/80mm width switch,
      print preview hides the toolbar
- [ ] Admin products/categories/users/inventory/customers/discounts/settings forms show “Saved.”
      or the API detail; reports date range loads; Orders still shows its placeholder page
- [ ] Admin Settings saves restaurant profile, tax rate, delivery fee and receipt width as an
      Administrator, and new POS orders use the saved values
- [ ] Website at 360px, tablet and desktop widths; keyboard only; visible focus; reduced motion
- [ ] Receipt and ticket on the real 58mm or 80mm printer (paper QA still pending)
- [ ] Lighthouse on the home and menu pages
- [ ] Database backup taken and restored once
- [ ] Fresh-machine `setup.ps1` -> `start.ps1` -> `smoke-test.ps1` on a clean checkout

## Must be fixed before real use
- Refresh tokens, logout and token revocation; a disabled user's token remains valid for up to 30
  minutes. No password reset flow yet.
- Production hosting: HTTPS, same-origin proxy for `/api` and `/hubs`, secrets from environment
  variables, production migration/first-admin procedure (migrations and seeding currently run only in
  Development), and protection of `/hubs` access tokens in server logs.
- Rate limiting is per-connection IP; make it proxy-aware and extend it to tracking/login abuse cases.
- Refunds and cancellation of paid orders (not implemented).
- Discount redemption concurrency: `Discount.TimesUsed` is a plain increment after the order is
  saved, so two distinct simultaneous orders can redeem the last use of a limited code. Sequential
  orders stop at the limit, and an idempotent retry never counts twice. Fix with a conditional
  update (`WHERE TimesUsed < UsageLimit`) or rowversion plus an atomic order+redemption transaction.
- Store a hash of the tracking token instead of the token itself.
- Real SQL Server integration tests and Angular unit/e2e tests (frontend currently has no automated
  tests; backend integration tests use in-memory EF). Client auth, cart, checkout promo, POS and
  kitchen guard/state code has been built and the checkout promo path was browser-checked; the
  signed-in admin discounts screen, POS promo input, cart math and guards still need browser/unit
  coverage — see `FRONTEND_ARCHITECTURE.md` section 9 and the manual checklist above.
