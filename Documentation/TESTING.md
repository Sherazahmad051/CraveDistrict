# Testing and production readiness

Last updated: 2027-01-01 (Phase 1 — quality gates, unit tests & CI baseline).

## Automated

One command verifies the whole solution from a clean PowerShell at the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\verify.ps1                 # everything
powershell -ExecutionPolicy Bypass -File .\verify.ps1 -SkipBackend    # frontend only
powershell -ExecutionPolicy Bypass -File .\verify.ps1 -SkipFrontend   # backend only
```

`verify.ps1` runs, in order: `dotnet tool restore`; `dotnet build CraveDistrict.sln -warnaserror`
(warnings are errors); `dotnet test CraveDistrict.sln --no-build`; the NuGet vulnerability audit
(`dotnet list CraveDistrict.sln package --vulnerable --include-transitive`, which fails the script
when the output reports vulnerable packages); `dotnet ef migrations has-pending-model-changes
--project CraveDistrict.Infrastructure --startup-project CraveDistrict.API --no-build`;
`npm run test:ci`; and `npm run build`. It runs `npm ci` first when `node_modules` is missing, prints
each step, and exits non-zero on the first failure. The last full run (2027-01-01) passed in 109 s
with 0 warnings / 0 errors.

Individual commands (from the repository root unless noted):

```powershell
cd Server
dotnet tool restore
dotnet build CraveDistrict.sln -warnaserror
dotnet test CraveDistrict.sln --no-build
dotnet list CraveDistrict.sln package --vulnerable --include-transitive
dotnet ef migrations has-pending-model-changes --project CraveDistrict.Infrastructure --startup-project CraveDistrict.API --no-build

