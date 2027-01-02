# CRAVE DISTRICT
| Folder | Content |
|---|---|
| `Client/crave-district-web` | Angular 22 app: website, POS, kitchen, admin |
| `Server` | .NET 10 solution (`CraveDistrict.sln`): API, Clean Architecture layers and tests |
| `Documentation` | Architecture, frontend structure, UI/UX blueprint, roadmap, completion plan, API contract, database design, status and testing |

The phase-wise plan to finish the product (14 phases, release gates, gap traceability and external
dependencies) is `Documentation/COMPLETION_PLAN.md`.

## Database
SQL Server Express instance `localhost\SQLEXPRESS`, database `CraveDistrictDb`.
The development connection string lives in `Server/CraveDistrict.API/appsettings.Development.json`
(and can be overridden with `dotnet user-secrets`). On startup in Development the API applies
pending EF Core migrations and seeds the staff roles, an admin user and the starter menu.

## Run
Needs .NET 10 SDK, SQL Server Express, Node.js (22.22.3+, 24.15+ or 26) and internet access.

1. `powershell -ExecutionPolicy Bypass -File .\setup.ps1` (once)
2. `powershell -ExecutionPolicy Bypass -File .\start.ps1`

Website `http://localhost:4200`; staff at `/pos/login`, `/kitchen/login`, `/admin/login`.
The API runs at `https://localhost:7100` (Swagger UI at `https://localhost:7100/swagger/index.html`
in Development). `smoke-test.ps1` creates a real test order: development database only.

## Verify and test
From the repository root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\verify.ps1
```

`verify.ps1` is the single local quality gate: backend tool restore, `dotnet build -warnaserror`
(0 warnings), **167 backend tests** (Domain 14, Application 30, Infrastructure 8, API integration
115 = 13 feature + 89 auth/RBAC/validation + 13 session tests), NuGet vulnerability audit, EF Core
pending-model check, **99 Angular unit tests** (12 spec files, Vitest + happy-dom) and the
production build. Add `-SkipBackend` or `-SkipFrontend` to run one side. The last full run
(2027-01-02, Phase 2) passed in 111 s.

The same checks run in GitHub Actions via `.github/workflows/ci.yml` (backend .NET 10 job and
frontend Node 26 job) on pushes to `master`, pull requests and manual dispatch; the frontend job
uploads the `dist` build as an artifact. Both jobs were green on run `53252066983` (`e556c6f`);
the run for each later push is checked the same way and recorded in `Documentation/TESTING.md`.

Individual commands:

```powershell
cd Server
dotnet test CraveDistrict.sln --no-build

cd ..\Client\crave-district-web
npm run test           # Angular unit tests in watch mode
npm run test:ci        # single run (CI / verify.ps1)
npm run test:coverage  # single run + coverage report in coverage/ (gitignored)
```

Test commands, coverage (statements 48.52%, branches 65.35%, functions 36.02%, lines 43.65%),
CI details and the signed-in QA records are in `Documentation/TESTING.md`; the per-file client
spec table is in `Documentation/FRONTEND_ARCHITECTURE.md`.

## Frontend API binding
`Client/crave-district-web/src/environments/environment.ts` and `environment.prod.ts` set
`apiBaseUrl` and `hubBaseUrl` to `https://localhost:7100`, so the Angular app calls the API
directly. The API allows the web origin through its `Frontend` CORS policy
(`Cors:AllowedOrigins` in `Server/CraveDistrict.API/appsettings.json`, default
`http://localhost:4200`) with credentials, because the refresh token travels only in the HttpOnly
`crave_refresh` cookie (`Path=/api/v1/auth`, `Secure`, `SameSite=None`). `proxy.conf.json` remains
as a fallback if both environment URLs are set to `''` for a same-origin/relative deployment
(recommended for production so the cookie is first-party).

Only one API instance can bind `https://localhost:7100`; stop any running API (Visual Studio or
`dotnet run`) before starting another.

## Backend architecture
```
Server/
  CraveDistrict.sln
  CraveDistrict.Domain/          entities, enums, value objects, domain events and exceptions
  CraveDistrict.Application/     feature use cases, DTOs and interfaces (ports)
  CraveDistrict.Infrastructure/  EF Core, Identity, repositories, queries and services
  CraveDistrict.API/             controllers, SignalR hub, middleware, filters, wiring
  CraveDistrict.Domain.Tests/
  CraveDistrict.Application.Tests/
  CraveDistrict.Infrastructure.Tests/
  CraveDistrict.API.IntegrationTests/
```
Dependencies point inward: `API -> Infrastructure -> Application -> Domain`. Domain has no project
references. NuGet versions are centralised in `Server/Directory.Packages.props`; shared build
settings are in `Server/Directory.Build.props`. The EF Core CLI tool is pinned in
`Server/.config/dotnet-tools.json`. See `Documentation/ARCHITECTURE.md` for the full layout.

Composition and registrations:
- `Application/DependencyInjection.cs` registers the use-case services: `ICategoryService`,
  `IProductService`, `IOrderService`, `IPosService`, `ISettingsService`, `ICustomerService`,
  `IDiscountService`, `IBillingService`.
