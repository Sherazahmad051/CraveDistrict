# Architecture

## Repository layout
```
crave-district-project/
  Client/crave-district-web/        Angular 22 app (website, POS, kitchen, admin)
  Server/                           .NET 10 backend solution
  Documentation/                    architecture, frontend map, UI/UX blueprint, API, database,
                                    roadmap, testing and plans
  setup.ps1, start.ps1, smoke-test.ps1, verify.ps1
  .github/workflows/ci.yml          CI: backend (.NET 10) + frontend (Node 26) jobs
```

## Backend solution (`Server/CraveDistrict.sln`)
```
Server/
  CraveDistrict.sln                 4 source projects + 4 test projects
  Directory.Build.props             shared build settings (net10.0, nullable, implicit usings, NuGet audit)
  Directory.Packages.props          central NuGet versions (CPM + transitive pinning)
  .config/dotnet-tools.json         pinned dotnet-ef 10.0.16
  CraveDistrict.Domain/             entities and business rules; no project references, no packages
    Common/                         BaseEntity, AuditableEntity, IDomainEvent
    Entities/
      Catalog/                      Category, Product, ProductVariant, ProductAddon, ProductImage*, ModifierGroup*, ModifierOption*
      Customers/                    Customer
      Discounts/                    Discount
      Inventory/                    InventoryItem, StockTransaction
      Kitchen/                      KitchenTicket*
      Ordering/                     Order, OrderItem, OrderItemModifier*, OrderStatusHistory
      Payments/                     Payment
      Settings/                     RestaurantSetting
    Enums/                          OrderStatus, OrderType, PaymentMethod, PaymentStatus, ProductStatus, StockType, DiscountType
    Events/                         OrderPlacedEvent, OrderStatusChangedEvent
    Exceptions/                     DomainException
    ValueObjects/                   Money
  CraveDistrict.Application/        use cases, DTOs and ports; references Domain only
    Abstractions/
      Repositories/                 ICategoryRepository, IProductRepository, IOrderRepository, ICustomerRepository,
                                    IRestaurantSettingRepository, IDiscountRepository
      Services/                     IAdminService
    Common/
      Interfaces/                   IIdentityService, ICurrentUserService, IDateTimeService, IFileStorageService, IUnitOfWork
      Models/                       ApiResponse<T>, PagedResult<T>
      PricingSettings.cs, RestaurantProfile.cs, AuthTokenSettings.cs (access/refresh lifetimes)
    Features/
      Authentication/               LoginRequest, ChangePasswordRequest, AuthTokens (DTOs)
      Catalog/Categories/           ICategoryService, CategoryService, CategoryDto, CategoryInput
      Catalog/Products/             IProductService, ProductService, ProductDto, OptionDto, ProductInput
      Orders/                       IOrderService, OrderService, PlaceOrder, OrderLine
      POS/                          IPosService, PosService, PosOrder, PosOrderResult
      Payments/                     PayRequest, PaymentResult
      Kitchen/                      IKitchenQuery, KitchenOrder, KitchenItem
      Reports/                      IReportQuery, Report, Slice
      Inventory/                    ItemInput, StockInput
      Users/                        UserInput, UserDto, ResetPasswordRequest, SetRoleRequest
      Billing/                      IBillingService, BillingService, BillDto/BillLineDto
      Customers/                    ICustomerService, CustomerService, CustomerDto/CustomerInput
      Discounts/                    IDiscountService, DiscountService, DiscountDto/DiscountInput/validation DTOs
      Settings/                     ISettingsService, SettingsService, SettingsDto/SettingsInput
    DependencyInjection.cs          AddApplication(PricingSettings)
  CraveDistrict.Infrastructure/     adapters; references Application
    Persistence/
      Context/                      ApplicationDbContext (IdentityDbContext + IUnitOfWork)
      Configurations/               one IEntityTypeConfiguration per mapped entity
      Repositories/                 GenericRepository<T>, CategoryRepository, ProductRepository, OrderRepository,
                                    CustomerRepository, RestaurantSettingRepository, DiscountRepository
      Seed/                         DbSeeder (migrations + roles/admin/menu seed)
      Migrations/                   InitialCreate, AddOrderDiscount and AddRefreshTokens migrations + model snapshot
    Identity/                       ApplicationUser, ApplicationRole, IdentityService, RefreshToken, RefreshTokenCodec
    Services/                       AdminService, KitchenQuery, ReportQuery, CurrentUserService, DateTimeService, FileStorageService
    Payments/                       reserved
    DependencyInjection.cs          AddInfrastructure(connectionString, signingKey, tokenSettings)
  CraveDistrict.API/                composition root; references Infrastructure (Application transitively)
    Controllers/                    Auth, Categories, Products, Orders, POS, Payments, Kitchen, Print, Reports, Inventory, Users,
                                    Billing, Customers, Discounts, Settings
    Security/                       RefreshTokenCookie (crave_refresh HttpOnly cookie helper)
    Hubs/                           OrderHub (SignalR)
    Middleware/                     GlobalExceptionMiddleware, RequestLoggingMiddleware
    Extensions/                     ServiceCollectionExtensions, ApplicationBuilderExtensions, ClaimsPrincipalExtensions
    Filters/                        AdminExceptionFilter
    Program.cs                      wiring only
  CraveDistrict.Domain.Tests/            14 domain unit tests
  CraveDistrict.Application.Tests/       30 application unit tests (with Fakes.cs)
  CraveDistrict.Infrastructure.Tests/    8 infrastructure tests (ModelTests + RefreshTokenCodecTests)
  CraveDistrict.API.IntegrationTests/    115 HTTP integration tests (ApiFactory): 13 feature tests
                                         + 89 baseline access-control/validation cases in
                                         AuthAccessTests.cs + 13 session tests in SessionAuthTests.cs
                                         (HS256 test JWTs via ApiFactory.JwtKey)
```

