# Project Status
Last verified: 2027-01-01 (Phase 1 — quality gates, unit tests & CI baseline).

## Verified on this machine
- `powershell -ExecutionPolicy Bypass -File .\verify.ps1` (repository root, clean shell): **passed
  end-to-end in 109 s** — tools restore, `dotnet build CraveDistrict.sln -warnaserror`,
  `dotnet test --no-build`, NuGet audit, EF pending-model check, `npm run test:ci`, `npm run build`.
- `dotnet build CraveDistrict.sln` (from `Server`): succeeds, 0 warnings, 0 errors.
- `dotnet test CraveDistrict.sln`: **142 tests passing** — Domain 14, Application 30,
  Infrastructure 5, API integration 93 (13 feature tests + 80 baseline auth/RBAC/validation cases in
  `AuthAccessTests.cs`: anonymous `401` on 22 staff routes, garbage bearer `401`, wrong-role `403`,
  allowed-role `200`/`404`, login/order/POS/payment/status/promo validation `400`).
- Client tests (`npm run test:ci` from `Client/crave-district-web`): **62 tests passing in 8 spec
  files** using `@angular/build:unit-test` + Vitest 5.1.2 + happy-dom (`auth.store`, guards, cart
  store, POS store, order store, receipt slip, phone validator, kitchen preparation status).
  `npm run test:coverage` (v8) baseline: statements 35.67% (325/911), branches 48.62% (141/290),
  functions 25.49% (77/302), lines 29.2% (198/678); reports in `coverage/` (gitignored).
- `.github/workflows/ci.yml`: backend (.NET 10.0.x) and frontend (Node 26) jobs matching
  `verify.ps1`; YAML validated with `js-yaml` (exit 0). First GitHub Actions run `53129847185`
  (on `fb6b77b`): **frontend job passed**; backend job passed build/tests/audit but failed the EF
  pending-model step, because GitHub runners have no `Jwt:Key` user-secret for the EF design-time
  host. Fixed in the workflow with step-only throwaway `Jwt__Key`/`ConnectionStrings__Default` env
  values and current action majors (`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`); confirming run recorded in `TESTING.md`.
- `npm run build` (production) succeeds with zero warnings: initial main 311.54 kB JS / styles
  18.26 kB CSS raw; `checkout` and `admin-discounts` compile as lazy chunks.
- `dotnet list CraveDistrict.sln package --vulnerable --include-transitive`: no vulnerable packages
  reported by the configured NuGet sources (all 8 projects clean, including transitive packages).
- EF Core migrations `20261231092459_InitialCreate` and `20270101095707_AddOrderDiscount` applied to
  `localhost\SQLEXPRESS` / `CraveDistrictDb`; `dotnet ef migrations has-pending-model-changes`
  reports `No changes have been made to the model since the last migration.` Schema has 25
  application/identity tables plus `__EFMigrationsHistory`. `Orders` gained nullable
  `DiscountCode nvarchar(40)` and non-null `DiscountAmount decimal(18,2)` default 0 (verified with
  `sqlcmd`).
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
- **Client structure**: `core/` (auth store/service, auth/role/permission guards, auth/error/loading
  interceptors, SignalR service, app config, notification/theme services), four area layouts
  (`public`, `pos`, `kitchen`, `admin` with external templates/styles), feature folders
  (`storefront`, `catalog`, `orders`, `discounts`, `pos`, `kitchen`, `billing`, `reports`, `admin`,
  `authentication`), shared loaders/validators/utilities and reserved `.gitkeep` folders, plus
  `environments/` and `src/assets/` directories. All previous frontend URLs are preserved;
  `/about` and `/pos/dashboard` are additive. Global loading bar and toast host are rendered by
  the app root.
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
- **Admin**: products (add/edit + category quick-add), categories, users (add/enable/disable),
  inventory (add/movement/history), customers (list, add, delete), discounts (list, add, edit,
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
  artifact), 80 baseline auth/RBAC/validation integration cases, Angular unit test target (Vitest +
  happy-dom, `test`/`test:ci`/`test:coverage` scripts, 8 co-located `*.spec.ts` files, 62 tests),
  `readRoles` hardened to drop whitespace-only role claims. `AuthStore` remains in-memory by design
  (refresh tokens in Phase 2).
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
billing yet, and Admin Orders remains a placeholder screen.

## Missing
Dedicated admin orders/roles screens, deals, refunds, modifier/image editing, customer
accounts/loyalty/order history, split payments/invoices, refresh tokens/logout UX, password reset,
tracking timeline/live updates, edit/delete for products/categories/users, shared UI primitive
library, dark-theme palette, real product imagery, concurrent-safe discount redemption, deeper
Angular unit coverage beyond the 62-test Phase 1 baseline (statements 35.67%), browser E2E/visual
regression suites, and the remaining manual browser checklist items. CI is configured; the first
run exposed a missing-user-secret issue in the EF check on GitHub runners, fixed in the workflow
and re-verified on the next push.

## Next
Execute Phase 2 — Session & access security in `COMPLETION_PLAN.md`: refresh-token schema and
migration, `POST /auth/refresh` (HttpOnly cookie, rotation, reuse detection), `POST /auth/logout`,
`POST /auth/change-password`, admin `POST /admin/users/{id}/reset-password`, validating access
tokens against current user state (disabled/lockout, security stamp), and Angular session restore,
single-flight refresh-and-retry interceptor, sign-out controls and password-change UI. After that,
Phase 3 — data integrity, concurrency & privacy. See `COMPLETION_PLAN.md` for the 14-phase plan,
`TESTING.md` for the manual checklist still to walk (including real-printer QA) and
`UI_UX_BLUEPRINT.md` for the screen-level UX backlog.
