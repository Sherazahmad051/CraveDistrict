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
| `Server/CraveDistrict.Domain.Tests` | 12 | Order status transitions/history, payments and change, starting price, stock in/out/adjustment and negative-stock guard |
| `Server/CraveDistrict.Application.Tests` | 23 | `OrderService` pricing/delivery/idempotency/validation, `PosService` counter rules/payment, `ProductService` mapping and lookup, `SettingsService` defaults/update/validation, `CustomerService` CRUD/search, `DiscountService` CRUD/validation rules, `BillingService` bill mapping |
| `Server/CraveDistrict.Infrastructure.Tests` | 5 | `ReportQuery` totals/exclusions/empty day, every planned entity mapped to its table, `DateTimeService` |
| `Server/CraveDistrict.API.IntegrationTests` | 11 | Real HTTP pipeline with `WebApplicationFactory` and an in-memory database: public catalogue, settings defaults, discount validation, admin/auth challenges for customers/discounts/billing, CORS preflight, tracking 404 |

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
- [ ] Checkout: validation messages for phone/address; retry after failure reuses the same order
- [ ] Kitchen board updates live via SignalR, shows elapsed time and ember border at 15 minutes, and
      recovers after an API restart (status line switches between Live and Not live)
- [ ] Print routes `/print/receipt/:number` and `/print/kot/:number`: Back, 58mm/80mm width switch,
      print preview hides the toolbar
- [ ] Admin products/categories/users/inventory/customers/settings forms show “Saved.” or the API
      detail; reports date range loads; Orders still shows its placeholder page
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
- Refunds, cancellation of paid orders, applying discounts to order totals/bills and discount usage
  counting (promo codes are managed and validated only).
- Store a hash of the tracking token instead of the token itself.
- Real SQL Server integration tests and Angular unit/e2e tests (frontend currently has no automated
  tests; backend integration tests use in-memory EF). Client auth, cart, checkout, POS and kitchen
  guard/state code was restructured but only the production build and the login/JWT role check have
  been run so far; see `FRONTEND_ARCHITECTURE.md` section 9 for the browser checklist.