`*` Planned entities are real domain classes, mapped in `ApplicationDbContext` and included in the
`InitialCreate` schema. `Customer`, `Discount` and `RestaurantSetting` now have repositories,
services and controllers; `ProductImage`, `ModifierGroup`, `ModifierOption`, `OrderItemModifier`
and `KitchenTicket` are still schema-ready with no feature endpoints.

## Frontend (`Client/crave-district-web/src/app`)
```
app.ts / app.html / app.css     router-outlet, global loading bar and toast host
app.config.ts                   HTTP interceptors, catalogue initializer, theme, router
app.routes.ts                   lazy area routes, guards and permissions
core/
  auth/                         auth.store.ts (in-memory JWT session + expiry), auth.service.ts
                                (restore/login/refresh/logout/change-password/proactive timer)
  guards/                       auth.guard.ts, role.guard.ts, permission.guard.ts
  interceptors/                 auth.interceptor.ts (bearer + refresh-and-retry on 401),
                                error.interceptor.ts, loading.interceptor.ts
  realtime/                     signalr.service.ts (shared /hubs/orders connection)
  configuration/                app-config.ts (API/hub URLs, limits, keys)
  services/                     notification.service.ts, theme.service.ts
layouts/                        public-layout, pos-layout, kitchen-layout, admin-layout (ts/html/css);
                                each header includes <app-session-menu>
features/
  storefront/                   home, menu, product-details, cart (+ cart.store), checkout,
                                order-tracking, about, not-found
  catalog/                      catalog-api.ts, catalog.models.ts, products/, categories/,
                                variants/ and modifiers/ (reserved)
  orders/                       order.models.ts, order-api.ts, order.store.ts
  pos/                          pos.store.ts, dashboard, terminal, cart, checkout, payment,
                                order-history
  kitchen/                      order-board, order-details, preparation-status, kitchen.models.ts
  billing/                      receipts, kot, printing (PrintSlip), billing.models.ts
  reports/                      reports.ts (summary + bar lists)
  admin/                        dashboard, products, categories, orders (placeholder), customers,
                                discounts, inventory, users (incl. reset-password row form), roles
                                (reserved), reports, settings; admin-page.ts
  discounts/                    discount-api.ts, discount.models.ts (public promo validation)
  authentication/               login (shared by all areas), change-password (staff self-service),
                                register (guidance, not routed)
  customers/, inventory/, payments/   reserved feature folders
shared/                         ui/ (loaders + session-menu implemented; other primitives reserved),
                                validators, utilities, pipes/ and directives/ (reserved)
environments/                   environment.ts and environment.prod.ts
assets/                         images, products, icons, fonts, branding (reserved)
```
All original URLs are preserved: `/`, `/menu`, `/menu/:category`, `/product/:slug`, `/cart`,
`/checkout`, `/track/:orderNumber`, `/pos/login|billing|orders`, `/kitchen/login|orders`,
`/admin/login|products|categories|dashboard|reports|orders|customers|discounts|inventory|users|settings`,
and `/print/:kind/:number`. `/about`, `/pos/dashboard`, `/admin/discounts` and the Phase 2
self-service `/account/password` screen were added. The UI/UX rebuild (areas A–G) rebuilt every
screen on the shared design system; there are no placeholder screens left. Admin Orders is a real
register backed by `GET /api/v1/orders?page=N`, admin Users supports role change and password
reset, and Customers, Discounts, Inventory, Settings, Products, Categories, Reports and Dashboard
are all wired to the API. `src/environments/environment*.ts` bind `apiBaseUrl`/`hubBaseUrl` to
`https://localhost:7100`; the API allows `http://localhost:4200` through CORS for direct XHR and
SignalR calls (credentials included for the refresh cookie).
Area layouts replace the single shell; every layout header shows the session menu (`Change password`
and `Sign out`) for signed-in staff and nothing for guests. The kitchen board listens to SignalR
`OrdersChanged` through `SignalRService`. Role guards add client-side role and permission checks
for the area routes. Client logic ships with co-located `*.spec.ts` files (12 files, 99 tests) run
with `@angular/build:unit-test` + Vitest + happy-dom via `npm run test:ci` (`tsconfig.spec.json`,
specs excluded from `tsconfig.app.json`; reports in `coverage/`). A full client map, state/data
flow and conventions are in `FRONTEND_ARCHITECTURE.md`; the screen-level design brief is in
`UI_UX_BLUEPRINT.md`.