- `Infrastructure/DependencyInjection.cs` registers the DbContext and unit of work, Identity, the
  repositories (`ICategoryRepository`, `IProductRepository`, `IOrderRepository`,
  `ICustomerRepository`, `IRestaurantSettingRepository`, `IDiscountRepository`) and the
  infrastructure services (`IAdminService`, `IKitchenQuery`, `IReportQuery`, `IIdentityService`,
  `ICurrentUserService`, `IDateTimeService`, `IFileStorageService`).
- Controllers are discovered by `AddControllers` in the API project (`Auth`, `Categories`,
  `Products`, `Orders`, `POS`, `Payments`, `Kitchen`, `Print`, `Reports`, `Inventory`, `Users`,
  `Settings`, `Customers`, `Discounts`, `Billing`).

Endpoints added on top of the original contract (details in `Documentation/API_CONTRACT.md`):
`GET /api/v1/settings` (public), `PUT /api/v1/admin/settings` (Administrator),
`/api/v1/admin/customers` CRUD/search (Administrator, Manager), `POST /api/v1/discounts/validate`
(public) and `/api/v1/admin/discounts` CRUD (Administrator, Manager), and
`GET /api/v1/billing/orders/{number}` (Administrator, Manager, Cashier). Phase 2 added sessions:
`POST /api/v1/auth/login` keeps its `{ accessToken }` body and now sets the HttpOnly
`crave_refresh` cookie; new `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` and
`POST /api/v1/auth/change-password`; admin `POST /api/v1/admin/users/{id}/reset-password` and
`POST /api/v1/admin/users/{id}/role` (API-only; no UI yet). Access tokens last
`Auth:AccessTokenMinutes` (default 30) and refresh tokens `Auth:RefreshTokenDays` (default 7);
disabling a user, changing a password or changing a role revokes existing sessions immediately.
Saved settings drive tax/delivery pricing for new orders and the restaurant details/width on
printed receipts.
Promo codes are managed in Admin → Discounts (`/admin/discounts`), previewed with
`POST /api/v1/discounts/validate`, and applied by the server on `POST /api/v1/orders` and
`POST /api/v1/pos/orders` (optional `discountCode`): the order snapshots `discountCode` and
`discountAmount`, tax is calculated on the discounted subtotal (delivery fee is never discounted),
usage is counted once per saved order (an idempotent retry does not count again), and the
discount appears in the order response, tracking, staff order list, bill and receipt. Existing
orders/bills keep their stored snapshot when a code is edited or deleted. Known limitation:
simultaneous distinct orders on the last use of a limited code can over-count (no conditional
update yet).

```powershell
cd Server
dotnet tool restore
dotnet build CraveDistrict.sln
dotnet test CraveDistrict.sln
dotnet ef migrations add <Name> --project CraveDistrict.Infrastructure --startup-project CraveDistrict.API --output-dir Persistence\Migrations
dotnet ef database update --project CraveDistrict.Infrastructure --startup-project CraveDistrict.API
```

```powershell
cd Client\crave-district-web
npm install
npm run build
npm start
```

## Frontend architecture
```
Client/crave-district-web/src/app/
  core/          auth store/service, guards, interceptors, SignalR, app config, notifications, theme
  layouts/       public-layout, pos-layout, kitchen-layout, admin-layout
  features/      storefront, catalog, orders, pos, kitchen, billing, reports, admin, authentication
  shared/        ui/loaders, validators, utilities and reserved UI primitives
src/environments/  development and production API/hub base URLs
src/assets/        images, products, icons, fonts, branding
```
Routes are lazy-loaded per area; the kitchen board receives `OrdersChanged` from `/hubs/orders`.
Unit tests are co-located `*.spec.ts` files run with the Angular `unit-test` builder (Vitest +
happy-dom); see `Documentation/TESTING.md`.
The client keeps access JWTs in memory only (nothing in `localStorage`/`sessionStorage`),
restores a staff session from the HttpOnly refresh cookie on reload, refreshes access tokens
proactively and retries once on a `401` (sharing one refresh across concurrent failures), uses
`Authorization: Bearer` only for `/api/*` (not the auth endpoints), sends an `Idempotency-Key` on
order creation, and never sends prices. Every layout header shows the session menu (Change
password → `/account/password`, Sign out) for signed-in staff. Checkout and POS accept an optional
promo code that is validated on the server before and during order placement. Admin Customers,
Admin Discounts, Admin Settings and Admin Users (incl. per-row Reset password) screens are wired
to the API; Admin Orders is still a placeholder. See
`Documentation/FRONTEND_ARCHITECTURE.md` for the full folder/state/data-flow map,
`Documentation/UI_UX_BLUEPRINT.md` for the product UI/UX brief and `Documentation/PROJECT_ROADMAP.md`
for what is built versus planned.

The migrations `20261231092459_InitialCreate`, `20270101095707_AddOrderDiscount` (adds
`Orders.DiscountCode` and `Orders.DiscountAmount`) and `20270102051352_AddRefreshTokens` (adds
`RefreshToken`) live in `Server/CraveDistrict.Infrastructure/Persistence/Migrations`; the database
is already migrated on this machine (26 tables, no pending model changes).
