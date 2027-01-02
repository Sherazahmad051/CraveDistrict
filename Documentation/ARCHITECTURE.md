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
      PricingSettings.cs, RestaurantProfile.cs
    Features/
      Authentication/               LoginRequest (DTO)
      Catalog/Categories/           ICategoryService, CategoryService, CategoryDto, CategoryInput
      Catalog/Products/             IProductService, ProductService, ProductDto, OptionDto, ProductInput
      Orders/                       IOrderService, OrderService, PlaceOrder, OrderLine
      POS/                          IPosService, PosService, PosOrder, PosOrderResult
      Payments/                     PayRequest, PaymentResult
      Kitchen/                      IKitchenQuery, KitchenOrder, KitchenItem
      Reports/                      IReportQuery, Report, Slice
      Inventory/                    ItemInput, StockInput
      Users/                        UserInput, UserDto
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
      Migrations/                   InitialCreate and AddOrderDiscount migrations + model snapshot
    Identity/                       ApplicationUser, ApplicationRole, IdentityService
    Services/                       AdminService, KitchenQuery, ReportQuery, CurrentUserService, DateTimeService, FileStorageService
    Payments/                       reserved
    DependencyInjection.cs          AddInfrastructure(connectionString, signingKey)
  CraveDistrict.API/                composition root; references Infrastructure (Application transitively)
    Controllers/                    Auth, Categories, Products, Orders, POS, Payments, Kitchen, Print, Reports, Inventory, Users,
                                    Billing, Customers, Discounts, Settings
    Hubs/                           OrderHub (SignalR)
    Middleware/                     GlobalExceptionMiddleware, RequestLoggingMiddleware
    Extensions/                     ServiceCollectionExtensions, ApplicationBuilderExtensions, ClaimsPrincipalExtensions
    Filters/                        AdminExceptionFilter
    Program.cs                      wiring only
  CraveDistrict.Domain.Tests/            14 domain unit tests
  CraveDistrict.Application.Tests/       30 application unit tests (with Fakes.cs)
  CraveDistrict.Infrastructure.Tests/    5 infrastructure tests
  CraveDistrict.API.IntegrationTests/    93 HTTP integration tests (ApiFactory): 13 feature tests
                                         + 80 baseline access-control/validation cases in
                                         AuthAccessTests.cs (HS256 test JWTs via ApiFactory.JwtKey)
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
  auth/                         auth.store.ts (in-memory JWT session), auth.service.ts
  guards/                       auth.guard.ts, role.guard.ts, permission.guard.ts
  interceptors/                 auth.interceptor.ts, error.interceptor.ts, loading.interceptor.ts
  realtime/                     signalr.service.ts (shared /hubs/orders connection)
  configuration/                app-config.ts (API/hub URLs, limits, keys)
  services/                     notification.service.ts, theme.service.ts
layouts/                        public-layout, pos-layout, kitchen-layout, admin-layout (ts/html/css)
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
                                discounts, inventory, users, roles (reserved), reports, settings;
                                admin-page.ts
  discounts/                    discount-api.ts, discount.models.ts (public promo validation)
  authentication/               login (shared by all areas), register (guidance, not routed)
  customers/, inventory/, payments/   reserved feature folders
shared/                         ui/ (loaders implemented; other primitives reserved), validators,
                                utilities, pipes/ and directives/ (reserved)
environments/                   environment.ts and environment.prod.ts
assets/                         images, products, icons, fonts, branding (reserved)
```
All original URLs are preserved: `/`, `/menu`, `/menu/:category`, `/product/:slug`, `/cart`,
`/checkout`, `/track/:orderNumber`, `/pos/login|billing|orders`, `/kitchen/login|orders`,
`/admin/login|products|categories|dashboard|reports|orders|customers|discounts|inventory|users|settings`,
and `/print/:kind/:number`. `/about`, `/pos/dashboard` and `/admin/discounts` were added; admin
Orders remains a titled placeholder page, admin Customers, Discounts and Settings are wired to the
API, and `/admin/categories` is its own category screen. `src/environments/environment*.ts` bind
`apiBaseUrl`/`hubBaseUrl` to
`https://localhost:7100`; the API allows `http://localhost:4200` through CORS for direct XHR and
SignalR calls.
Area layouts replace the single shell; the kitchen board listens to SignalR `OrdersChanged`
through `SignalRService`. Role guards add client-side role and permission checks for the area
routes. Client logic ships with co-located `*.spec.ts` files (8 files, 62 tests) run with
`@angular/build:unit-test` + Vitest + happy-dom via `npm run test:ci` (`tsconfig.spec.json`,
specs excluded from `tsconfig.app.json`; reports in `coverage/`). A full client map, state/data
flow and conventions are in `FRONTEND_ARCHITECTURE.md`; the screen-level design brief is in
`UI_UX_BLUEPRINT.md`.

## Dependencies and composition
`API -> Infrastructure -> Application -> Domain`. Domain depends on nothing. Application never
references EF Core, ASP.NET Core or Infrastructure.