## Dependencies and composition
`API -> Infrastructure -> Application -> Domain`. Domain depends on nothing. Application never
references EF Core, ASP.NET Core or Infrastructure.

- `Program.cs` reads `Jwt:Key` and `ConnectionStrings:Default`, registers `RestaurantProfile` from
  `Restaurant:*` and `AuthTokenSettings` from `Auth:AccessTokenMinutes` (default 30) /
  `Auth:RefreshTokenDays` (default 7), then calls `AddApplication(PricingSettings)`,
  `AddInfrastructure(connectionString, signingKey, tokenSettings)` and
  `AddApiServices(configuration, signingKey)`.
- `AddApplication` registers `CategoryService`, `ProductService`, `OrderService`, `PosService`,
  `SettingsService`, `CustomerService`, `DiscountService` and `BillingService`.
- `AddInfrastructure` registers SQL Server `ApplicationDbContext` + `IUnitOfWork`, ASP.NET Core
  Identity, `ICategoryRepository`, `IProductRepository`, `IOrderRepository`, `ICustomerRepository`,
  `IRestaurantSettingRepository`, `IDiscountRepository`, `AdminService`, `KitchenQuery`,
  `ReportQuery`, `IdentityService`, `CurrentUserService`, `DateTimeService` and
  `FileStorageService`.
- `AddApiServices` registers controllers with string enums, ProblemDetails, SignalR, Swagger
  (Development only), the `Frontend` CORS policy from `Cors:AllowedOrigins`, JWT bearer
  authentication/authorization (`MapInboundClaims = false`; `OnTokenValidated` checks the `stamp`
  claim through `IIdentityService.IsSessionValidAsync`, skipping tokens that have no `stamp` claim)
  and the `login` (5/min), `auth` (30/min) and `orders` (10/min) rate-limit policies.
- `UseApiPipeline` adds the exception handler/HTTPS/CORS/Swagger/logging/authentication/rate-limit
  middleware in order, maps controllers and `/hubs/orders`, and broadcasts `OrdersChanged` after a
  successful `POST` to `/api/v1/orders*` or `/api/v1/pos*`. `UseExceptionHandler()` is registered
  **before** the custom `GlobalExceptionMiddleware` (the outer one catches first): the custom
  middleware maps `ArgumentException`/`InvalidOperationException`/etc. to `400`/`409`/`403`/`404`
  ProblemDetails and writes `application/problem+json` via `WriteAsJsonAsync`; if the built-in
  handler wrapped it instead, validation `ArgumentException`s would become generic `500`s. The
  `401` from the stamp check is returned by the JWT handler (challenge with ProblemDetails body).