cd ..\Client\crave-district-web
npm run test            # ng test (watch mode)
npm run test:ci         # ng test --watch=false (single run; used by verify.ps1 and CI)
npm run test:coverage   # single run + v8 coverage report (text summary, lcov, html in coverage/)
npm run build
```

### Backend tests

| Test project | Tests | Covers |
|---|---:|---|
| `Server/CraveDistrict.Domain.Tests` | 14 | Order status transitions/history, discount snapshot/total recalculation and discount guards (blank code, over-subtotal, applied twice), payments and change, starting price, stock in/out/adjustment and negative-stock guard |
| `Server/CraveDistrict.Application.Tests` | 30 | `OrderService` pricing/delivery/idempotency/validation plus promo codes (percentage before tax, fixed amount keeping delivery fee, invalid/usage-limit rejection without saving, idempotent retry counting once), `PosService` counter rules/payment/discount code, `ProductService` mapping and lookup, `SettingsService` defaults/update/validation, `CustomerService` CRUD/search, `DiscountService` CRUD/validation rules, `BillingService` bill mapping with discount |
| `Server/CraveDistrict.Infrastructure.Tests` | 5 | `ReportQuery` totals/exclusions/empty day, every planned entity mapped to its table, `DateTimeService` |
| `Server/CraveDistrict.API.IntegrationTests` | 93 | 13 feature tests (public catalogue, settings defaults, discount validation, order with promo priced on the server and usage counted once on retry, unknown promo code rejected, admin/auth challenges for customers/discounts/billing, CORS preflight, tracking 404) plus 80 baseline access-control/validation cases in `AuthAccessTests.cs`: anonymous `401` on 22 staff routes, garbage bearer `401`, wrong-role `403` for 22 role/route combinations, allowed-role `200`/`404` for 16 combinations, unknown login `401`, malformed login `400`, order `Idempotency-Key`/body validation `400` with no order saved, POS key/body/counter-rule `400` with detail strings, malformed payment body `400`, unknown status name `400`, malformed promo validation `400` |

Total: **142 backend tests**. The integration tests use `WebApplicationFactory` with an in-memory
database (no SQL Server and no seeding) and run in the `Testing` environment; `ApiFactory.JwtKey` is
a test-only HS256 key so `AuthAccessTests` can mint tokens with `JsonWebTokenHandler` and a chosen
role without touching Identity or SQL.

### Frontend tests

The Angular client has a unit/component test target in `angular.json` using
`@angular/build:unit-test` with `runner: "vitest"`, `polyfills: []` and `tsconfig.spec.json`
(happy-dom is selected automatically as the DOM environment). Test files are co-located
`*.spec.ts` next to the code under test and excluded from `tsconfig.app.json`, so the production
build and lazy chunks are unaffected. Dev dependencies: `vitest` 5.1.2, `happy-dom` 21.0.4,
`@vitest/coverage-v8` 5.1.2 (0 vulnerabilities).

| Spec file | Tests | Covers |
|---|---:|---|
| `core/auth/auth.store.spec.ts` | 8 | JWT role/expiry/subject parsing (array and single role claims, both claim URIs, whitespace-only roles dropped), `isAuthenticated`/`hasRole`, `setToken`/`clear` |
| `core/guards/guards.spec.ts` | 12 | `adminGuard`/`kitchenGuard`/`staffGuard` redirects, `roleGuard` for Administrator/Manager/Cashier/Kitchen, `permissionGuard` redirect target |
| `features/storefront/cart/cart.store.spec.ts` | 12 | Merge of identical lines, quantity clamp, removal, subtotal/count, persistence, stale or corrupt `localStorage` handling |
| `features/pos/pos.store.spec.ts` | 13 | Idempotency-key rotation on ticket/promo change, retry reuses the key, reset clears promo and key, error messages keep the ticket |
| `features/orders/order.store.spec.ts` | 6 | Same payload reuses the key, changed payload rotates it, errors keep the cart |
| `features/billing/receipts/receipt-slip.spec.ts` | 7 | Receipt rendering incl. discount row and totals |
| `shared/validators/phone.validator.spec.ts` | 3 | Phone validator acceptance/rejection |
| `features/kitchen/preparation-status/preparation-status.spec.ts` | 3 | Kitchen status labels and helpers |

Total: **62 client tests in 8 files** (~4.5 s for `npm run test:ci`). Coverage baseline from
`npm run test:coverage` (v8, `src/app/**/*.ts`, specs/config/environments excluded): statements
35.67% (325/911), branches 48.62% (141/290), functions 25.49% (77/302), lines 29.2% (198/678).
Reports are written to `Client/crave-district-web/coverage/` (gitignored). Coverage will rise as
later phases add specs; it is reported, not gated, in Phase 1.

### CI

`.github/workflows/ci.yml` runs on pushes to `master`, pull requests and manual dispatch, with
`contents: read` permissions and a concurrency group that cancels superseded runs:

- **Backend (.NET 10)** — `ubuntu-latest`, `dotnet-version: '10.0.x'`, working directory `Server`:
  `dotnet tool restore`, `dotnet build CraveDistrict.sln -warnaserror`,
  `dotnet test CraveDistrict.sln --no-build`, NuGet audit (fails on `has the following vulnerable
  packages`), and `dotnet ef migrations has-pending-model-changes ... --no-build`.
- **Frontend (Angular 22)** — `ubuntu-latest`, Node 26 with npm cache on
  `Client/crave-district-web/package-lock.json`: `npm ci`, `npm run test:ci`, `npm run build`, then
  uploads `dist/` as the `crave-district-web-dist` artifact (7-day retention).

The workflow YAML parsed cleanly with `js-yaml` (`npx --yes js-yaml .github/workflows/ci.yml`, exit
0).

**First GitHub Actions run** (`53129847185`, on `fb6b77b`): the **Frontend (Angular 22)** job passed
all steps (install, unit tests, production build, artifact upload). The **Backend (.NET 10)** job
passed checkout, tool restore, build `-warnaserror`, tests and NuGet audit, then **failed at the EF
pending-model check**: unlike a developer machine, GitHub runners have no `Jwt:Key` user-secret, and
`dotnet ef` starts the API's `Program.cs` design-time host which requires `Jwt:Key` (reproduced
locally with an empty `APPDATA`: `Missing setting 'Jwt:Key'`; with a dummy `Jwt__Key` the check
passes). Fixed in the workflow by giving **only that step** throwaway `Jwt__Key` and
`ConnectionStrings__Default` environment values (`has-pending-model-changes` never opens a
database); the action versions were also bumped off the deprecated Node 20 runtime
(`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`, `upload-artifact@v7`). The confirming run is
triggered by the follow-up push; record its result here once it finishes.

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
  the seeded Zinger Burger, and logged no console errors.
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

### Phase 1 signed-in QA (2027-01-01)

Setup: CLI API in Development on `https://localhost:7100`; Angular dev server on
`http://localhost:4200`; four throwaway staff accounts (`qa.admin`, `qa.manager`, `qa.cashier`,
`qa.kitchen` @ `crave.test`) created through `POST /api/v1/admin/users` using the seeded admin
login read from user-secrets in memory. Local browser timezone Asia/Karachi (UTC+5). All QA rows
were deleted afterwards (see "Cleanup" below). **Result: all checks passed; no high or medium
defects found.**