- `Program.cs` reads `Jwt:Key` and `ConnectionStrings:Default`, registers `RestaurantProfile` from
  `Restaurant:*`, then calls `AddApplication(PricingSettings)`,
  `AddInfrastructure(connectionString, signingKey)` and `AddApiServices(configuration, signingKey)`.
- `AddApplication` registers `CategoryService`, `ProductService`, `OrderService`, `PosService`,
  `SettingsService`, `CustomerService`, `DiscountService` and `BillingService`.
- `AddInfrastructure` registers SQL Server `ApplicationDbContext` + `IUnitOfWork`, ASP.NET Core
  Identity, `ICategoryRepository`, `IProductRepository`, `IOrderRepository`, `ICustomerRepository`,
  `IRestaurantSettingRepository`, `IDiscountRepository`, `AdminService`, `KitchenQuery`,
  `ReportQuery`, `IdentityService`, `CurrentUserService`, `DateTimeService` and
  `FileStorageService`.
- `AddApiServices` registers controllers with string enums, ProblemDetails, SignalR, Swagger
  (Development only), the `Frontend` CORS policy from `Cors:AllowedOrigins`, JWT bearer
  authentication/authorization and the `login`/`orders` rate-limit policies.
- `UseApiPipeline` adds the exception/HTTPS/CORS/Swagger/logging/authentication/rate-limit
  middleware, maps controllers and `/hubs/orders`, and broadcasts `OrdersChanged` after a successful
  `POST` to `/api/v1/orders*` or `/api/v1/pos*`.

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
  `20261231092459_InitialCreate` and `20270101095707_AddOrderDiscount` (adds nullable
  `Orders.DiscountCode nvarchar(40)` and non-null `Orders.DiscountAmount decimal(18,2)` default 0).
  Discounts, bills and receipts read the stored snapshot on the order, so later edits to a
  `Discount` row do not change existing orders.

## Testing and CI
- `verify.ps1` (repository root) is the single local quality gate: `dotnet tool restore`,
  `dotnet build CraveDistrict.sln -warnaserror` (warnings are errors), `dotnet test --no-build`,
  NuGet audit (`dotnet list package --vulnerable --include-transitive`, fails when vulnerable
  packages are reported), `dotnet ef migrations has-pending-model-changes --no-build`,
  `npm run test:ci` and `npm run build`. `-SkipBackend` or `-SkipFrontend` runs one side only; it
  runs `npm ci` when `node_modules` is missing. Backend total: **142 tests** (Domain 14,
  Application 30, Infrastructure 5, API integration 93).
- Integration tests use `WebApplicationFactory` + in-memory EF (no SQL Server) in the `Testing`
  environment. `ApiFactory.JwtKey` is a fixed test-only HS256 key; `AuthAccessTests.cs` mints
  tokens with `JsonWebTokenHandler` (issuer/audience `crave-district`, `ClaimTypes.Role`) to cover
  anonymous `401`, wrong-role `403`, allowed-role access and malformed-input `400`s across the
  staff routes without seeding Identity.
- Client tests: `@angular/build:unit-test` builder with Vitest 5.1.2 + happy-dom 21.0.4,
  `tsconfig.spec.json`, scripts `test`/`test:ci`/`test:coverage`; 62 tests across 8 `*.spec.ts`
  files; v8 coverage baseline statements 35.67%, branches 48.62%, functions 25.49%, lines 29.2%.
- `.github/workflows/ci.yml` mirrors the gate in two `ubuntu-latest` jobs: `backend` (.NET
  `10.0.x`, working directory `Server`: tool restore, build `-warnaserror`, test, NuGet audit,
  pending-model check) and `frontend` (Node 26 with npm cache: `npm ci`, `npm run test:ci`,
  `npm run build`, uploads `dist/` as `crave-district-web-dist`). Triggers: pushes to `master`,
  pull requests, manual dispatch; `contents: read`, concurrency cancel-in-progress. YAML validated
  with `js-yaml`. Actions used: `checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`. The EF pending-model step supplies throwaway `Jwt__Key` /
  `ConnectionStrings__Default` environment values because runners have no user-secrets and the EF
  design-time host executes `Program.cs` (which reads `Jwt:Key`); `has-pending-model-changes` does
  not connect to a database. The first run's frontend job passed; its backend job failed only on
  that missing setting, which the workflow now provides.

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
  Administrator, Manager, Cashier, Kitchen.
- Login issues a signed 30-minute JWT access token (issuer/audience `crave-district`); staff endpoints
  use role-based `[Authorize]` attributes. Refresh tokens, logout and token revocation are planned.
- Rate limits: `POST /api/v1/auth/login` 5 requests/minute/IP; `POST /api/v1/orders` 10/minute/IP.
- SignalR accepts the JWT in the `access_token` query string only for `/hubs/*`; clients reload state
  on reconnect.
- `Jwt:Key` and the seed admin credentials live in `dotnet user-secrets`; the Development connection
  string has a default in `appsettings.Development.json` and can be overridden by user-secrets.
  Production secrets must come from environment variables.
- Tracking links use a random 192-bit token checked by the API; storing only a hash is a planned
  hardening item. Product uploads are not exposed yet; `FileStorageService` only stores JPG/PNG/WebP
  under the API's `uploads` folder.
