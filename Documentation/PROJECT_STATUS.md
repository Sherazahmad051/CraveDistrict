# Project Status
Last verified: 2027-01-01.

## Verified on this machine
- `dotnet build CraveDistrict.sln` (from `Server`): succeeds, 0 warnings, 0 errors.
- `dotnet test CraveDistrict.sln`: 51 tests passing — Domain 12, Application 23, Infrastructure 5,
  API integration 11.
- `dotnet list CraveDistrict.sln package --vulnerable --include-transitive`: no vulnerable packages
  reported by the configured NuGet sources (all 8 projects clean, including transitive packages).
- EF Core migration `20261231092459_InitialCreate` applied to `localhost\SQLEXPRESS` /
  `CraveDistrictDb`; `dotnet ef migrations has-pending-model-changes` reports
  `No changes have been made to the model since the last migration.` Schema has 25
  application/identity tables plus `__EFMigrationsHistory`; the latest feature work changed no
  entities or mappings.
- Live API checks (Development, `https://localhost:7100`, run from the CLI while port 7100 was
  free):
  - Swagger JSON `200` with 28 paths, including `/api/v1/settings`, `/api/v1/admin/settings`,
    `/api/v1/admin/customers`, `/api/v1/admin/customers/{id}`, `/api/v1/admin/discounts`,
    `/api/v1/admin/discounts/{id}`, `/api/v1/discounts/validate`, `/api/v1/billing/orders/{number}`.
  - `GET /api/v1/settings` without a saved row returned the configuration defaults
    `{"name":"Crave District","address":"","phone":"","taxRate":0,"deliveryFee":0,"receiptWidthMm":80}`.
  - `POST /api/v1/discounts/validate` for an unknown code returned
    `{"valid":false,...,"message":"Promo code not found."}`.
  - CORS preflight `OPTIONS /api/v1/settings` from `Origin: http://localhost:4200` returned `204`
    with `Access-Control-Allow-Origin: http://localhost:4200`,
    `Access-Control-Allow-Credentials: true` and the requested method/headers echoed; an actual
    `GET` with the same `Origin` returned the CORS header too.
  - With the seeded administrator's JWT: customers list/POST/GET/PUT -> `204`/`200`, duplicate
    phone -> `400 "A customer with this phone already exists."`, DELETE -> `204`; discounts
    list/POST/validate/PUT/validate -> `204`/`200` (`10%` of `1000` = `100`, after edit `15%` =
    `150`), bad percentage -> `400`, DELETE -> `204`; settings PUT -> `204` and GET returned the
    saved values; `GET /api/v1/billing/orders/CD-NOPE` -> `404`.
  - Test rows were deleted through the API/sqlcmd and the seeded database state restored:
    RestaurantSetting 0, Customer 0, Discount 0, Orders 0, Payment 0, InventoryItem 0,
    Products 1, Categories 11, AspNetUsers 1. `GET /api/v1/settings` returned defaults again.
  - The 64 endpoint checks recorded during the backend restructure, the refreshed seeded-admin
    login check, and the JWT role claim `Administrator`
    (`http://schemas.microsoft.com/ws/2008/06/identity/claims/role`) remain valid; the new routes
    preserve existing response shapes and only add `receiptWidthMm` to the receipt payload.
  - The CLI API instance used for these checks was stopped afterwards so port 7100 is free for
    Visual Studio; `ng serve` continues on `http://localhost:4200`.
- Frontend `Client/crave-district-web`: `npm run build` succeeds with zero warnings (initial total
  329.63 kB raw / 88.66 kB transfer; `admin-settings` and `admin-customers` compile as lazy
  chunks). Browser check on `http://localhost:4200/menu`: the page loaded, showed the seeded
  Zinger Burger, made direct requests to `https://localhost:7100/api/v1/categories` and
  `.../api/v1/products?pageSize=100`, and logged no console errors.

## Present
- **Environment binding**: `src/environments/environment.ts` and `environment.prod.ts` set
  `apiBaseUrl` and `hubBaseUrl` to `https://localhost:7100`. The API adds a configurable
  `Frontend` CORS policy (`Cors:AllowedOrigins`, default `http://localhost:4200`; any
  header/method, credentials allowed) before authentication. `proxy.conf.json` remains as an
  optional relative-build fallback.
