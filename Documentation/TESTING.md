# Testing and production readiness

Last updated: 2027-01-02 (UI/UX rebuild areas A–G applied and verified; includes Phase 2 session & access security and Phase C order quote/tracking additions).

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
each step, and exits non-zero on the first failure. The last full run (2027-01-02, Phase 2) passed
in 111 s with 0 warnings / 0 errors.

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
| `Server/CraveDistrict.Application.Tests` | 32 | `OrderService` pricing/delivery/idempotency/validation plus promo codes (percentage before tax, fixed amount keeping delivery fee, invalid/usage-limit rejection without saving, idempotent retry counting once), order quote (`QuoteAsync` matches placement pricing, saves nothing and never redeems the code), `PosService` counter rules/payment/discount code, `ProductService` mapping and lookup, `SettingsService` defaults/update/validation, `CustomerService` CRUD/search, `DiscountService` CRUD/validation rules, `BillingService` bill mapping with discount |
| `Server/CraveDistrict.Infrastructure.Tests` | 8 | `ReportQuery` totals/exclusions/empty day, `DateTimeService`, every planned entity mapped to its table (now including `RefreshToken`), `RefreshTokenCodec` (64-byte random token, 86-char base64url, SHA-256 lowercase hex, hash round-trip and uniqueness) |
| `Server/CraveDistrict.API.IntegrationTests` | 117 | 15 feature tests (public catalogue, settings defaults, discount validation, order with promo priced on the server and usage counted once on retry, unknown promo code rejected, admin/auth challenges for customers/discounts/billing, CORS preflight, tracking 404, plus the Phase C `POST /api/v1/orders/quote` preview and the expanded tracking payload with type/totals/items/status history) plus 89 baseline access-control/validation cases in `AuthAccessTests.cs` (anonymous `401` on staff routes incl. the new admin reset-password/role/change-password routes, garbage bearer `401`, wrong-role `403` for role/route combinations, allowed-role `200`/`404`, unknown/malformed login `400`, order `Idempotency-Key`/body validation `400` with no order saved, POS key/body/counter-rule `400` with detail strings, malformed payment body `400`, unknown status name `400`, malformed promo validation `400`) plus 13 Phase 2 session tests in `SessionAuthTests.cs` (login sets `{ accessToken }` + HttpOnly/Secure/SameSite=None/Path cookie; refresh rotates the cookie and rejects replay + revokes the family; logout revokes and is idempotent; change-password revokes other sessions, rejects a wrong current password with `Current password is incorrect.` and validates the password policy; admin reset-password and role change revoke sessions, block self role change and unknown roles; disable/enable blocks login and old tokens; stale `stamp` returns `401` with `The session is no longer valid. Sign in again.`) |

Total: **171 backend tests** (167 at Phase 2 + 2 quote + 2 tracking detail). The integration tests use `WebApplicationFactory` with an in-memory
database (no SQL Server and no seeding) and run in the `Testing` environment; `ApiFactory` ignores
`InMemoryEventId.TransactionIgnoredWarning` for the transaction in role changes. `ApiFactory.JwtKey`
is a test-only HS256 key; `AuthAccessTests` mints stamp-less tokens with `JsonWebTokenHandler` and a
chosen role (JWT `OnTokenValidated` skips tokens without a `stamp` claim, so they still work without
Identity seeding), while `SessionAuthTests` signs in through the real endpoints to get stamped
tokens/cookies.

### Frontend tests

The Angular client has a unit/component test target in `angular.json` using
`@angular/build:unit-test` with `runner: "vitest"`, `polyfills: []` and `tsconfig.spec.json`
(happy-dom is selected automatically as the DOM environment). Test files are co-located
`*.spec.ts` next to the code under test and excluded from `tsconfig.app.json`, so the production
build and lazy chunks are unaffected. Dev dependencies: `vitest` 5.1.2, `happy-dom` 21.0.4,
`@vitest/coverage-v8` 5.1.2 (0 vulnerabilities).

