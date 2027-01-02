# Changelog
## 2027-01-02 — CI fix: EF pending-model check on GitHub runners
- First CI run `53129847185` (on `fb6b77b`): frontend job passed; backend job passed tool restore,
  build `-warnaserror`, tests and NuGet audit, then failed the EF pending-model check because
  GitHub runners have no `Jwt:Key` user-secret while the EF design-time host runs `Program.cs`.
- `.github/workflows/ci.yml`: the EF step now gets step-only throwaway `Jwt__Key` and
  `ConnectionStrings__Default` env values (no database is opened by `has-pending-model-changes`);
  actions bumped to current majors (`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`) to drop the deprecated Node 20 runtime. YAML re-validated with `js-yaml`.
- Docs updated with the run result and fix (`TESTING.md`, `PROJECT_STATUS.md`, `ARCHITECTURE.md`,
  `COMPLETION_PLAN.md`, `PROJECT_ROADMAP.md`, `CHANGELOG.md`).

## 2027-01-01 — Phase 1: quality gates, unit tests & CI baseline
- Client test harness: added the `@angular/build:unit-test` `test` target in `angular.json`
  (Vitest 5.1.2 runner, happy-dom 21.0.4 DOM environment, `polyfills: []`, `tsconfig.spec.json`),
  scripts `test` (`ng test`), `test:ci` (`ng test --watch=false`) and `test:coverage`
  (`ng test --watch=false --coverage`), v8 coverage (text-summary/lcov/html under `coverage/`,
  gitignored), dev dependencies `vitest`, `happy-dom` and `@vitest/coverage-v8` (0 vulnerabilities);
  `tsconfig.app.json` excludes specs. Eight new co-located spec files, **62 tests**:
  `auth.store` (8), `guards` (12), `cart.store` (12), `pos.store` (13), `order.store` (6),
  `receipt-slip` (7), `phone.validator` (3), `preparation-status` (3). Coverage baseline:
  statements 35.67% (325/911), branches 48.62% (141/290), functions 25.49% (77/302), lines 29.2%
  (198/678) — reported, not gated.
- `AuthStore.readRoles` hardened: role claim values are trimmed and whitespace-only entries are
  dropped.
- Backend tests: new `Server/CraveDistrict.API.IntegrationTests/AuthAccessTests.cs` with 80 cases
  using test HS256 JWTs minted with the new `ApiFactory.JwtKey`: anonymous `401` on 22 staff
  routes, garbage bearer `401`, wrong-role `403` for 22 role/route combinations, allowed-role
  `200`/`404` for 16 combinations, unknown/malformed login, order `Idempotency-Key`/body `400`
  (no order saved), POS key/body/counter-rule `400`, malformed payment body `400`, unknown status
  name `400` and malformed promo validation `400`. Integration tests 13 → 93; total 62 → **142**
  (Domain 14, Application 30, Infrastructure 5, API integration 93).
- Root `verify.ps1`: single local quality gate running `dotnet tool restore`,
  `dotnet build CraveDistrict.sln -warnaserror`, `dotnet test --no-build`, the NuGet vulnerability
  audit (fails on reported vulnerable packages), `dotnet ef migrations has-pending-model-changes`,
  `npm run test:ci` and `npm run build`; supports `-SkipBackend`/`-SkipFrontend`; verified green
  end-to-end in 109 s (0 warnings/0 errors).
- `.github/workflows/ci.yml`: `backend` (.NET 10.0.x: restore tools, build `-warnaserror`, test,
  NuGet audit, pending-model check) and `frontend` (Node 26: `npm ci`, `npm run test:ci`,
  `npm run build`, uploads `dist` as the `crave-district-web-dist` artifact) jobs on pushes to
  `master`, pull requests and manual dispatch. YAML validated with `js-yaml` (exit 0); the first
  GitHub Actions run `53129847185` passed the frontend job and failed the backend job only at the EF
  pending-model step (GitHub runners have no `Jwt:Key` user-secret for the EF design-time host) —
  fixed with step-only throwaway `Jwt__Key`/`ConnectionStrings__Default` env values and bumped
  action majors (`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`, `upload-artifact@v7`).
- Signed-in browser QA (CLI API in Development, Angular dev server, four throwaway QA staff
  accounts created through the API): Admin Discounts create/list/edit with local↔UTC round-trip,
  fixed promo, invalid 150% and duplicate-code server errors, delete confirm dismiss/accept; POS
  invalid promo (ticket kept, no payment panel), valid `QAPCT10` order `CD-270101-6416A54A`
  (450 → 67.50 off → 382.50), cash 500 → change 117.50, POS history discount tag, receipt
  `Discount (QAPCT10) -67.5` row and correct DB payment/`TimesUsed`; role redirects for
  Administrator, Manager, Cashier and Kitchen including SignalR `Live` on the kitchen board. All
  passed with no high/medium defects.