## Key rules
- `OrderService.PlaceAsync` is the single pricing path for website and POS orders. Clients send ids and
  quantities (and an optional promo code), never prices. Tax and delivery fee come from
  `ISettingsService.GetAsync` (saved `RestaurantSetting`, or `PricingSettings` from
  `Orders:TaxRate`/`Orders:DeliveryFee` until saved). Receipt printing uses the same settings for
  restaurant details and width.
- Discount flow in `OrderService.PlaceAsync` (constructor injects `IDiscountService` alongside the
  order/product repositories, settings and clock):
  1. Return the existing order when the idempotency key is already known (no revalidation, no
     redemption).
  2. Price lines from server product/variant/add-on data and sum the subtotal.
  3. If `discountCode` is present, call `IDiscountService.ValidateAsync(code, subtotal)`. An invalid
     code throws `ArgumentException(message)`, which the API returns as `400`; nothing is saved.
  4. Compute tax on the discounted subtotal with `MidpointRounding.AwayFromZero`; the delivery
     fee is never discounted.
  5. `Order.ApplyDiscount(promo.Code, promo.DiscountAmount)` validates and snapshots the code and
     amount on the domain entity (one discount per order, `0 < amount <= Subtotal`, recomputes
     `Total = Subtotal - DiscountAmount + Tax + DeliveryFee`).
  6. Save with `IOrderRepository.TryAddAsync` (unique idempotency index). Only when this call wins
     does it call `IDiscountService.RedeemAsync(code)`, which increments `Discount.TimesUsed` while
     below `UsageLimit`. Sequential orders stop at the limit; two distinct orders submitted at the
     same instant can still both redeem the last use (no database-conditional update yet).
  `ValidateAsync` is also exposed publicly as `POST /api/v1/discounts/validate` for UI previews and
  never consumes a code. Admin discount DTOs map `ValidFrom`/`ValidTo` as UTC (`DateTimeKind.Utc`)
  so the client receives `Z` timestamps and converts them to/from local `datetime-local` inputs.
- Order creation requires an `Idempotency-Key` header (16-64 chars) backed by a unique index; repeating
  the key returns the same order.
- Status changes go through `Order.MoveTo`, which validates transitions and records
  `OrderStatusHistory`; `Orders` has a `RowVersion` concurrency token.
- `Payment` is one-to-one with `Order`. `Order.Pay` validates the amount, records the payment and
  confirms a `Pending` order; a second payment request returns the existing change.
- Domain validation raises `ArgumentException`/`InvalidOperationException`; API middleware and filters
  turn them into ProblemDetails (400/403/404/409/500). Existing frontend responses keep their shapes.
- EF Core migrations live in `CraveDistrict.Infrastructure/Persistence/Migrations` (namespace
  `CraveDistrict.Infrastructure.Persistence.Migrations`). The applied migrations are
  `20261231092459_InitialCreate`, `20270101095707_AddOrderDiscount` (adds nullable
  `Orders.DiscountCode nvarchar(40)` and non-null `Orders.DiscountAmount decimal(18,2)` default 0)
  and `20270102051352_AddRefreshTokens` (adds the `RefreshToken` table and its indexes).
  Discounts, bills and receipts read the stored snapshot on the order, so later edits to a
  `Discount` row do not change existing orders.
- Token lifecycle: `IdentityService.LoginAsync` issues an access JWT (`sub`, `jti`, `stamp`, role)
  plus a 64-byte random refresh token; only its SHA-256 hash is stored (`RefreshTokenCodec`).
  `RefreshAsync` loads the row by hash, rejects revoked/expired rows (a revoked row revokes its
  whole `FamilyId`), checks the user's lockout and security stamp, rotates the row, and saves in one
  transaction (a `DbUpdateConcurrencyException` from a simultaneous rotation clears the change
  tracker and revokes the family). `ChangePasswordAsync`, `ResetPasswordAsync`, `SetUserRoleAsync`
  and `SetUserActiveAsync` (disable) revoke all active rows for the user; `LogoutAsync` revokes the
  presented token's family. `RefreshTokenCookie` (API/Security) writes/deletes the `crave_refresh`
  cookie (`HttpOnly`, `Secure`, `SameSite=None`, `Path=/api/v1/auth`, `IsEssential`, refresh
  lifetime expiry); `AuthController` returns `{ accessToken }` for login and refresh, `204` for
  logout (idempotent) and change-password (also deletes the caller cookie). `UsersController` adds
  admin `reset-password` and `role` endpoints; the latter replaces the single role inside a
  transaction, raises a new security stamp and rejects changing the caller's own role.