| Spec file | Tests | Covers |
|---|---:|---|
| `core/auth/auth.store.spec.ts` | 8 | JWT role/expiry/subject parsing (array and single role claims, both claim URIs, whitespace-only roles dropped), `expiresAt`, `isAuthenticated`/`hasRole`, replacing/clearing the session |
| `core/auth/auth.service.spec.ts` | 20 | Login stores the token; restore silent without cookie / exchanges cookie / keeps in-memory session / stays quiet when offline; single-flight refresh shared by concurrent callers; transient refresh keeps the session; logout clears + revokes + area login + swallows network errors; change-password posts with bearer and clears on success, stays quiet on validation error; `handleSessionExpired` notifies/redirects once and does nothing for guests; `loginUrlFor`; proactive timer fires before expiry, refreshes halfway for short tokens, ends session on 401, retries in 30 s on transient failure; logout stops the timer |
| `core/interceptors/auth.interceptor.spec.ts` | 9 | Bearer only on API requests (not auth endpoints/foreign URLs); guest 401 not refreshed/toasted; concurrent 401s share one refresh and retry with the new token; refresh 401 ends the session with one notice; retried 401 ends the session; transient refresh failure keeps session and surfaces the original 401; 403 does not clear; 5xx/network toasts; failed login stays inline with no toast/navigation |
| `core/guards/guards.spec.ts` | 12 | `adminGuard`/`kitchenGuard`/`staffGuard` redirects, `roleGuard` for Administrator/Manager/Cashier/Kitchen, `permissionGuard` redirect target, permission map |
| `core/services/theme.service.spec.ts` | 4 | Light default with `data-theme` marked even when the OS prefers dark; toggling persists `crave-theme`; saved dark preference restored; `system` mode follows and reacts to OS changes |
| `shared/directives/reveal.directive.spec.ts` | 3 | Reveals immediately for reduced motion or when `IntersectionObserver` is missing; waits for intersection, reveals once and disconnects |
| `shared/ui/inputs/field.spec.ts` | 2 | `app-field` wires label/`for` and hint, replaces the hint with the error; shared button and badge classes |
| `shared/ui/modals/confirm-dialog.spec.ts` | 4 | Nothing rendered until requested; confirm resolves `true`; cancel and Escape resolve `false`; a new request cancels the pending one |
| `shared/ui/quantity-stepper/quantity-stepper.spec.ts` | 3 | Emits one step up/down inside bounds; disables at each bound; disables both when disabled |
| `shared/ui/session-menu/session-menu.spec.ts` | 2 | Renders nothing for guests; shows Change password + Sign out for a signed-in session |
| `shared/validators/phone.validator.spec.ts` | 3 | Phone validator acceptance/rejection; empty values left to `required` |
| `features/catalog/catalog-api.spec.ts` | 4 | Loads categories + first product page with string ids and no fallback data; failure keeps the list empty and recovers on retry; `loadMore` appends and stops on a short page; a failed `loadMore` keeps existing products and can retry |
| `features/storefront/home/home.spec.ts` | 6 | Brand hero, live categories and dishes; featured fallback to the first dishes; loading skeletons; error + retry; empty menu state; copy only describes real capabilities |
| `features/storefront/cart/cart.store.spec.ts` | 12 | Merge of identical lines, quantity clamp, removal, subtotal/count, persistence, stale or corrupt `localStorage` handling |
| `features/storefront/product-details/product-details.spec.ts` | 5 | Dish, options and running price with quantity/extras; adds the chosen variant/extras/quantity and opens the cart; loading; retryable catalogue error; not-on-the-menu state |
| `features/storefront/checkout/checkout.spec.ts` | 6 | Server quote totals; inline field errors block an incomplete order; Delivery requires an address and re-quotes; places the order and disables the button while sending; promo apply shows the discount and re-quotes; quote skeleton and failed-preview fallback that still allows ordering |
| `features/storefront/order-tracking/order-tracking.spec.ts` | 4 | Status timeline, items and server totals; cancelled banner with cancellation time; missing/incomplete link explained without an API call; dedicated not-found state |
| `features/orders/order-status.spec.ts` | 4 | Maps the kitchen sequence to tracking steps; only Completed/Cancelled are inactive; a distinct contrast-checked badge tone per status; labels both website and POS order types |
| `features/orders/order.store.spec.ts` | 6 | Same payload reuses the key, changed payload rotates it, errors keep the cart |
| `features/authentication/login/login.spec.ts` | 4 | Labelled fields, pending button ("Signing in...", disabled, `aria-busy`, second submit ignored) and default `/pos/billing`; `next` input honoured; 401 message, button unlocked and `aria-invalid`; mappings for 0/429/detail/fallback |
| `features/authentication/change-password/change-password.spec.ts` | 6 | Mismatched confirmation and required fields rejected before the API call; server detail shown inline and stays on page; generic fallback; disabled while saving then success toast + `/pos/login`; kitchen-only staff sent to `/kitchen/login` |
| `features/pos/pos.store.spec.ts` | 16 | Idempotency-key rotation on ticket/promo change, retry reuses the key, reset clears promo and key, error messages keep the ticket, quantity/table edits, lock and failed guards, payment flow |
| `features/pos/terminal/pos-terminal.spec.ts` | 5 | Adds the chosen size with ticked extras and clears extras; name filter + Clear search; loading skeleton and retryable catalogue error; empty menu message; F2 focuses search |
| `features/pos/cart/pos-cart.spec.ts` | 3 | Empty ticket prompt; lines with extras, line total and stepper; Remove and disabled editing while the ticket is locked |
| `features/pos/checkout/pos-checkout.spec.ts` | 4 | Skeleton then server-calculated totals; re-quotes with DineIn on table entry (debounced); one debounced quote for a typed promo with discount or server reason; Create order disabled when empty and busy label while saving |
| `features/pos/payment/pos-payment.spec.ts` | 4 | Amount due, order number and discount summary; cash accepted only when it covers the total with change preview; Exact fill and honest card-payment recording label; all actions disabled and second tap ignored while saving |
| `features/pos/order-history/pos-orders.spec.ts` | 6 | Loading skeletons then orders with status/payment/type/discount; status + number filters and Clear; empty state; retryable error; Confirm with busy guard and reload; exact cash payment and server detail on failure |
| `features/kitchen/preparation-status/preparation-status.spec.ts` | 3 | Kitchen status labels and helpers |
| `features/kitchen/order-board/order-board.spec.ts` | 8 | Columns with counts and per-column empty text; skeletons; retryable load error; Confirm transitions to Preparing; stale banner + server detail; opt-in persisted sound toggle; SignalR `OrdersChanged` reload; unsubscribe on destroy |
| `features/billing/receipts/receipt-slip.spec.ts` | 7 | Receipt rendering incl. discount row and totals |
| `features/billing/printing/print-slip.spec.ts` | 4 | Loading status with Print disabled then the receipt slip; 58mm/80mm pressed-state width toggle and Print; KOT variant; retryable error + retry and Back |
| `features/reports/reports.spec.ts` | 4 | Requests today in Pakistan time then shows summary cards, charts and empty-chart notes; `heading` input shared by Dashboard/Reports; reloads a new or the same range and rejects a half-filled range; server reason on failure + retry |
| `features/admin/categories/admin-categories.spec.ts` | 3 | Lists categories with slugs; adds a category, ignores blank input ("Adding..." while busy) and reloads; empty and retryable error states |
| `features/admin/products/admin-products.spec.ts` | 5 | Lists products with category, prices and badges; empty and retryable error states; adds a product, posts typed values and clears the form; loads a product for edit, saves with PUT and cancels; quick-adds a category and reloads categories |
| `features/admin/orders/admin-orders.spec.ts` | 8 | Skeletons then orders with items, discount, status and payment; status/number filters and Clear; empty state; retryable error; Previous/Next paging 20 at a time; Confirm with one-at-a-time guard, reload and new status; cancel behind confirmation (dismiss does nothing); server detail alert and row unlocked on failure |
| `features/admin/customers/admin-customers.spec.ts` | 6 | Lists customers with linked accounts, search and Clear; empty state; adds a customer, clears the form, duplicate-phone detail as alert; edits keeping the linked account and can cancel; deletes only after confirmation; retryable error |
| `features/admin/discounts/admin-discounts.spec.ts` | 5 | Lists promo codes with discount, minimum, usage and validity; empty and retryable error; adds with the expected body and shows server detail; loads a row for editing, PUT with code, cancel; delete through the shared confirm dialog rather than `window.confirm` |
| `features/admin/inventory/admin-inventory.spec.ts` | 4 | Stock cards with Low stock badge, recent movements and empty-history text; empty and retryable error; adds an item defaulting blank low-stock to zero; local movement validation then posts type/quantity/reason |
| `features/admin/settings/admin-settings.spec.ts` | 2 | Loads stored settings into labelled fields and saves edits; server reason on failed save and retry for a failed load |
| `features/admin/users/admin-users.spec.ts` | 7 | Lists accounts, hides the role picker for yourself and blocks self-disable; changes a role only after confirmation and reports it; warns when the role is unchanged; confirms Disable and posts the new active state; resets a password only with a value + confirmation then closes; adds a user, clears the form and shows server errors; administrator-only error state |