- QA cleanup: removed QA order Id 7 with its payment/items/status history, discount `QAPCT10` and
  the four QA users; seeded counts restored (Orders 1 = the user's own website order
  `CD-270101-F6EC1407`, left untouched; Discount 0; AspNetUsers 1). CLI API stopped; port 7100
  free.
- Docs updated: `TESTING.md` (automated commands, backend/client test tables, CI, Phase 1 signed-in
  QA record, manual checklist annotations, must-fix list), `PROJECT_STATUS.md`,
  `FRONTEND_ARCHITECTURE.md` (test stack, spec layout, verification checklist, gaps),
  `ARCHITECTURE.md` (test counts, Testing and CI section), `COMPLETION_PLAN.md` (Phase 1 Done with
  evidence, progress tracker), `README.md` (verify/test commands and CI blurb), `CHANGELOG.md`.
  No schema or API changes in this phase.

## 2027-01-01 — Phase-wise completion plan to 10/10
- Added `Documentation/COMPLETION_PLAN.md`: release gates, gap register mapping every documented
  open item to a phase, 14 phases in execution order (quality gates/unit tests/CI → session &
  access security → data integrity/concurrency/privacy → catalogue & admin completeness →
  pricing/quotes/deals/notes → admin orders/roles/users/audit → storefront completion → POS depth,
  split payments, refunds & resilience → kitchen & printing → reports & analytics → design
  system/dark theme/a11y/performance → customer accounts & loyalty → production deployment &
  operations → E2E/visual regression/final release), per-phase tasks/acceptance/docs, execution
  cadence, external dependencies needing user hardware/credentials and a progress tracker.
- Linked the plan from `README.md`, `PROJECT_ROADMAP.md` and `PROJECT_STATUS.md`. No code changed
  in this milestone.

## 2027-01-01 — Discount codes applied to orders, POS, bills and receipts
- Domain/persistence: `Order` now stores a discount snapshot — nullable `DiscountCode` (max 40) and
  non-null `DiscountAmount decimal(18,2)` (default 0) — with `Order.ApplyDiscount(code, amount)`
  validating a non-empty code, a single discount per order and `0 < amount <= Subtotal`, and
  recalculating `Total = Subtotal - DiscountAmount + Tax + DeliveryFee`. New EF migration
  `20270101095707_AddOrderDiscount` applied to `CraveDistrictDb`; no pending model changes.
- `OrderService.PlaceAsync` (now also injects `IDiscountService`) accepts an optional `discountCode`
  via `PlaceOrder`/`PosOrder`: validates it with `IDiscountService.ValidateAsync` against the
  server subtotal before saving (invalid code → `400` with the validation message and no order),
  calculates tax on the discounted subtotal (delivery fee never discounted), snapshots the
  discount, and calls the new `IDiscountService.RedeemAsync(code)` only after the order is saved
  so a repeated `Idempotency-Key` does not count the code twice. Validation never consumes a code.
- Additive response fields: `POST /api/v1/orders` returns `subtotal, discountCode, discountAmount`
  alongside `number, token, total`; `POST /api/v1/pos/orders` returns `subtotal, discountCode,
  discountAmount` alongside `number, total`; `GET /api/v1/tracking/{number}` returns `subtotal,
  discountCode, discountAmount, total`; `GET /api/v1/orders` rows add `subtotal, discountCode,
  discountAmount`; `GET /api/v1/print/receipt/{number}` and `GET /api/v1/billing/orders/{number}`
  add `discountCode, discountAmount`.
- `DiscountService` maps `ValidFrom`/`ValidTo` as UTC so the admin list returns `Z` timestamps for
  local-time conversion in the browser. Discount code comment updated (no longer "planned").
- Frontend: new `features/discounts/discount-api.ts` + `discount.models.ts`
  (`POST /api/v1/discounts/validate`); checkout has a promo code box with Apply/Remove and Enter to
  apply without submitting, resets the applied code when the cart subtotal changes, shows the
  server estimate and sends the canonical `discountCode` on placement; `PosStore` has a
  `discountCode` signal (rotates the idempotency key on change, cleared on reset), the POS ticket
  has an optional promo input, the payment panel shows subtotal/discount and history rows show a
  discount tag; receipt slip, tracking page and order/placed-order models show the discount.