## Testing and CI
- `verify.ps1` (repository root) is the single local quality gate: `dotnet tool restore`,
  `dotnet build CraveDistrict.sln -warnaserror` (warnings are errors), `dotnet test --no-build`,
  NuGet audit (`dotnet list package --vulnerable --include-transitive`, fails when vulnerable
  packages are reported), `dotnet ef migrations has-pending-model-changes --no-build`,
  `npm run test:ci` and `npm run build`. `-SkipBackend` or `-SkipFrontend` runs one side only; it
  runs `npm ci` when `node_modules` is missing. Backend total: **167 tests** (Domain 14,
  Application 30, Infrastructure 8, API integration 115). Last full run (2027-01-02): green in
  111 s, 0 warnings / 0 errors.
- Integration tests use `WebApplicationFactory` + in-memory EF (no SQL Server) in the `Testing`
  environment (`ApiFactory` ignores `InMemoryEventId.TransactionIgnoredWarning` for transactions).
  `ApiFactory` signs real login JWTs with `JsonWebTokenHandler` (issuer/audience `crave-district`,
  `sub`, `jti`, `stamp`, `ClaimTypes.Role`); `AuthAccessTests.cs` mints stamp-less tokens with
  `ApiFactory.JwtKey` to cover anonymous `401`, wrong-role `403`, allowed-role access and
  malformed-input `400`s across the staff routes without seeding Identity. Phase 2 added
  `SessionAuthTests.cs` (13 tests: login sets the cookie, refresh rotation/reuse/family revocation,
  logout idempotency, change-password, admin reset-password, role change, disable/enable, stamp
  rejection) plus new rows in `AuthAccessTests.cs` (89 cases total) for the new endpoints and
  validation; the 8 infrastructure tests are `ModelTests` (2, now covering the `RefreshToken`
  mapping), `RefreshTokenCodecTests` (3), `DateTimeServiceTests` and `ReportQueryTests`.
- Client tests: `@angular/build:unit-test` builder with Vitest 5.1.2 + happy-dom 21.0.4,
  `tsconfig.spec.json`, scripts `test`/`test:ci`/`test:coverage`; 99 tests across 12 `*.spec.ts`
  files (Phase 2 added `auth.service.spec.ts` 20, `auth.interceptor.spec.ts` 9,
  `change-password.spec.ts` 6 and `session-menu.spec.ts` 2, and extended `auth.store.spec.ts` to
  8); v8 coverage after Phase 2: statements 48.52%, branches 65.35%, functions 36.02%, lines
  43.65% (Phase 1 baseline was 35.67% / 48.62% / 25.49% / 29.2%).
- `.github/workflows/ci.yml` mirrors the gate in two `ubuntu-latest` jobs: `backend` (.NET
  `10.0.x`, working directory `Server`: tool restore, build `-warnaserror`, test, NuGet audit,
  pending-model check) and `frontend` (Node 26 with npm cache: `npm ci`, `npm run test:ci`,
  `npm run build`, uploads `dist/` as `crave-district-web-dist`). Triggers: pushes to `master`,
  pull requests, manual dispatch; `contents: read`, concurrency cancel-in-progress. YAML validated
  with `js-yaml`. Actions used: `checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`. The EF pending-model step supplies throwaway `Jwt__Key` /
  `ConnectionStrings__Default` environment values because runners have no user-secrets and the EF
  design-time host executes `Program.cs` (which reads `Jwt:Key`); `has-pending-model-changes` does
  not connect to a database. First run `53129847185` (on `fb6b77b`): frontend passed; backend
  failed only on that missing setting. Fix commit `e556c6f` ran as **run `53252066983`**: both
  `Backend (.NET 10)` and `Frontend (Angular 22)` jobs green.