Total: **231 client tests in 40 spec files** (~9–10 s test run; `npm run test:ci` ~25 s incl. build).
Areas A–G added 28 spec files (132 tests) on top of the Phase 2 baseline of 99 tests in 12 files.
Coverage was measured after Phase 2 with `npm run test:coverage` (v8, `src/app/**/*.ts`,
specs/config/environments excluded): statements 48.52% (527/1086), branches 65.35% (249/381),
functions 36.02% (125/347), lines 43.65% (351/804); the Phase 1 baseline was 35.67% / 48.62% /
25.49% / 29.2%. It was not re-measured after the rebuild. Reports are written to
`Client/crave-district-web/coverage/` (gitignored). Coverage is reported, not gated yet.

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
(`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`, `upload-artifact@v7`).

**Confirming run** (`53252066983`, on `e556c6f`): **both jobs green** — `Frontend (Angular 22)` and
`Backend (.NET 10)` passed all steps including the EF pending-model check with the step-only
throwaway `Jwt__Key`/`ConnectionStrings__Default` values. Phase 2's push is verified the same way
after commit.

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
- Page refresh signs staff out (in-memory JWT, no refresh tokens) — Phase 2. *(Resolved in Phase 2:
  sessions are restored from the HttpOnly refresh cookie; see "Phase 2 browser QA" below.)*