**Admin -> Discounts (signed in as QA Administrator via `/admin/login` → `/admin/products` → SPA nav "Discounts")**
- Empty state: page showed the add form (Code, Type Percentage/Fixed amount, Value, Minimum order,
  Usage limit, Valid from/Valid to) and `No promo codes yet.`
- Create percentage: entered `qapct10`, Percentage, value `10`, min order `0`, no usage limit, local
  dates `2027-01-01T14:53` → `2027-01-31T15:53` (default browser zone Asia/Karachi).
  `POST /api/v1/admin/discounts` → `204`; status `Saved.`; row appeared as
  `QAPCT10 | 10% off | min order Rs. 0 | used 0 | from 01 Jan 2027, 14:53 | until 31 Jan 2027, 15:53`.
  The following `GET` returned UTC `validFrom: "2027-01-01T09:53:00Z"`, `validTo:
  "2027-01-31T10:53:00Z"` (correct conversion from local time).
- Edit round-trip: clicking Edit prefilled code `QAPCT10`, Percentage, value `10`, min order `0`,
  usage limit blank and both dates back as `2027-01-01T14:53` / `2027-01-31T15:53`; buttons changed
  to `Update code` / `Cancel`. Submitting with value `15`, min order `200`, usage limit `25` sent
  `PUT` body `{ code: "QAPCT10", type: "Percentage", value: 15, minOrder: 200, usageLimit: 25,
  validFrom: "2027-01-01T09:53:00.000Z", validTo: "2027-01-31T10:53:00.000Z" }` → `204`, status
  `Saved.`, row updated to `QAPCT10 | 15% off | min order Rs. 200 | used 0 / 25 | from 01 Jan 2027,
  14:53 | until 31 Jan 2027, 15:53` and the form reset to `Add code`.
- Create fixed amount: `qafix50`, Fixed amount, value `50`, min order `300`, usage limit `5`, no
  dates → row `QAFIX50 | Rs. 50 off | min order Rs. 300 | used 0 / 5`.
- Server validation: `qabad` at `150%` → `POST` returned `400` ProblemDetails
  `{"status":400,"detail":"A percentage discount must be between 0 and 100."}`; the message was
  shown in the status region, the form kept the input, and no row was added.
- Duplicate code: adding `QAPCT10` again → `400` detail `A discount with this code already exists.`
  shown in the status region; no duplicate row.
- Delete with confirmation: clicking Delete asked `Delete promo code QAFIX50?`. Dismissing kept the
  row. Accepting removed it (`Saved.`, `DELETE /api/v1/admin/discounts/5`), leaving only `QAPCT10`.
- No console errors on the screen; the accessibility snapshot tool truncated this page, so DOM
  state and a screenshot were used for verification.

**POS (signed in as QA Cashier via `/pos/login` → `/pos/billing`)**
- Added Zinger Burger (Regular, Rs. 450) to the ticket; ticket showed `1 x Zinger Burger (Regular)`.
- Invalid promo: typed `NOPE99` in "Promo code (optional)" and clicked `Create order (F9)` →
  `POST /api/v1/pos/orders` → `400`; status showed `Promo code not found.`; ticket and promo input
  were kept; no payment panel was opened.
- Valid promo: typed `QAPCT10` and clicked `Create order (F9)` → `POST` body `{ type: "Takeaway",
  tableNumber: null, lines: [{ productId: 1, variantId: 1, addonIds: [], quantity: 1 }],
  discountCode: "QAPCT10" }` → `200` `{ number: "CD-270101-6416A54A", subtotal: 450.00,
  discountCode: "QAPCT10", discountAmount: 67.50, total: 382.50 }`. Payment panel showed
  `CD-270101-6416A54A: Rs. 382.5` and `Subtotal Rs. 450 | QAPCT10 saves Rs. 67.5`.
