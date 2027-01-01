# Changelog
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