- New Admin Discounts screen at `/admin/discounts` (nav link after Customers, `admin.access`):
  list, add, edit (prefills from the row), delete with confirmation; fields for code, type
  (percentage/fixed), value, minimum order, usage limit and optional valid-from/valid-to in local
  time converted to/from UTC; validation hints; follows the `AdminPage`/`ADMIN_FORM_STYLES` pattern.
- Tests: Domain `OrderTests` +2 (discount snapshot/total and guards) = 14; Application
  `OrderServiceTests` +5, `PosServiceTests` +1, `BillingServiceTests` +1 = 30; Infrastructure 5;
  API integration `NewFeatureEndpointsTests` +2 (order with promo priced server-side and usage
  counted once on retry; unknown code rejected) = 13. Total: 62 passing.
- Verified: `dotnet build` 0 warnings/0 errors; 62/62 tests; `npm run build` zero warnings
  (`admin-discounts` 5.81 kB lazy chunk); `has-pending-model-changes` clean. Live API checks:
  create `' save10 '` → `SAVE10`, UTC dates in list, validate 10% of 1000 → 100/900, online order
  subtotal 1060 → discount 106/total 954, same-key retry same order, tracking/list/receipt/bill
  include discount, POS order 550 → 55/495 and cash 1000 → change 505, invalid code → `400 Promo
  code not found.`, `timesUsed` = 2 after 2 orders + retry + validation, DELETE → 204; test rows
  cleaned (seeded baseline restored) and CLI API stopped. Browser check on the Angular dev server:
  applying `BROWSER10` at checkout via Enter showed `BROWSER10 saves Rs. 45. After discount: Rs.
  405`, placing navigated to tracking showing `Discount (BROWSER10): - Rs. 45` and `Total: Rs. 405`
  with cart cleared and no console errors. Docs updated (`PROJECT_STATUS`, `API_CONTRACT`,
  `DATABASE_DESIGN`, `ARCHITECTURE`, `DECISIONS`, `FRONTEND_ARCHITECTURE`, `UI_UX_BLUEPRINT`,
  `TESTING`, `PROJECT_ROADMAP`, `README`). Not yet checked: `/admin/discounts` and the POS promo
  input in a signed-in browser session; known limitation: concurrent distinct orders can over-redeem
  a limited-use code.

## 2026-12-31 — Environment binding, CORS and planned backend vertical slices
- Bound the Angular environments to the local API: `src/environments/environment.ts` and
  `environment.prod.ts` now set `apiBaseUrl` and `hubBaseUrl` to `https://localhost:7100`.
- Added a `Frontend` CORS policy to the API (`Cors:AllowedOrigins` in `appsettings.json`, default
  `http://localhost:4200`; any header/method with credentials) and `UseCors` before authentication,
  so direct XHR and SignalR calls from the dev server work. The dev proxy remains as an optional
  relative-base fallback.
- Settings: added `IRestaurantSettingRepository`/`RestaurantSettingRepository`,
  `ISettingsService`/`SettingsService` (configuration defaults via `RestaurantProfile` +
  `PricingSettings` until a row exists), `GET /api/v1/settings` (public) and
  `PUT /api/v1/admin/settings` (Administrator). New orders now price tax/delivery from saved
  settings, and receipt printing reads restaurant name/address/phone/width from settings
  (`receiptWidthMm` added to the receipt payload; existing fields unchanged).
- Customers: extended `ICustomerRepository` with list/search, added `CustomerService`, and replaced
  the placeholder controller with `GET/POST/PUT/DELETE /api/v1/admin/customers` plus
  `GET /api/v1/admin/customers/{id}` (Administrator/Manager; duplicate phone returns `400`).
- Discounts: added `IDiscountRepository`/`DiscountRepository`, `DiscountService` and
  `DiscountsController` with `POST /api/v1/discounts/validate` (public) and
  `GET/POST/PUT/DELETE /api/v1/admin/discounts` (Administrator/Manager). Codes are normalized to
  uppercase; validation handles percentage/fixed amount, validity window, usage limit and minimum
  order. Applying discounts to order totals/usage counting is still planned.
- Billing: added `IBillingService`/`BillingService` and replaced the placeholder controller with
  `GET /api/v1/billing/orders/{number}` (Administrator/Manager/Cashier), returning the bill with
  restaurant details and payment state before or after payment.