- `/admin/orders` is still a placeholder screen — Phase 6. *(Resolved in UI/UX area F:
  `/admin/orders` is now a real paged order register; see `UI_UX_BLUEPRINT.md` §7.5.)*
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

### Phase 2 live API QA (2027-01-02)

Setup: CLI API in Development on `https://localhost:7100` (default `Auth:AccessTokenMinutes=30`,
`Auth:RefreshTokenDays=7`), temporary script `phase2-qa.ps1` in the session temp folder (not
committed), seeded admin credentials read from user-secrets in memory only (never printed); the
login rate limit (5/min/IP) is paced by the script. Throwaway users `qa.cashier@crave.test` and
`qa.kitchen@crave.test` were created through `POST /api/v1/admin/users`. **Result: 78 checks
passed, 0 failed.**

**Login shape and refresh cookie**
- Seeded admin login `200`; body was exactly `{ "accessToken": "..." }` (no refresh token in JSON);
  `Set-Cookie` set `crave_refresh` to an 86-char opaque value with `HttpOnly`, `Secure`,
  `SameSite=None`, `Path=/api/v1/auth` and an expiry; the access token carried `sub`, `stamp` and
  the role claim; the refresh token value differed from the access token.
- QA users created (`204`), listed as active `Cashier` / `Kitchen`.