## Packages
- All NuGet versions are declared once in `Server/Directory.Packages.props`; ASP.NET Core, EF Core and
  Identity packages are `10.0.16`, test packages are xUnit 2.9.3, xunit.runner.visualstudio 3.1.5 and
  Microsoft.NET.Test.Sdk 17.14.2.
- `CentralPackageTransitivePinningEnabled` pins `Microsoft.Bcl.Cryptography` 10.0.16 to clear
  CVE-2026-128145 (GHSA-jhxf-6qff-p2jg) pulled in through `Microsoft.Data.SqlClient` / IdentityModel.
- `Microsoft.EntityFrameworkCore.Design` is a private design-time dependency of the API (startup
  project). `dotnet-ef` 10.0.16 is a local tool in `Server/.config/dotnet-tools.json`.
- `Swashbuckle.AspNetCore` 10.3.1 provides Swagger UI/OpenAPI in Development only (`/swagger`,
  `/swagger/v1/swagger.json`) with a Bearer JWT security scheme.

## Security
- ASP.NET Core Identity handles password hashing, unique email and lockout; four roles are seeded:
  Administrator, Manager, Cashier, Kitchen. Password policy is Identity's default (10+ chars with
  upper/lower/digit/symbol; enforced by `AddUser`, `change-password` and admin `reset-password`).
- **Sessions (Phase 2)**: login and refresh issue a signed access JWT (HS256, issuer/audience
  `crave-district`, `sub`, `jti`, `stamp`, role) valid for `Auth:AccessTokenMinutes` (default 30) and
  a rotating refresh token valid for `Auth:RefreshTokenDays` (default 7). The refresh token is an
  86-char opaque 64-byte random value sent only as the `crave_refresh` cookie (`HttpOnly`, `Secure`,
  `SameSite=None`, `Path=/api/v1/auth`, `IsEssential`); only its SHA-256 hash is stored in
  `RefreshToken.TokenHash` (unique). Nothing is written to `localStorage`/`sessionStorage`; the
  client keeps the access token in memory and calls auth endpoints with `withCredentials`.
- **Validation and revocation**: `MapInboundClaims = false`; `OnTokenValidated` rejects a token
  whose `stamp` no longer matches the user's `SecurityStamp` or whose account is missing/locked out
  (disabled) with `"The session is no longer valid. Sign in again."` (a user lookup per
  authenticated request; tokens without `stamp` are test-only). Every refresh rotates the token and revokes
  the presented row; replaying a revoked/rotated token returns `401` and revokes the whole family;
  concurrent rotation is handled by `RowVersion` + family revocation. Logout revokes the family and
  clears the cookie (idempotent `204`). Change-password, admin reset-password, role change and
  disable revoke all refresh tokens and change the security stamp, so existing access tokens and
  cookies stop working immediately (re-enabling does not revive them). Admins cannot disable
  themselves or change their own role.
- **Rate limits** (fixed window per IP, in-memory): `login` 5/minute on `/auth/login`; `auth`
  30/minute on `/auth/refresh`, `/auth/logout`, `/auth/change-password`; `orders` 10/minute on
  `POST /orders`. Limits are per-connection IP (not yet proxy-aware; Phase 3).
- SignalR accepts the JWT in the `access_token` query string only for `/hubs/*`; tokens are
  short-lived and validated by the same stamp check. Log redaction of query tokens and security
  headers/CSP/HSTS are Phase 3 items.
- `Jwt:Key` and the seed admin credentials live in `dotnet user-secrets`; the Development connection
  string has a default in `appsettings.Development.json` and can be overridden by user-secrets.
  Production secrets must come from environment variables.
- Tracking links use a random 192-bit token checked by the API; storing only a hash is a planned
  hardening item (Phase 3). Product uploads are not exposed yet; `FileStorageService` only stores
  JPG/PNG/WebP under the API's `uploads` folder.
- Remaining gaps planned for Phase 3+: proxy-aware rate limits, hashed tracking tokens, security
  headers (HSTS/CSP/X-Content-Type-Options), redaction of tokens/emails from logs, reconciliation of
  `X-Forwarded-For` handling, production hosting/secrets and self-service password reset via SMTP.