- Registered the new repositories (`IRestaurantSettingRepository`, `IDiscountRepository`) and
  services (`ISettingsService`, `ICustomerService`, `IDiscountService`, `IBillingService`) in
  `AddInfrastructure`/`AddApplication`; all controllers are discovered by `AddControllers`.
- Wired the existing admin screens: `AdminCustomers` (list, add, delete) and `AdminSettings`
  (restaurant profile, tax rate as a fraction, delivery fee, receipt width; Administrator only) now
  call the API instead of showing placeholders. Admin Orders remains a placeholder.
- Tests: updated fakes and added unit tests for settings, customers, discounts and billing, plus
  integration tests for public settings, discount validation, auth challenges on the new staff
  routes and CORS preflight. Total backend tests: 51 (Domain 12, Application 23, Infrastructure 5,
  API integration 11).
- Verified: `dotnet build` 0 warnings/0 errors; 51/51 tests; `npm run build` succeeds; live API
  checks passed for Swagger (28 paths), settings defaults/update, customers CRUD + duplicate `400`,
  discounts CRUD/validate, billing `404` for unknown order, CORS preflight `204`; test rows cleaned
  to restore the seeded database; menu page loaded in a browser with direct calls to
  `https://localhost:7100` and no console errors. Docs updated (`API_CONTRACT`, `ARCHITECTURE`,
  `DATABASE_DESIGN`, `FRONTEND_ARCHITECTURE`, `UI_UX_BLUEPRINT`, `PROJECT_ROADMAP`, `PROJECT_STATUS`,
  `TESTING`, `DECISIONS`, `README`).

## 2026-12-31 — Frontend target structure and UI/UX documentation
- Reorganised `Client/crave-district-web/src/app` into the target feature tree: `core/{auth,guards,
  interceptors,realtime,configuration,services}`, four area layouts (`public-layout`, `pos-layout`,
  `kitchen-layout`, `admin-layout` with separate `.ts/.html/.css`), feature folders (`storefront`,
  `catalog`, `orders`, `pos`, `kitchen`, `billing`, `reports`, `admin`, `authentication`) and
  `shared/` (loaders, validators, utilities, reserved UI primitives). Reserved folders carry
  `.gitkeep`; no generated artifacts or secrets were added.
- Added `AuthStore` (in-memory JWT/session with role-claim decoding), `AuthService`, `auth.guard`
  (`staffGuard`, `kitchenGuard`, `adminGuard`), `role.guard` (`ROLE_GROUPS`) and `permission.guard`
  (role → permission map). Attached role and permission guards to POS, kitchen and admin routes;
  the API remains the security boundary.
- Added `authInterceptor`, `errorInterceptor` (401 session clear, 403/offline/5xx toasts) and
  `loadingInterceptor` with `LoadingService`; the app root now renders a global loading bar and a
  toast host from `NotificationService`. Added `ThemeService` and `SignalRService` (shared
  `/hubs/orders` connection).
- Added `CatalogApi` (app initializer for categories/products), `CartStore` (localStorage ids and
  quantities), `OrderApi`/`OrderStore` (component-scoped checkout with idempotent retry),
  `PosStore` (root counter ticket with idempotent create/pay) and typed order, kitchen, billing and
  catalog models.
- Split screens: storefront `home`, `menu`, `product-details`, `cart`, `checkout`,
  `order-tracking`, new `about` and `not-found`; POS `pos-dashboard`, `pos-billing` composed from
  `pos-terminal`, `pos-cart`, `pos-checkout`, `pos-payment`, plus `pos-orders`; kitchen split into
  `order-board`, `order-details`, `preparation-status`; printing split into `print-slip`,
  `receipt-slip` and `kot-slip`; admin split into `admin-products` (with `category-create-form`),
  `admin-categories`, `admin-users`, `admin-inventory`, `admin-dashboard`/`admin-reports` wrappers
  around shared `Reports`, and dedicated placeholder screens for Orders, Customers and Settings.
- Added `/pos/dashboard` and `/about`; preserved every previous URL and API endpoint. Login is
  shared by all three areas; `/register` exists as guidance only and is not routed.
- Added `src/environments/environment*.ts` (wired through `angular.json` `fileReplacements` for
  production), `src/assets/{images,products,icons,fonts,branding}/`, and `shared/validators/
  phone.validator.ts`, brand/navigation utilities and `LoadingState`.
- Removed the old flat frontend files (`core/auth.ts`, `layouts/shell.ts`, `shared/*.ts`, old
  `features/*.ts`); their behaviour lives in the new folders.