**Refresh rotation and reuse detection**
- `qa.cashier` login `200`; access token worked on `GET /orders`; `POST /auth/refresh` `200` with
  body `{ accessToken }` only, rotated the cookie to a new value, re-set the scoped cookie, and the
  rotated access token worked on `GET /orders`.
- Replaying the old (rotated) cookie returned `401`; replaying the new cookie afterwards also
  returned `401` (family revoked); SQL showed that family had 2 rows, both with `RevokedAt` set.

**Logout**
- Logout returned `204`, cleared the cookie (`crave_refresh=` with a past expiry), and replaying
  the logged-out cookie on `/auth/refresh` returned `401`. Logout with no cookie / an unknown cookie
  returned `204` (idempotent).

**Change password (signed-in staff)**
- Anonymous `401`; wrong current password `400` with `application/problem+json` detail
  `Current password is incorrect.`; weak new password `400` (Identity policy); failed attempts kept
  the session usable.
- Valid change returned `204` and cleared the caller's cookie; the old access token then returned
  `401`, the old refresh cookie returned `401`, the old password login returned `401`, the new
  password login returned `200`, and the user's `SecurityStamp` had changed.

**Admin reset password**
- Non-admin caller `403`; weak password `400`; unknown user `400` detail `User not found.`;
  Administrator `204`. The target's live access token and refresh cookie returned `401` immediately,
  the pre-reset password login returned `401`, and the temporary password login returned `200`.

**Role change**
- Non-admin `403`; changing own role `400` `You cannot change your own role.`; unknown role `400`
  `Unknown role.`; Administrator `204`. The target's old access token and refresh cookie returned
  `401`; login `200` issued a token with the new role (`Manager`); `GET /admin/users` with that
  Manager token returned `403`; the admin user list showed the new role.

**Disable / enable**
- Disable `204`; the user's access token and refresh cookie returned `401`; login returned `401`.
  Enable `204`; the old access token still returned `401` (stamp changed); a fresh login after
  re-enabling returned `200`.

**Table hygiene**: exactly one active refresh token for `qa.cashier` after the flow; every
`RefreshToken.TokenHash` was 64-char lowercase hex; the raw token values were never found in the
table; 11 rows total at that point; the QA admin session was logged out and its cookie rejected.

**Cleanup**: all `RefreshToken` rows and all `qa.*@crave.test` users were deleted with `sqlcmd`;
verified baseline returned: AspNetUsers 1 (`Admin123@gmail.com`, Administrator), RefreshToken 0,
Orders 1 (`CD-270101-F6EC1407`, Pending, Rs. 1600, Sheraz Ahmad, 03045966086, 2 items), OrderItem 2,
OrderItemModifier 0, Payment 0, OrderStatusHistory 0, KitchenTicket 0, Discount 0, Categories 11,
Products 1, ProductVariant 2, ProductAddon 3, AspNetRoles 4, InventoryItem 0, Customer 0,
RestaurantSetting 0, StockTransaction 0.

### Phase 2 browser QA (2027-01-02)