- **Client structure**: `core/` (auth store/service, auth/role/permission guards, auth/error/loading
  interceptors, SignalR service, app config, notification/theme services), four area layouts
  (`public`, `pos`, `kitchen`, `admin` with external templates/styles), feature folders
  (`storefront`, `catalog`, `orders`, `pos`, `kitchen`, `billing`, `reports`, `admin`,
  `authentication`), shared loaders/validators/utilities and reserved `.gitkeep` folders, plus
  `environments/` and `src/assets/` directories. All previous frontend URLs are preserved;
  `/about` and `/pos/dashboard` are additive. Global loading bar and toast host are rendered by
  the app root.
- **Website**: menu, search/category chips, product options, cart (local storage), checkout with
  client validation and idempotent placement, tracking (token-protected), about, 404.
- **POS**: dashboard, billing terminal with extras/ticket, table/takeaway (F9 create), cash/card
  payment, order history with confirm/complete/pay and receipt/KOT links.
- **Kitchen**: New/Preparing/Ready columns, elapsed time and 15-minute highlight, status actions,
  live refresh through `SignalRService` + `/hubs/orders`.
- **Printing**: `/print/:kind/:number` outside layouts, split receipt/KOT slip components, 58/80mm
  width, print CSS. Receipt data comes from the saved settings (restaurant name/address/phone and
  `receiptWidthMm`).
- **Admin**: products (add/edit + category quick-add), categories, users (add/enable/disable),
  inventory (add/movement/history), customers (list, add, delete), settings (restaurant profile,
  tax rate as a fraction, delivery fee, receipt width; Administrator only), reports summary;
  Admin Orders remains a dedicated placeholder with its route/title.
- **Backend**: Domain/Application/Infrastructure/API layers with four test projects, existing
  endpoints and database schema; root scripts and docs use the `Client`/`Server` layout.
- **New backend slices (registered and wired)**:
  - Repositories (`Infrastructure/Persistence/Repositories`): existing `ICategoryRepository`,
    `IProductRepository`, `IOrderRepository`, `ICustomerRepository` (extended with list/search and
    remove) plus `IRestaurantSettingRepository` and `IDiscountRepository`, all registered in
    `AddInfrastructure` along with `IAdminService`, `IKitchenQuery`, `IReportQuery`,
    `IIdentityService`, `ICurrentUserService`, `IDateTimeService` and `IFileStorageService`.
  - Services (`Application/DependencyInjection.cs`): `ICategoryService`, `IProductService`,
    `IOrderService`, `IPosService`, `ISettingsService`, `ICustomerService`, `IDiscountService`,
    `IBillingService`. `OrderService` now prices tax/delivery from `ISettingsService`.
  - Controllers (`API/Controllers`): existing `Auth`, `Categories`, `Products`, `Orders`, `POS`,
    `Payments`, `Kitchen`, `Print`, `Reports`, `Inventory`, `Users` plus `SettingsController`
    (`GET /api/v1/settings`, `PUT /api/v1/admin/settings`), `CustomersController`
    (`/api/v1/admin/customers` CRUD/search), `DiscountsController`
    (`POST /api/v1/discounts/validate`, `/api/v1/admin/discounts` CRUD) and `BillingController`
    (`GET /api/v1/billing/orders/{number}`). All are discovered by `AddControllers`.
  - Settings fall back to configuration (`Restaurant:*`, `Orders:*`, width 80) until a
    `RestaurantSetting` row is saved. Discounts are managed and validated only; they are not yet
    applied to order totals and `TimesUsed` is not incremented.

## Schema-ready but not exposed in the UI
`ProductImage`, `ModifierGroup`, `ModifierOption`, `OrderItemModifier` and `KitchenTicket` have
domain classes, EF configurations and tables but no endpoints or UI yet. There is no admin UI for
discounts or billing yet, and Admin Orders remains a placeholder screen.

## Missing
Dedicated admin orders/discounts/roles screens, applying discounts to orders/bills and usage
counting, deals, refunds, modifier/image editing, customer accounts/loyalty/order history, split
payments/invoices, refresh tokens/logout UX, password reset, tracking timeline/live updates,
edit/delete for products/categories/users, shared UI primitive library, dark-theme palette, real
product imagery, Angular automated tests, and the full manual browser/e2e checklist (only the menu
route was live-checked).

## Next
Start the API from Visual Studio (F5, Development) and browse
`https://localhost:7100/swagger/index.html`; walk the manual checklist in `TESTING.md` and the
frontend checklist in `FRONTEND_ARCHITECTURE.md` section 9 in a browser. Before real use, verify
printing on the actual printer, add Angular tests, and address the production hardening items in
`TESTING.md`. See `PROJECT_ROADMAP.md` for the phase plan and `UI_UX_BLUEPRINT.md` for the
screen-level UX backlog.