- Documentation: expanded `UI_UX_BLUEPRINT.md` (personas, brand tokens, IA, layouts, screen specs,
  flows, states, accessibility, data sources, backlog, design QA checklist), created
  `FRONTEND_ARCHITECTURE.md`, rewrote `PROJECT_ROADMAP.md` with current status, and updated
  `ARCHITECTURE.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `TESTING.md`, `API_CONTRACT.md` and
  `README.md`.
- Verified: `npm run build` in `Client/crave-district-web` succeeds with zero warnings (initial
  main 311.36 kB JS / styles 18.22 kB CSS raw, lazy route chunks); live API in Development returned
  a seeded administrator JWT whose role claim is `http://schemas.microsoft.com/ws/2008/06/identity/
  claims/role = Administrator` (parsed by `AuthStore`); API stopped afterwards and port 7100
  closed. A final browser walkthrough is still pending.

## 2026-12-31 — Target structure
- Moved the Angular app to `Client/crave-district-web` and replaced the old backend layout with
  `Server/CraveDistrict.sln` containing four source projects and four test projects (33 tests).
- Split Domain into `Common`, `Entities` (Catalog, Customers, Discounts, Inventory, Kitchen,
  Ordering, Payments, Settings), `Enums`, `Events`, `Exceptions` and `ValueObjects`; added planned
  schema-ready entities and renamed `OrderStatusChange` to `OrderStatusHistory`.
- Reorganised Application under `Features` (`CategoryService`, `ProductService`, `OrderService`,
  `PosService`, DTOs and interfaces) with `Abstractions` and `Common`; added `IIdentityService`,
  `ICurrentUserService`, `IDateTimeService`, `IFileStorageService`, `IUnitOfWork` and repository ports.
- Rebuilt Infrastructure adapters: `GenericRepository<T>` plus specific category/product/order/customer
  repositories, `IdentityService`, `CurrentUserService`, `DateTimeService`, `FileStorageService`,
  typed configurations and seed; moved migrations to `Persistence/Migrations`.
- Split API controllers (Auth, Categories, Products, Orders, POS, Payments, Kitchen, Print, Reports,
  Inventory, Users) with placeholder Billing/Customers/Settings controllers, plus middleware,
  extensions and `AdminExceptionFilter`; existing routes and response shapes are unchanged.
- Added JWT bearer authentication with four staff roles, login/order rate limits, ProblemDetails error
  handling and the SignalR `OrdersChanged` event on `/hubs/orders`.
- Generated and applied migration `20261231092459_InitialCreate` (implemented and planned tables) to
  `localhost\SQLEXPRESS` / `CraveDistrictDb`; verified no pending model changes.
- Verified: build 0 warnings/0 errors, 33/33 tests, 64 live endpoint checks, clean seeded database,
  frontend `npm run build`, and no vulnerable NuGet packages. Updated root scripts, README and docs.

## 2026-12-31
- Reorganised the backend into Clean Architecture folders and namespaces (Domain/Entities+Enums,
  Application/Abstractions+Contracts+Services, Infrastructure/Persistence+Services, API/Controllers+Hubs+Filters).
- Moved DI registration into `AddApplication` and `AddInfrastructure`; controllers now depend on
  Application interfaces only (`IReportQuery` and `IAdminService` no longer leak Infrastructure types).
- Added Central Package Management (`Directory.Packages.props`, `Directory.Build.props`), pinned
  `dotnet-ef` 10.0.16 as a local tool, and pinned `Microsoft.Bcl.Cryptography` 10.0.16 to clear
  the high-severity NU1903 warning (CVE-2026-128145).
- Regenerated the `InitialCreate` migration from the restructured model (schema operations identical
  to the previous migration) and applied it to `localhost\SQLEXPRESS` / `CraveDistrictDb`.
- Added `appsettings.Development.json` with the `localhost\SQLEXPRESS` / `CraveDistrictDb` connection string.
- Fixed reports summary 500 error: categories are now loaded with `Include(p => p.Category)`.
- Added application-layer `OrderService` unit tests; total 11 tests passing.

## 2026-12-28
- Added Phase 0 planning documents.
- Added Phase 1 frontend foundation (unverified).
- Added Phase 2 customer website (unverified).
- Added Phase 3 backend foundation (unverified).
- Added Phase 4 ordering (unverified).
- Added Phase 5 POS (unverified).
- Added Phase 6 kitchen display (unverified).
- Added Phase 7 printing (unverified).
- Added Phase 8 administration (unverified).
- Added Phase 9 reports (unverified).
- Added Phase 10 test script and checklist (not run).
- Merged all phases into Frontend and Backend folders (unverified).