Setup: CLI API restarted in Development with `Auth__AccessTokenMinutes=0.2` (12-second access
tokens) to exercise expiry/refresh; Angular dev server on `http://localhost:4200`; a QA browser tab
opened without focusing it (the user's two `/menu` tabs were untouched), closed afterwards. QA
users were the throwaway `qa.admin@crave.test` (Administrator, created via API),
`qa.cashier@crave.test` (Manager) and `qa.kitchen@crave.test` (Kitchen). **Result: all checks
passed; no high or medium defects.**

**Cashier/Manager session (`/pos/login` → `/pos/billing`)**
- Signed in with `qa.cashier@crave.test` / temporary password → landed on `/pos/billing`; header
  showed session menu `Change password` and `Sign out`; `localStorage`, `sessionStorage` and
  `document.cookie` were all empty.
- Reloaded the page → one `POST /api/v1/auth/refresh` restored the session and the page stayed on
  `/pos/billing` with the session menu visible.
- With 12-second access tokens, proactive refreshes were observed at ~6.4 s, 12.4 s, 18.4 s,
  24.4 s, 30.4 s and 36.4 s; after the access token had expired, SPA navigation to `/pos/orders`
  worked without errors and listed `CD-270101-F6EC1407 | Pending | Rs. 1,600 | Unpaid`.
- Session menu → **Change password** opened `/account/password` (standalone screen, no layout
  header). Mismatched confirmation showed the inline error `New password and confirmation do not
  match.` Changing to `Qa-Browser-2027!x` sent `POST /api/v1/auth/change-password` → `204`, cleared
  the session, redirected to `/pos/login`, made no further refresh calls, and a reload stayed
  signed out.
- Old password login showed inline `Sign in failed. Check your details and that the API is
  running.` with no toast; the new password signed in and landed on `/pos/billing`.
- **Sign out** cleared the session and went to `/pos/login`; SPA navigation to `/pos/billing`
  redirected back to `/pos/login`; reloading triggered one restore `401` and stayed signed out.

**Kitchen session (`/kitchen/login` → `/kitchen/orders`)**
- Signed in as `qa.kitchen@crave.test` at `/kitchen/login` → `/kitchen/orders` with the session
  menu in the header. Change password link → `/account/password` (standalone, no header); changed
  to `Qa-Kitchen-2027!x` → toast (role `status`) `Password changed. Sign in again with your new
  password. Dismiss` and redirect to `/kitchen/login`; the session menu was gone.

**Administrator users screen (`/admin/login` → `/admin/users`)**
- Signed in as `qa.admin@crave.test` → `/admin/products`; header nav Users → `/admin/users`
  listed 4 rows (`Admin123@gmail.com | Administrator`, `qa.admin@crave.test | Administrator`,
  `qa.cashier@crave.test | Manager`, `qa.kitchen@crave.test | Kitchen`), each with Disable and
  Reset password.
- Opened Reset password on the cashier row: inline form with input
  `aria-label="Temporary password for qa.cashier@crave.test"` and Set password / Cancel; empty
  submit showed `Enter a temporary password.` and kept the form open; entering
  `Qa-Reset-2027!x` → `Saved.`, form closed, list reloaded.
- A live `qa.cashier` API session created before the reset: old access token `401`, old refresh
  cookie `401`, login with the temporary password `200`.
- Admin Sign out → `/admin/login`; SPA navigation to `/admin/users` redirected to `/admin/login`.
- Admin changed the cashier password via API to `Qa-Reset2-2027!x` while the cashier was signed in
  in the browser with `Qa-Reset-2027!x`; the browser's next SPA navigation to `/pos/orders` was
  rejected on refresh → error toast (role `alert`) `Your session has expired. Sign in again.
  Dismiss`, redirected to `/pos/login`, session menu gone, storage empty.

**Cleanup**: QA tab closed; CLI API stopped and port 7100 freed (0 listeners, process gone);
`RefreshToken` rows and `qa.%@crave.test` users deleted; baseline counts verified as in the live API
QA cleanup above (the user's order `CD-270101-F6EC1407` untouched); temporary token files removed.

## Manual
Frontend checklist (after `start.ps1`, API + `ng serve` running):
- [ ] Public pages `/`, `/menu`, `/menu/:category`, `/product/:slug`, `/cart`, `/checkout`, `/about`
      and an unknown URL render in the public layout; header/footer links work
- [x] Staff logins at `/pos/login`, `/kitchen/login`, `/admin/login` land on `/pos/billing`,
      `/kitchen/orders` and `/admin/products`; guarded URLs redirect to the right login when signed out
      (Phase 1 QA verified the three landing pages and `/admin/*` redirect; Phase 2 browser QA verified
      `/pos/billing` and `/admin/users` redirects after sign-out for POS and Admin)
- [x] Role redirects: Cashier to `/admin/products` → `/admin/login`; Kitchen to `/admin/*` →
      `/admin/login`; Manager to `/admin/users` or `/admin/settings` → `/admin/products` (Phase 1 QA;
      Phase 2 API QA also checked a Manager token is `403` on `/admin/users`)
- [x] Session: reload keeps staff signed in via `/auth/refresh`; token expiry refreshes transparently
      (proactive timer and 401 retry); Sign out in the session menu revokes the refresh family and
      returns to the area login; tokens never appear in localStorage/sessionStorage/document.cookie
      (Phase 2 browser QA)
- [x] Password lifecycle: `/account/password` (session menu link) validates mismatch inline, shows
      server detail, and on success signs out every device, shows the success toast and lands on the
      area login; admin Users Reset password inline form revokes the user's sessions immediately;
      a session revoked elsewhere shows `Your session has expired. Sign in again.` and redirects to the
      area login (Phase 2 live API + browser QA)
- [ ] Admin Users: role change UI (API `POST /admin/users/{id}/role` exists and is API-tested; UI is
      Phase 6)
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
- Production hosting: HTTPS (required by the `Secure` + `SameSite=None` refresh cookie and HSTS),
  a same-origin proxy for `/api` and `/hubs`, secrets from environment variables, production
  migration/first-admin procedure (migrations and seeding currently run only in Development),
  removal/replacement of the dev CORS origins (`Cors:AllowedOrigins`), and protection/redaction of
  `/hubs` access tokens and auth headers in server logs.
- Security headers and transport hardening: HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`,
  frame-ancestors (Phase 3).
- Rate limiting is per-connection IP (in-memory fixed window) and not proxy-aware; make the
  partition key honour trusted `X-Forwarded-For`/forwarded headers and extend coverage to tracking
  abuse cases. The refresh/logout/change-password `auth` limit (30/min/IP) and login limit (5/min/IP)
  are shared per IP and reset on API restart; consider a distributed store for multi-instance
  hosting.
- Self-service forgot-password (needs SMTP); expired/revoked `RefreshToken` rows are kept forever
  (add a cleanup job).
- Refunds and cancellation of paid orders (not implemented).
- Discount redemption concurrency: `Discount.TimesUsed` is a plain increment after the order is
  saved, so two distinct simultaneous orders can redeem the last use of a limited code. Sequential
  orders stop at the limit, and an idempotent retry never counts twice. Fix with a conditional
  update (`WHERE TimesUsed < UsageLimit`) or rowversion plus an atomic order+redemption transaction
  (Phase 3).
- Store a hash of the tracking token instead of the token itself (Phase 3).
- Startup configuration validation (fail fast on missing/weak `Jwt:Key`, invalid `Auth:*` values,
  missing connection string) is planned for Phase 3.
- Real SQL Server integration tests and browser E2E tests: backend integration tests still use
  in-memory EF (real SQL integration harness is planned in Phase 3), and there is no
  Playwright/axe/visual suite yet (Phase 14). Angular unit tests now cover 231 tests in 40 spec
  files (Phase 2 coverage, not re-measured: statements 48.52%, branches 65.35%, functions 36.02%,
  lines 43.65%); signed-in QA covered Admin Discounts/POS promo/role redirects (Phase 1) and the
  full session/password lifecycle (Phase 2). The UI/UX rebuild (areas A–G) was verified by these
  component tests, production builds and `verify.ps1`, but not by an interactive browser pass
  against a running API (none was available on this machine): the rebuilt screens still need a
  manual browser walkthrough in both themes and at 360px / 768px / 1280px.
