# Project Status
Last verified: 2027-01-02 (Phase 2 — session & access security).

## Verified on this machine
- `powershell -ExecutionPolicy Bypass -File .\verify.ps1` (repository root, clean shell): **passed
  end-to-end in 111 s** (final Phase 2 run) — tools restore, `dotnet build CraveDistrict.sln
  -warnaserror` (0 warnings / 0 errors), `dotnet test --no-build`, NuGet audit (all 8 projects
  clean), EF pending-model check (no pending model changes), `npm run test:ci`, `npm run build`
  (zero warnings).
- `dotnet build CraveDistrict.sln` (from `Server`): succeeds, 0 warnings, 0 errors.
- `dotnet test CraveDistrict.sln`: **167 tests passing** — Domain 14, Application 30,
  Infrastructure 8 (`ModelTests` 2 incl. `RefreshToken` mapping, `RefreshTokenCodecTests` 3,
  `DateTimeServiceTests` + `ReportQueryTests`), API integration 115 (13 feature tests + 89
  `AuthAccessTests.cs` auth/RBAC/validation cases incl. the new auth/admin routes + 13
  `SessionAuthTests.cs` tests for login cookie shape, refresh rotation/reuse/family revocation,
  logout, change-password, admin reset-password/role change, disable/enable and stale-stamp `401`).
- Client tests (`npm run test:ci` from `Client/crave-district-web`): **99 tests passing in 12 spec
  files** using `@angular/build:unit-test` + Vitest 5.1.2 + happy-dom (`auth.store` 8,
  `auth.service` 20, `auth.interceptor` 9, `change-password` 6, `session-menu` 2, guards 12,
  `cart.store` 12, `pos.store` 11, `order.store` 6, receipt slip 7, phone validator 3, kitchen
  preparation status 3). `npm run test:coverage` (v8) after Phase 2: statements 48.52% (527/1086),
  branches 65.35% (249/381), functions 36.02% (125/347), lines 43.65% (351/804); reports in
  `coverage/` (gitignored).
- `.github/workflows/ci.yml`: backend (.NET 10.0.x) and frontend (Node 26) jobs matching
  `verify.ps1`; YAML validated with `js-yaml` (exit 0). First run `53129847185` (on `fb6b77b`):
  frontend job passed; backend job failed only the EF pending-model step (no `Jwt:Key` user-secret
  on runners). Fixed in `e556c6f` with step-only throwaway `Jwt__Key`/`ConnectionStrings__Default`
  values and current action majors (`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`); **confirming run `53252066983` (on `e556c6f`): both `Backend (.NET 10)`
  and `Frontend (Angular 22)` jobs green.** Phase 2 push verified the same way after commit.
- `npm run build` (production) succeeds with zero warnings: initial total 337.20 kB raw / 90.76 kB
  transfer (main 318.73 kB / 87.00 kB, styles 18.48 kB / 3.76 kB); `checkout`, `admin-discounts`,
  `admin-users` (3.48 kB) and `change-password` (2.47 kB) compile as lazy chunks.
- `dotnet list CraveDistrict.sln package --vulnerable --include-transitive`: no vulnerable packages
  reported (all 8 projects clean, including transitive packages).
- EF Core migrations `20261231092459_InitialCreate`, `20270101095707_AddOrderDiscount` and
  `20270102051352_AddRefreshTokens` applied to `localhost\SQLEXPRESS` / `CraveDistrictDb`;
  `dotnet ef migrations has-pending-model-changes` reports no pending changes. Schema has **26**
  application/identity tables plus `__EFMigrationsHistory` (new `RefreshToken` table with unique
  `TokenHash`, indexes on `FamilyId`/`UserId`, cascade FK to `AspNetUsers`, `RowVersion`).