- Payment: entered cash received `500` and clicked `Take cash` → `POST .../payment` `{ method:
  "Cash", tendered: 500 }` → `200` `{ change: 117.50 }`; status `CD-270101-6416A54A paid. Change:
  Rs. 117.5`; ticket cleared; links `Print receipt` (`/print/receipt/CD-270101-6416A54A`) and
  `Print kitchen ticket` (`/print/kot/CD-270101-6416A54A`) shown.
- POS Orders history (`/pos/orders`): row `CD-270101-6416A54A | Confirmed | Rs. 382.5 | Paid |
  QAPCT10 -Rs. 67.5` with Kitchen ticket / Receipt links; the existing website order
  `CD-270101-F6EC1407 | Pending | Rs. 1,600 | Unpaid` was also listed, as expected.
- Receipt print view (`/print/receipt/CD-270101-6416A54A`): showed `Receipt #4`, items, `Subtotal
  450`, `Discount (QAPCT10) -67.5`, `Tax 0`, `Delivery 0`, `TOTAL Rs. 382.5`, `Cash received 500`,
  `Change 117.5`; no console errors (the only console error earlier in the session was the expected
  `400` from the invalid promo attempt, logged by the browser).
- Database check for the QA order: `Orders` row Subtotal 450.00, DiscountCode QAPCT10,
  DiscountAmount 67.50, Total 382.50, Status Confirmed (1); `Payment` row OrderId 7, Method 0
  (Cash), Amount 382.50, Tendered 500.00, Change 117.50; `Discount.QAPCT10.TimesUsed` = 1 with
  UsageLimit 25.

**Role redirects (SPA navigation via `history.pushState` + `popstate`, so the in-memory session is kept)**
- Cashier: `/admin/products` → `/admin/login`; `/kitchen/orders` → `/kitchen/login`; `/pos/billing`
  and `/pos/dashboard` allowed.
- Manager (signed in via `/pos/login`): `/admin/users` and `/admin/settings` → `/admin/products`;
  allowed `/admin/products`, `/admin/discounts`, `/admin/customers`, `/admin/inventory`,
  `/admin/reports` (`From / To / Show`), `/admin/dashboard`, `/admin/orders` (known placeholder
  `This screen is not built yet.`), `/kitchen/orders`, `/pos/billing`.
- Kitchen (signed in via `/kitchen/login` → `/kitchen/orders`): `/pos/billing` → `/pos/login`;
  `/admin/products` → `/admin/login`; `/kitchen/orders` allowed; the board listed
  `CD-270101-6416A54A`, SignalR reached `Live` with no console errors, and the hub connection
  (`POST /hubs/orders/negotiate` then `wss://localhost:7100/hubs/orders?...`) succeeded.
- Administrator (signed in via `/admin/login` → `/admin/products`): allowed `/admin/users`,
  `/admin/settings`, `/admin/inventory`, `/admin/customers`, `/admin/orders` (placeholder),
  `/admin/reports`, `/admin/discounts`, `/pos/billing`, `/kitchen/orders`.

**Known behaviour noted during QA (not defects; mapped to later phases)**
- Page refresh signs staff out (in-memory JWT, no refresh tokens) — Phase 2.
- `/admin/orders` is still a placeholder screen — Phase 6.
- The SignalR access token appears in the hub URL query string (by design for WebSockets; server
  log redaction is planned) — Phase 3.
- The kitchen board briefly shows `Not live: press Refresh` until the hub handshake completes, then
  switches to `Live` — expected asynchronous connection state.

**Cleanup**: deleted QA order Id 7 (`CD-270101-6416A54A`) with its Payment, OrderItem and
OrderStatusHistory rows; deleted discount `QAPCT10`; deleted the four `qa.*@crave.test` users with
their Identity claims/logins/roles/tokens (SQL Server requires `SET QUOTED_IDENTIFIER ON` / `sqlcmd
-I` for `AspNetUsers` deletes). Verified resulting state: Orders 1, OrderItem 2, Payment 0,
OrderStatusHistory 0, KitchenTicket 0, Discount 0, Categories 11, Products 1, ProductVariant 2,
ProductAddon 3, AspNetUsers 1, AspNetRoles 4, InventoryItem 0, Customer 0, RestaurantSetting 0.
The remaining order is the user's own website order `CD-270101-F6EC1407` (untouched). The CLI API
was stopped afterwards so port 7100 is free for Visual Studio.