- **Phase 2 live API QA** (Development API from the CLI on `https://localhost:7100`, default token
  lifetimes; throwaway `qa.cashier`/`qa.kitchen` users; full steps in `TESTING.md` "Phase 2 live API
  QA"): **78 checks passed, 0 failed** — login body still exactly `{ accessToken }`, 86-char opaque
  refresh cookie with `HttpOnly`/`Secure`/`SameSite=None`/`Path=/api/v1/auth`/expiry, token claims
  `sub`/`stamp`/role; refresh rotation + old-cookie replay `401` + family revoked; logout `204` +
  cookie cleared + replay `401` + idempotent for missing/unknown cookie; change-password (anon
  `401`, wrong current `400` `Current password is incorrect.` `application/problem+json`, weak
  `400`, old access/refresh/password invalid, new password login works, stamp changed);
  admin reset-password (weak `400`, unknown `400` `User not found.`, non-admin `403`, old
  access/refresh `401`, temp password works); role change (self `400`, unknown role `400`,
  non-admin `403`, old tokens `401`, new role in token, Manager `403` on `/admin/users`);
  disable/enable (revoked immediately, re-enable requires new login); table hygiene (1 active token
  for qa.cashier, all hashes 64-char lowercase hex, raw tokens never stored).
- **Phase 2 browser QA** (CLI API restarted with `Auth__AccessTokenMinutes=0.2` → 12 s tokens;
  QA tab opened/closed without touching the user's `/menu` tabs; full steps in `TESTING.md` "Phase 2
  browser QA"): **all passed** — reload restores the session via one `/auth/refresh` and stays on
  `/pos/billing`; proactive refreshes observed at ~6.4 s/12.4 s/...; SPA nav after token expiry
  worked and listed `CD-270101-F6EC1407 | Pending | Rs. 1,600 | Unpaid`; no tokens in
  localStorage/sessionStorage/document.cookie; session menu in POS/Kitchen/Admin headers; change
  password mismatch inline error, success `204` → session cleared → `/pos/login`, no further
  refreshes, old password fails inline with no toast, new password signs in; kitchen-only staff
  sent to `/kitchen/login` with success toast `Password changed. Sign in again with your new
  password.`; Sign out → area login, guarded SPA nav redirects, reload stays signed out; admin
  Users reset-password inline form (empty → `Enter a temporary password.`, valid → `Saved.`), old
  session access/refresh `401` and temp password login `200`; session revoked elsewhere → toast
  `Your session has expired. Sign in again.` + `/pos/login` on next SPA nav.
- **Cleanup after Phase 2 QA**: QA browser tab closed; CLI API stopped (port 7100 free, no
  listeners, process gone); `RefreshToken` rows and `qa.%@crave.test` users deleted; DB baseline:
  AspNetUsers 1 (`Admin123@gmail.com`, Administrator), RefreshToken 0, Orders 1
  (`CD-270101-F6EC1407`, Pending, Rs. 1600, Sheraz Ahmad, 03045966086, 2 items), OrderItem 2,
  OrderItemModifier 0, Payment 0, OrderStatusHistory 0, KitchenTicket 0, Discount 0, Categories 11,
  Products 1, ProductVariant 2, ProductAddon 3, AspNetRoles 4, InventoryItem 0, Customer 0,
  RestaurantSetting 0, StockTransaction 0. Temp QA token files deleted. `ng serve` stays on
  `http://localhost:4200`.
- Phase 1 signed-in browser QA (Development API from the CLI + Angular dev server, four throwaway
  QA staff accounts created via the API and deleted afterwards; full steps/outcomes in `TESTING.md`
  "Phase 1 signed-in QA"): **all passed, no high/medium defects found.**
  - Admin `/admin/discounts`: created `QAPCT10` (10%, local dates `2027-01-01T14:53` →
    `2027-01-31T15:53`, stored UTC `09:53Z`/`10:53Z`, row rendered local times), Edit prefilled the
    form and round-tripped UTC, update to 15% / min 200 / limit 25 saved, fixed `QAFIX50` created,
    150% `QABAD` → `400 A percentage discount must be between 0 and 100.` with no row, duplicate
    code → `400 A discount with this code already exists.`, Delete confirm dismiss kept the row and
    accept removed it (`Saved.`).
  - POS `/pos/billing` as Cashier: invalid promo `NOPE99` → `Promo code not found.` with ticket and
    promo kept and no payment panel; `QAPCT10` → order `CD-270101-6416A54A` with `subtotal 450`,
    `discountCode QAPCT10`, `discountAmount 67.50`, `total 382.50`; payment panel showed the
    discount; cash `500` → `change 117.50`, ticket cleared, print links shown; POS Orders row
    `Confirmed | Rs. 382.5 | Paid | QAPCT10 -Rs. 67.5`; receipt showed `Discount (QAPCT10) -67.5`
    and `TOTAL Rs. 382.5`; DB payment row and `TimesUsed = 1` matched.
  - Role redirects: Cashier blocked from `/admin/*` and `/kitchen/*`; Manager redirected from
    `/admin/users` and `/admin/settings` to `/admin/products` and allowed other admin screens,
    kitchen and POS; Kitchen blocked from `/pos/*` and `/admin/*`, board reached SignalR `Live`;
    Administrator allowed every admin screen, POS and kitchen.
  - QA data removed (QA order Id 7 + payment/items/history, discount `QAPCT10`, 4 QA users). DB
    after cleanup: Orders 1 (the user's own website order `CD-270101-F6EC1407`, untouched),
    OrderItem 2, Payment 0, OrderStatusHistory 0, KitchenTicket 0, Discount 0, Categories 11,
    Products 1, ProductVariant 2, ProductAddon 3, AspNetUsers 1, AspNetRoles 4, InventoryItem 0,
    Customer 0, RestaurantSetting 0. CLI API stopped; port 7100 free.
- Earlier live API checks (Development, `https://localhost:7100`, run from the CLI while port 7100
  was free; seeded admin JWT read from user-secrets in memory, never printed):
  - `POST /api/v1/admin/discounts` with code `' save10 '` → `204`; `GET /api/v1/admin/discounts`
    showed `SAVE10`, `Percentage`, `10.00`, `usageLimit` 3, and `validFrom`/`validTo` serialized as
    UTC (`2026-12-01T00:00:00Z`, `2027-12-31T23:59:59Z`).
  - `POST /api/v1/discounts/validate` `{ code: 'Save10', subtotal: 1000 }` → `valid=true`,
    `code=SAVE10`, `discountAmount=100.00`, `newTotal=900.00`.
  - `POST /api/v1/orders` (Zinger Burger Regular + Extra Cheese ×2, `discountCode: 'save10'`) →
    `subtotal=1060.00`, `discountCode=SAVE10`, `discountAmount=106.00`, `total=954.00`; repeating
    the same `Idempotency-Key` returned the same order number.
  - `GET /api/v1/tracking/{number}?token=` returned `discountCode=SAVE10`,
    `discountAmount=106.00`, `total=954.00`.
  - `POST /api/v1/pos/orders` (Large ×1, `discountCode: 'SAVE10'`) → `subtotal=550.00`,
    `discountAmount=55.00`, `total=495.00`; cash payment with `tendered: 1000` returned
    `change=505.00`.
  - `GET /api/v1/print/receipt/{number}` returned `discountCode=SAVE10`, `discountAmount=55.00`,
    `subtotal=550.00`, `total=495.00`; `GET /api/v1/billing/orders/{number}` returned the same
    discount fields with `paid=true`, `paymentMethod=Cash`; staff `GET /api/v1/orders` rows include
    `subtotal`, `discountCode`, `discountAmount`.
  - An order with `discountCode: 'NOPE'` → `400` ProblemDetails detail `Promo code not found.`
    (no order saved).
  - After the two orders, one idempotent retry and one validate call, `timesUsed` was `2`
    (validation and the retry did not consume the code). `DELETE /api/v1/admin/discounts/{id}` →
    `204`.
  - Test orders/payments/items/history and test discounts were deleted afterwards; seeded state
    restored: Categories 11, Products 1, ProductVariant 2, ProductAddon 3, AspNetUsers 1,
    AspNetRoles 4, Orders 0, Payment 0, InventoryItem 0, Customer 0, Discount 0,
    RestaurantSetting 0.
  - The CLI API instance used for these checks was stopped afterwards so port 7100 is free for
    Visual Studio; `ng serve` continues on `http://localhost:4200`.
- Browser check on `http://localhost:4200` (Angular dev server, API stopped; a temporary 10% code
  `BROWSER10` was inserted with sqlcmd): `/product/zinger-burger` → Add to cart → `/checkout`
  showed `Subtotal: Rs. 450` and the promo box. Pressing Enter in the promo input validated the code
  without submitting the form and showed `BROWSER10 saves Rs. 45. After discount: Rs. 405 (tax and
  delivery are added by the server).` with the input disabled and a Remove button. Placing the order
  navigated to `/track/CD-270101-9EDA704B?token=…`, which showed `Discount (BROWSER10): - Rs. 45`
  and `Total: Rs. 405`; the cart was cleared and no console errors were logged. The test order and
  `BROWSER10` were deleted afterwards.
- Earlier milestones remain valid: the 64 endpoint checks recorded during the backend restructure,
  the seeded-admin login/JWT role claim check, Swagger 28 paths, settings defaults/update,
  customers CRUD, CORS preflight and menu browser load. Existing response shapes were preserved;
  this milestone only added fields.

## Present
- **Environment binding**: `src/environments/environment.ts` and `environment.prod.ts` set
  `apiBaseUrl` and `hubBaseUrl` to `https://localhost:7100`. The API adds a configurable
  `Frontend` CORS policy (`Cors:AllowedOrigins`, default `http://localhost:4200`; any
  header/method, credentials allowed) before authentication. `proxy.conf.json` remains as an
  optional relative-build fallback.
- **Client structure**: `core/` (auth store/service with `expiresAt`, restore/refresh/logout/
  change-password and proactive refresh timer; auth/role/permission guards; auth interceptor with
  single-flight refresh-and-retry on `401`; error/loading interceptors; SignalR service; app
  config; notification/theme services), four area layouts (`public`, `pos`, `kitchen`, `admin`
  with external templates/styles and `<app-session-menu>` in each header), feature folders
  (`storefront`, `catalog`, `orders`, `discounts`, `pos`, `kitchen`, `billing`, `reports`, `admin`,
  `authentication` incl. `change-password`), shared loaders/validators/utilities, `session-menu`
  and reserved `.gitkeep` folders, plus `environments/` and `src/assets/` directories. All previous
  frontend URLs are preserved; `/about`, `/pos/dashboard` and `/account/password` are additive.
  Global loading bar and toast host are rendered by the app root.
- **Sessions & access security (Phase 2)**:
  - Backend: `RefreshToken` entity/table, `RefreshTokenCodec` (64-byte random base64url token,
    SHA-256 hash stored only), `AuthTokenSettings` (`Auth:AccessTokenMinutes` default 30,
    `Auth:RefreshTokenDays` default 7), `IdentityService` refresh rotation/reuse detection/family
    revocation/logout/change-password/admin reset-password/role change/disable-enable, `RefreshTokenCookie`
    (`crave_refresh`: HttpOnly, Secure, SameSite=None, Path `/api/v1/auth`, IsEssential, expiry),
    `AuthController` (`POST /auth/login` unchanged body `{ accessToken }` + cookie,
    `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/change-password`), `UsersController`
    (`POST /admin/users/{id}/reset-password`, `POST /admin/users/{id}/role`), JWT validation with
    `MapInboundClaims=false` + `stamp` check on every authenticated request (rejects disabled or
    stamp-changed users with `The session is no longer valid. Sign in again.`), new `auth` rate
    limit (30/min/IP) alongside `login` (5/min/IP) and `orders` (10/min/IP), `problem+json`
    responses for validation errors, `UseExceptionHandler` ordered outside `GlobalExceptionMiddleware`.
  - Client: `AuthStore.expiresAt`; `AuthService` app-init restore, single-flight refresh, proactive
    timer (`lead = min(60 s, floor(remaining/2))`, min 1 s, transient retry 30 s), logout with
    revoke + area-login redirect, `changePassword`, `handleSessionExpired` (single toast
    `Your session has expired. Sign in again.`); auth interceptor refresh-and-retry once with
    transient-vs-401 distinction; error interceptor silent on auth endpoints; `SessionMenu` in all
    four layouts (Change password link, Sign out); standalone `/account/password` `ChangePassword`
    screen (inline errors/server detail, success toast + POS/Kitchen login, all devices signed out);
    admin Users per-row **Reset password** inline form (`Enter a temporary password.` / `Saved.`).
  - Tests: backend 167, client 99 in 12 spec files; live API QA 78/78 and browser QA recorded in
    `TESTING.md`.
- **Website**: menu, search/category chips, product options, cart (local storage), checkout with
  client validation, optional promo code (server validation via `POST /api/v1/discounts/validate`,
  Apply/Remove, Enter applies without submitting, reset when the cart subtotal changes, estimate
  note that tax/delivery are added by the server) and idempotent placement, tracking
  (token-protected, shows the applied discount and reduced total), about, 404.
- **POS**: dashboard, billing terminal with extras/ticket, table/takeaway, optional promo code
  input on the ticket (sent as `discountCode`; rotating the idempotency key when it changes),
  create (F9), cash/card payment (payment panel shows subtotal and discount when applied), order
  history with confirm/complete/pay, discount tag on rows and receipt/KOT links.
- **Kitchen**: New/Preparing/Ready columns, elapsed time and 15-minute highlight, status actions,
  live refresh through `SignalRService` + `/hubs/orders`.
- **Printing**: `/print/:kind/:number` outside layouts, split receipt/KOT slip components, 58/80mm
  width, print CSS. Receipt data comes from the saved settings (restaurant name/address/phone and
  `receiptWidthMm`); the receipt adds a `Discount (CODE)  -amount` row when the order has a
  discount.
- **Admin**: products (add/edit + category quick-add), categories, users (add/enable/disable,
  per-row reset password inline form revoking the user's sessions immediately), inventory (add/movement/history), customers (list, add, delete), discounts (list, add, edit,
  delete; code, type, value, minimum order, usage limit, valid-from/valid-to local↔UTC, validation
  hints, confirm before delete; browser-verified while signed in during Phase 1 QA), settings
  (restaurant profile, tax rate as a fraction, delivery
  fee, receipt width; Administrator only), reports summary; Admin Orders remains a dedicated
  placeholder with its route/title.
- **Backend**: Domain/Application/Infrastructure/API layers with four test projects; root scripts
  and docs use the `Client`/`Server` layout.
- **Quality gates**: root `verify.ps1` (backend tool restore/build with `-warnaserror`/tests/NuGet
  audit/EF pending-model check/frontend tests/production build, optional `-SkipBackend`/
  `-SkipFrontend`), `.github/workflows/ci.yml` (backend .NET 10 + frontend Node 26 jobs, `dist`
  artifact; run `53252066983` both green), 89 auth/RBAC/validation + 13 session + 13 feature
  integration cases (115), Angular unit test target (Vitest + happy-dom, `test`/`test:ci`/
  `test:coverage` scripts, 12 co-located `*.spec.ts` files, 99 tests), `readRoles` hardened to drop
  whitespace-only role claims. Access tokens remain in memory only; the refresh token lives in the
  API's HttpOnly cookie.
- **Discounts applied end-to-end**:
  - `Order` stores a snapshot of the applied promo: `DiscountCode` (max 40) and `DiscountAmount`
    (`decimal(18,2)`) with `ApplyDiscount(code, amount)` (rejects a blank code, a second discount,
    or an amount outside `(0, Subtotal]`; recomputes `Total = Subtotal - DiscountAmount + Tax +
    DeliveryFee`). Existing orders keep their stored discount and totals when a code is edited or
    deleted.
  - `OrderService.PlaceAsync` (constructor now takes `IOrderRepository, IProductRepository,
    IDiscountService, ISettingsService, IDateTimeService`): early idempotent return by key →
    validate items from server prices → `IDiscountService.ValidateAsync(code, subtotal)` for an
    optional `discountCode` (invalid code throws `ArgumentException` with the validation message,
    nothing is saved) → tax calculated on the discounted subtotal
    (`Round((subtotal - discount) * taxRate, 2, AwayFromZero)`); the delivery fee is never
    discounted → `Order.ApplyDiscount` → `IOrderRepository.TryAddAsync`. Only after the order is
    saved does it call `IDiscountService.RedeemAsync(code)` (`TimesUsed++` while below
    `UsageLimit`). A repeated idempotency key returns the existing order without validating or
    redeeming again. POS orders go through the same path (`PosOrder` accepts `discountCode`).
  - `GET /api/v1/discounts/validate` is public and never consumes a code. Admin discount DTOs map
    `ValidFrom`/`ValidTo` as UTC (`Z` suffix) so the admin screen can convert them to and from local
    `datetime-local` values; validation still compares against `IDateTimeService.UtcNow`.
  - Additive response fields: `POST /api/v1/orders` → `{ number, token, subtotal, discountCode,
    discountAmount, total }`; `POST /api/v1/pos/orders` → `{ number, subtotal, discountCode,
    discountAmount, total }`; `GET /api/v1/tracking/{number}` → `{ number, status, subtotal,
    discountCode, discountAmount, total }`; `GET /api/v1/orders` rows add `subtotal,
    discountCode, discountAmount`; `GET /api/v1/print/receipt/{number}` and
    `GET /api/v1/billing/orders/{number}` add `discountCode, discountAmount`.
  - Known limitation: a limited-use code redeemed by two distinct orders at the same moment can be
    counted twice past the limit (no DB-level conditional update/rowversion on `Discount`). The
    count never exceeds the limit through sequential redemptions, and validation still rejects the
    code once `TimesUsed >= UsageLimit`.
- **Repositories/services/controllers**: `ICategoryRepository`, `IProductRepository`,
  `IOrderRepository`, `ICustomerRepository`, `IRestaurantSettingRepository`,
  `IDiscountRepository` and `IAdminService`, `IKitchenQuery`, `IReportQuery`, `IIdentityService`,
  `ICurrentUserService`, `IDateTimeService`, `IFileStorageService`; application services
  `ICategoryService`, `IProductService`, `IOrderService`, `IPosService`, `ISettingsService`,
  `ICustomerService`, `IDiscountService`, `IBillingService`; controllers `Auth`, `Categories`,
  `Products`, `Orders`, `POS`, `Payments`, `Kitchen`, `Print`, `Reports`, `Inventory`, `Users`,
  `Settings`, `Customers`, `Discounts`, `Billing`.
- Settings fall back to configuration (`Restaurant:*`, `Orders:*`, width 80) until a
  `RestaurantSetting` row is saved.

## Schema-ready but not exposed in the UI
`ProductImage`, `ModifierGroup`, `ModifierOption`, `OrderItemModifier` and `KitchenTicket` have
domain classes, EF configurations and tables but no endpoints or UI yet. There is no admin UI for
billing yet, Admin Orders remains a placeholder screen, and `POST /admin/users/{id}/role` has no UI
yet (Phase 6). Self-service forgot-password has no UI/API yet (admin reset-password covers staff
today; self-service email reset needs SMTP config).

## Missing
Dedicated admin orders/roles screens, deals, refunds, modifier/image editing, customer
accounts/loyalty/order history, split payments/invoices, forgot-password/self-service reset,
tracking timeline/live updates, edit/delete for products/categories/users, shared UI primitive
library, dark-theme palette, real product imagery, concurrent-safe discount redemption, hashed
tracking tokens, proxy-aware rate limits, security headers/CSP/HSTS, startup config validation,
token redaction in logs, real SQL Server integration tests, browser E2E/visual/axe suites, deeper
Angular unit coverage beyond the current 99-test baseline (statements 48.52%), and the remaining
manual checklist items (real printer QA, fresh-machine setup, backup/restore, Lighthouse).

## Next
Execute Phase 3 — Data integrity, concurrency & privacy in `COMPLETION_PLAN.md`: hashed tracking
tokens (migration + backfill), transactional order+discount redemption with a conditional update
(and `Discount` rowversion), payment concurrency, env-gated real SQL Server integration harness in
CI, proxy-aware rate limits across login/refresh/tracking/validate/orders, security headers
(CSP/HSTS etc.), `access_token` redaction in logs, and startup configuration validation. See
`COMPLETION_PLAN.md` for the 14-phase plan, `TESTING.md` for the manual checklist still to walk
(including real-printer QA) and `UI_UX_BLUEPRINT.md` for the screen-level UX backlog.