## Manual
Frontend checklist (after `start.ps1`, API + `ng serve` running):
- [ ] Public pages `/`, `/menu`, `/menu/:category`, `/product/:slug`, `/cart`, `/checkout`, `/about`
      and an unknown URL render in the public layout; header/footer links work
- [ ] Staff logins at `/pos/login`, `/kitchen/login`, `/admin/login` land on `/pos/billing`,
      `/kitchen/orders` and `/admin/products`; guarded URLs redirect to the right login when signed out
      (Phase 1 QA verified the three landing pages and `/admin/*` redirect when signed out; POS and
      Kitchen signed-out redirects still to be walked manually)
- [x] Role redirects: Cashier to `/admin/products` → `/admin/login`; Kitchen to `/admin/*` →
      `/admin/login`; Manager to `/admin/users` or `/admin/settings` → `/admin/products` (Phase 1 QA)
- [ ] POS: add item, F9/Create order, cash and card payment, leave-unpaid then pay from Orders;
      retry after stopping the API gives no duplicate order or payment (cash payment verified in
      Phase 1 QA; card, leave-unpaid and retry offline still to be walked)
- [ ] Checkout: validation messages for phone/address; retry after failure reuses the same order;
      an applied promo code shows the server estimate, Enter applies without submitting, an
      unknown code shows `Promo code not found.`, and removing/changing cart lines clears it
- [x] POS promo: create order with a valid promo code → payment panel and POS history show the
      discount and the reduced total; an invalid code keeps the ticket open and shows the detail
      (Phase 1 signed-in QA)
- [x] Admin → Discounts (Administrator/Manager): add, edit (dates round-trip in local time),
      delete with confirmation, list shows usage; a new code applies at checkout/POS and its
      receipt shows `Discount (CODE)` (Phase 1 signed-in QA as Administrator; Manager access checked
      by route redirect only)
- [ ] Kitchen board updates live via SignalR, shows elapsed time and ember border at 15 minutes, and
      recovers after an API restart (status line switches between Live and Not live) (live SignalR
      connection verified in Phase 1 QA; elapsed/ember highlight, cross-client live update and
      API-restart recovery still to be walked)
- [ ] Print routes `/print/receipt/:number` and `/print/kot/:number`: Back, 58mm/80mm width switch,
      print preview hides the toolbar (receipt content verified in Phase 1 QA; width switch and
      print preview still to be walked)
- [ ] Admin products/categories/users/inventory/customers/discounts/settings forms show “Saved.”
      or the API detail; reports date range loads; Orders still shows its placeholder page (discounts
      verified in Phase 1 QA; other forms only loaded)
- [ ] Admin Settings saves restaurant profile, tax rate, delivery fee and receipt width as an
      Administrator, and new POS orders use the saved values
- [ ] Website at 360px, tablet and desktop widths; keyboard only; visible focus; reduced motion
- [ ] Receipt and ticket on the real 58mm or 80mm printer (paper QA still pending)
- [ ] Lighthouse on the home and menu pages
- [ ] Database backup taken and restored once
- [ ] Fresh-machine `setup.ps1` -> `start.ps1` -> `smoke-test.ps1` on a clean checkout

## Must be fixed before real use
- Refresh tokens, logout and token revocation; a disabled user's token remains valid for up to 30
  minutes. No password reset flow yet (Phase 2).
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
- Real SQL Server integration tests and browser E2E tests: backend integration tests still use
  in-memory EF (real SQL integration is planned in a later phase of `COMPLETION_PLAN.md`), and
  there is no Playwright/axe/visual suite yet (Phase 14). Angular unit tests now exist (62 tests in
  8 spec files) and signed-in QA covered Admin Discounts, the POS promo/payment/receipt flow and
  role redirects; remaining client test depth grows with each phase.
