# Frontend Architecture (`Client/crave-district-web`)

Last updated: 2027-01-01. Angular 22 standalone application, styled with Tailwind CSS v4 and
connected to the API at `https://localhost:7100` using the base URLs in
`src/environments/environment*.ts` (the API allows `http://localhost:4200` through its `Frontend`
CORS policy). The UI/UX brief lives in `UI_UX_BLUEPRINT.md`; backend contracts live in
`API_CONTRACT.md`.

## 1. Stack and commands

| Item | Choice |
|---|---|
| Framework | Angular 22 (`@angular/core`, standalone components, signal inputs/queries, new control flow) |
| Language | TypeScript 6 (strict Angular compiler defaults) |
| Styling | Tailwind CSS 4 through `.postcssrc.json` + `src/styles.css` `@theme` tokens |
| HTTP | `HttpClient` with functional interceptors; `httpResource` for GET resources; RxJS only around HTTP calls |
| Real-time | `@microsoft/signalr` 10, one shared hub connection to `/hubs/orders` |
| Change detection | `OnPush` everywhere, signals/computed for local state |
| Tests | Angular `@angular/build:unit-test` + Vitest 5.1.2 + happy-dom 21.0.4 (v8 coverage); 8 co-located `*.spec.ts` files, 62 tests |

```powershell
cd Client\crave-district-web
npm install
npm start             # http://localhost:4200, calls https://localhost:7100 directly
npm run build         # production build to dist/crave-district-web
npm run test          # ng test (watch mode)
npm run test:ci       # single run (used by verify.ps1 and CI)
npm run test:coverage # single run + coverage report in coverage/ (gitignored)
```

The test target is configured in `angular.json` (`test` → `@angular/build:unit-test`,
`runner: "vitest"`, `polyfills: []`, `tsConfig: "tsconfig.spec.json"`). Specs are co-located as
`*.spec.ts` next to the code they cover and excluded from `tsconfig.app.json`, so the production
build and lazy chunks are unaffected. The `tsconfig.spec.json` includes
`src/**/*.spec.ts` and the app types; TestBed tests are zoneless and flush effects with
`TestBed.tick()`. From the repository root, `.\verify.ps1` runs `npm run test:ci` and
`npm run build` together with the backend checks (see `TESTING.md`).

`environment.ts` and `environment.prod.ts` bind `apiBaseUrl` and `hubBaseUrl` to
`https://localhost:7100`. The API's `Frontend` CORS policy (`Cors:AllowedOrigins`, default
`http://localhost:4200`) allows direct XHR and SignalR calls with credentials. The API also exposes
Swagger UI at `https://localhost:7100/swagger/index.html` in Development. `proxy.conf.json` still
forwards `/api` and `/hubs` to the same target if you set both base URLs to `''` for a relative
build. `angular.json` swaps in the production environment file via `fileReplacements`.

## 2. Source layout

```
Client/crave-district-web/
├── public/favicon.svg
├── src/
│   ├── index.html, main.ts, styles.css
│   ├── environments/
│   │   ├── environment.ts              development flags/base URLs
│   │   └── environment.prod.ts         production replacement
│   ├── assets/                         images/ products/ icons/ fonts/ branding/ (reserved)
│   └── app/
│       ├── app.ts / app.html / app.css  root: router-outlet, global loading bar, toast host
│       ├── app.config.ts                providers: HTTP + interceptors, initializers, router
│       ├── app.routes.ts                full route table and area helpers
│       ├── core/
│       │   ├── auth/
│       │   │   ├── auth.store.ts        in-memory session + JWT payload decoding (roles/sub/exp)
│       │   │   └── auth.service.ts      login/logout API wrapper
│       │   ├── guards/
│       │   │   ├── auth.guard.ts        staffGuard, kitchenGuard, adminGuard, authGuard
│       │   │   ├── role.guard.ts        ROLE_GROUPS + roleGuard(...)
│       │   │   └── permission.guard.ts  Permission union, role→permission map, permissionGuard
│       │   ├── interceptors/
│       │   │   ├── auth.interceptor.ts    Bearer token on /api/* requests only
│       │   │   ├── error.interceptor.ts   401/403/offline/5xx toasts; 401 clears session
│       │   │   └── loading.interceptor.ts LoadingService + pending-request counter
│       │   ├── realtime/signalr.service.ts shared order-hub connection
│       │   ├── configuration/app-config.ts API/hub URLs, storage keys, limits, locale
│       │   └── services/
│       │       ├── notification.service.ts toast queue signals
│       │       └── theme.service.ts        light/dark/system preference on <html data-theme>
│       ├── layouts/
│       │   ├── public-layout/   header + nav + main + footer   (.ts/.html/.css)
│       │   ├── pos-layout/      header with POS badge + nav
│       │   ├── kitchen-layout/  header with Kitchen badge + nav
│       │   └── admin-layout/    responsive sidebar (top bar below md)
│       ├── features/
│       │   ├── storefront/    home, menu, product-details, cart (store + page), checkout,
│       │   │                  order-tracking, about, not-found
│       │   ├── catalog/       catalog-api.ts, catalog.models.ts, products/product-grid.ts,
│       │   │                  categories/category-nav.ts, variants/ and modifiers/ (reserved)
│       │   ├── orders/        order.models.ts, order-api.ts, order.store.ts
│       │   ├── pos/           pos.store.ts, pos.models.ts, dashboard, terminal (pos-billing +
│       │   │                  pos-terminal), cart, checkout, payment, order-history
│       │   ├── kitchen/       kitchen.models.ts, order-board, order-details, preparation-status
│       │   ├── billing/       billing.models.ts, receipts/receipt-slip, kot/kot-slip,
│       │   │                  printing/print-slip
│       │   ├── reports/       reports.ts (summary + bar lists)
│       │   ├── discounts/     discount-api.ts (validate promo code), discount.models.ts
│       │   ├── admin/         admin-page.ts (base), dashboard, products, categories, orders
│       │   │                  (placeholder), customers, discounts, inventory, users, reports,
│       │   │                  settings; roles/ reserved
│       │   ├── authentication/login/login.ts, register/register.ts (guidance, not routed)
│       │   └── customers/, inventory/, payments/ (reserved feature folders)
│       └── shared/
│           ├── ui/loaders/loading-state.ts   small loading text component
│           ├── ui/buttons|inputs|modals|tables|pagination|dropdowns|badges/  reserved
│           ├── pipes/ directives/            reserved
│           ├── validators/phone.validator.ts 03XXXXXXXXX validator
│           └── utilities/                    brand, navigation types, placeholder page
└── angular.json, package.json, tsconfig*.json, proxy.conf.json, .postcssrc.json
```

Reserved folders contain only `.gitkeep` and are listed in the roadmap. Everything else is live
code. File naming: kebab-case for files, PascalCase classes, `*.store.ts` for signal state
containers, `*.api.ts` for HTTP wrappers, `*.models.ts` for shared view types.

## 3. Bootstrapping

`src/main.ts` → `bootstrapApplication(App, appConfig)`.

`app.config.ts` registers, in order:
1. `provideBrowserGlobalErrorListeners()`.
2. `provideHttpClient(withInterceptors([authInterceptor, errorInterceptor, loadingInterceptor]))`.
   Requests pass auth → error → loading; responses and errors return in reverse.
3. `provideAppInitializer(() => inject(CatalogApi).load())` — categories and the first 100
   products are fetched before the first route renders. Failure is caught: fallback categories
   remain, products stay empty, and the console explains the API is unreachable.
4. `provideAppInitializer(() => inject(ThemeService))` — applies the persisted theme hint.
5. `provideRouter(routes, withComponentInputBinding(), withRouterConfig({ paramsInheritanceStrategy: 'emptyOnly' }))`.
   Component input binding is why `Login` receives `next`, `Track` receives `orderNumber`/`token`,
   `Menu` receives `category`, and every layout receives `links`.

`App` renders a slim mustard loading bar while `LoadingService.active()` is true, the
`<router-outlet>`, and the fixed toast host from `NotificationService`. Error toasts use
`role="alert"`; others `role="status"`; toasts auto-dismiss and can be dismissed manually.

## 4. Routing and layouts

`app.routes.ts` builds four lazy layout areas and a print route outside all layouts:

| Area | Layout component | Path prefix | Notes |
|---|---|---|---|
| Public | `PublicLayout` | `''` (home), `menu`, `menu/:category`, `product/:slug`, `cart`, `checkout`, `track/:orderNumber`, `about`, `**` | Wildcard lives inside the public layout so 404 still has header/footer |
| POS | `PosLayout` | `pos` | `/pos` redirects to `/pos/billing`; `/pos/login` is unguarded |
| Kitchen | `KitchenLayout` | `kitchen` | `/kitchen` redirects to `/kitchen/orders`; login sets `next` |
| Admin | `AdminLayout` | `admin` | `/admin` redirects to `/admin/products`; login sets `next`; admin uses sidebar layout |
| Print | none | `print/:kind/:number` | `staffGuard` only; no chrome so browser print output is clean |

Each route has a `title` suffixed with `| Crave District`. Area routes carry
`data: { area, links }`; layouts read `links` through a signal `input<NavLink[]>([])`.

### Guards and access

`AuthStore` decodes the JWT payload and accepts role claims as short (`role`/`roles`) or long
Identity URI (`http://schemas.microsoft.com/ws/2008/06/identity/claims/role`, which is the format
the current API emits). `isAuthenticated()` also checks `exp` when present. Tokens live only in
memory.

| Route group | Guards | Behaviour |
|---|---|---|
| POS dashboard/billing/orders | `staffGuard`, `roleGuard(ROLE_GROUPS.pos, '/pos/login')` | Requires token and one of Administrator, Manager, Cashier |
| Kitchen orders | `kitchenGuard`, `roleGuard(ROLE_GROUPS.kitchen, '/kitchen/login')` | Requires token and one of Administrator, Manager, Kitchen |
| Admin screens | `adminGuard`, `roleGuard(ROLE_GROUPS.admin, '/admin/login')`, `permissionGuard(permission, '/admin/products')` | Requires token, Administrator/Manager, and screen permission: `catalog.manage` (products/categories), `users.manage` (users, Administrator only), `inventory.manage`, `reports.view` (dashboard/reports), `admin.access` (orders, customers, discounts), `settings.manage` (settings, Administrator only) |
| Print | `staffGuard` | Any signed-in staff; API enforces receipt vs KOT roles |
| Public | none | Catalogue read, cart, checkout, tracking |

`permission.guard.ts` owns the client capability map:

| Role | Permissions |
|---|---|
| Administrator | all (`pos.access`, `kitchen.access`, `admin.access`, `catalog.manage`, `inventory.manage`, `reports.view`, `users.manage`, `settings.manage`) |
| Manager | pos, kitchen, admin access, catalog, inventory, reports |
| Cashier | `pos.access` |
| Kitchen | `kitchen.access` |

Guards are conveniences, not security. The API repeats role checks on every staff endpoint.
`error.interceptor.ts` clears `AuthStore` on a non-login `401`, so the next guarded navigation
returns to the area login; it also toasts permission (`403`), offline (`0`) and `5xx` errors.

## 5. State and data flow

| Store / service | Scope | Holds | Persistence |
|---|---|---|---|
| `AuthStore` / `AuthService` | root | session token, roles, subject, expiry; login/logout | memory only |
| `CatalogApi` | root | `categories`, `products` loaded by initializer; `bySlug`, `byId` | memory (reload fetches again) |
| `CartStore` | root | cart lines, computed `items` (prices looked up from `CatalogApi`), `subtotal`, `count` | `localStorage` key `crave-cart`, validated on load, max 50 per line |
| `OrderStore` | **Checkout component** (`providers: [OrderStore]`) | placement `sending`/`message`, payload hash and idempotency key, retry logic | per checkout visit; resets on success; cart cleared on success |
| `PosStore` | root | ticket lines, server order result, table number, optional `discountCode`, `busy`, `message`, `lastPaid`, idempotency key, computed `locked` | memory; survives POS navigation, resets after payment or “Leave unpaid and start new” |
| `SignalRService` | root | single hub connection, connected signal, handler set | starts on first subscriber, stops after last |
| `NotificationService` | root | toast queue | memory, auto-dismiss timers |
| `LoadingService` | root | pending HTTP request count / active signal | memory |
| `ThemeService` | root | light/dark/system mode | `localStorage` key `crave-theme`; writes `<html data-theme>` and `color-scheme` |

Server reads use Angular's `httpResource` where the screen just needs GET state (`/orders`,
`/kitchen/orders`, tracking, print slips, reports, admin lists). Writes go through `OrderApi` or
`HttpClient` in admin screens. `httpResource` exposes `isLoading()`, `error()`, `hasValue()`,
`value()` and `reload()`, which keep loading/empty/error states explicit.

### Idempotency and pricing rules
- Public checkout payload: `{ name, phone, type, address, lines: [{ productId, variantId, addonIds, quantity }], discountCode }`.
  No prices are sent. Same JSON payload reuses the same `Idempotency-Key`; a changed payload
  produces a new UUID. Successful placement clears the cart, the attempt, and routes to tracking.
  The optional promo code is previewed with `DiscountApi.validate(code, subtotal)` (server
  estimate, tax/delivery excluded from the preview); the applied code is held in checkout state
  via a `linkedSignal` keyed on `cart.subtotal()`, so any cart change drops it and the user must
  apply again. The canonical (uppercased) code returned by the API is sent as `discountCode`;
  the server re-validates and recalculates everything on placement.
- POS payload: `{ type: 'DineIn' | 'Takeaway', tableNumber, lines, discountCode }` to
  `/api/v1/pos/orders`. The key rotates on add/remove line, a changed promo code and reset, not on
  a failed create, so retrying the unchanged ticket returns the same order. Payment goes through
  `OrderApi.takePayment`; retrying an already paid order returns the original change.

### API endpoints used by the client

| Client consumer | Endpoints |
|---|---|
| `CatalogApi` | `GET /api/v1/categories`, `GET /api/v1/products?pageSize=100` |
| `AuthService` | `POST /api/v1/auth/login` |
| `OrderStore` / `OrderApi` | `POST /api/v1/orders` (Idempotency-Key), `POST /api/v1/pos/orders` (Idempotency-Key), `POST /api/v1/orders/{number}/status/{next}`, `POST /api/v1/pos/orders/{number}/payment` |
| Checkout / POS promo | `DiscountApi.validate` → `POST /api/v1/discounts/validate` |
| Tracking | `GET /api/v1/tracking/{number}?token=...` |
| POS order history | `GET /api/v1/orders`, plus status/payment calls above |
| Kitchen | `GET /api/v1/kitchen/orders`, status calls above, SignalR `/hubs/orders` (`OrdersChanged`) |
| Print | `GET /api/v1/print/receipt/{number}`, `GET /api/v1/print/kot/{number}` |
| Reports | `GET /api/v1/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` |
| Admin | `GET/POST/PUT /api/v1/admin/products`, `POST /api/v1/admin/categories`, `GET/POST /api/v1/admin/users`, `POST /api/v1/admin/users/{id}/active/{active}`, `GET/POST /api/v1/admin/inventory`, `POST /api/v1/admin/inventory/{id}/stock`, `GET /api/v1/categories`, `GET/POST/PUT/DELETE /api/v1/admin/customers`, `GET/POST/PUT/DELETE /api/v1/admin/discounts`, `GET /api/v1/settings`, `PUT /api/v1/admin/settings` |

All URLs go through `apiUrl()`/`hubUrl()` in `core/configuration/app-config.ts`; base URLs come
from `environments/environment*.ts`. Do not hard-code hosts in feature code.

### SignalR lifecycle
`SignalRService.subscribe(handler)` adds a reload callback; the first subscriber builds a
`HubConnection` to `/hubs/orders` with `accessTokenFactory` reading `AuthStore.token()`,
automatic reconnect, `OrdersChanged → notify handlers`, reconnect → notify, close/reconnecting →
`connected = false`. If the component unsubscribes while `start()` is still pending, the service
stops the new connection and ignores its result. In the kitchen, the subscription callback calls
`orders.reload()`; the 30-second timer in `OrderBoard` only updates card ages.

## 6. Feature notes

### Storefront
- `cart/cart.store.ts` holds the durable basket; `CartPage` only renders it. Options are validated
  against the current product/variant/add-on lists so stale `localStorage` entries disappear.
- `checkout/checkout.ts` validates with Reactive Forms (`required`, `maxLength(80)`, `phoneValidator`,
  delivery address required). `OrderStore` does the API call and holds all send/message state.
  The promo box (`#promo`) validates through `DiscountApi`; **Apply**/Enter runs validation
  without submitting the form, the applied state shows `CODE saves Rs. X. After discount: Rs. Y
  (tax and delivery are added by the server).`, and **Remove** clears it. Editing or removing
  cart lines changes `cart.subtotal()`, which resets the applied promo; the checkout shows the
  API's message (for example `Promo code not found.`) when invalid.
- `order-tracking` reads `orderNumber` and `token` query/route inputs with `httpResource`, exposing
  loading/error/value and a Refresh button; when `discountAmount` is present it shows
  `Discount (CODE): - Rs. X` above the total.
- `about` and `not-found` were added as part of this structure; every previous URL remains.

### POS
`PosBilling` is the routed page at `/pos/billing` and composes presentational children:
`PosTerminal` (search, extras, add variant), `PosCart` (ticket lines, remove-one),
`PosCheckout` (table input, optional promo code input + Create order) or `PosPayment` (total,
`Subtotal … | CODE saves …` line when discounted, cash/card, leave unpaid).
The page owns the F9 document key listener and the paid-print links. `PosOrders` at
`/pos/orders` lists open orders from `GET /api/v1/orders` (rows append a `CODE -Rs. X` tag when
discounted) and calls `OrderApi.updateStatus` / `takePayment`. `PosDashboard` at
`/pos/dashboard` is a shortcut/status page.

### Kitchen
`OrderBoard` is the routed screen. `KitchenOrderDetails` renders one card and emits `advance`;
`preparation-status.ts` exports status labels, next-status rules (`Confirmed → Preparing → Ready`)
and the `PreparationStatus` badge. Only non-Ready cards show the action button.

### Billing / printing
`PrintSlip` owns the route inputs, toolbar (Back, 58mm/80mm, Print), `httpResource` fetch and print
CSS (`@media print { .controls { display: none } }`, `@page { margin: 0 }`). `ReceiptSlip` and
`KotSlip` are presentational children with their own monospace slip styles and width input in mm.
`kind === 'receipt'` renders the receipt; every other kind follows the original app behaviour of
fetching receipt data unless the kind is `kot` and rendering the KOT layout. `ReceiptSlip` prints
a `Discount (CODE)  -amount` row between the subtotal and tax whenever the receipt payload has a
non-zero `discountAmount` (the KOT does not show prices or discounts).

### Admin
`AdminPage` is an undecorated abstract base providing `http`, `message` signal and `send(request,
done)` which sets “Saved.” and runs the reload callback on success, or surfaces `error.error.detail`
/ the permission message on failure. `ADMIN_FORM_STYLES` keeps the compact form look. Actual screens:
- `AdminProducts` (products list/form + `CategoryCreateForm` quick-add),
- `AdminCategories` (category list + create form),
- `AdminUsers` (add user, enable/disable),
- `AdminInventory` (add item, stock movement, history),
- `AdminCustomers` (customer list, add form, delete via `/api/v1/admin/customers`),
- `AdminDiscounts` at `/admin/discounts` (`admin.access`; nav link after Customers): lists promo
  codes from `GET /api/v1/admin/discounts`; form for code, type (`Percentage`/`FixedAmount`),
  value, minimum order, usage limit and optional valid-from/valid-to (`datetime-local` converted
  to UTC ISO strings on save and back to local values when editing); Edit pre-fills the form with
  an `editing` signal, Delete asks for `confirm()` first; shows usage `timesUsed / limit` and the
  validation hints (percentage 1-100, one code per order, dates stored in UTC),
- `AdminSettings` (restaurant name, address, phone, tax rate as a fraction, delivery fee and
  receipt width via `GET /api/v1/settings` + `PUT /api/v1/admin/settings`; Administrator only),
- `AdminDashboard` / `AdminReports` (thin wrappers around the shared `Reports` component),
- `AdminOrders` (dedicated placeholder component around `PlaceholderPage`; order actions already
  exist in POS Orders).

### Authentication
All three area login routes lazy-load the same `Login` component. Route `data.next` binds to its
`next` input and decides the post-login destination; without it, POS goes to `/pos/billing`.
`Register` exists only as an explanatory component and is not routed because public
self-registration is not enabled; administrators create staff accounts in Admin → Users.

## 7. Styling and assets
- `src/styles.css` imports Tailwind, declares `@theme` tokens:
  charcoal `#16110F`, ember `#D7352A`, mustard `#F5B82E`, cream `#FFF6E9`, display font
  `Barlow Condensed`, body font `Inter`; sets body background/text, heading style, global
  `:focus-visible` mustard outline, reduced-motion rules, and a minimal `data-theme="dark"`
  color-scheme hook.
- `src/index.html` loads Google Fonts (Barlow Condensed 600/700, Inter 400/600) and `favicon.svg`.
- `angular.json` copies both `public/**/*` and `src/assets/**/*` (to `/assets`). Place product
  imagery in `src/assets/products/`, general images in `src/assets/images/`, icons in
  `src/assets/icons/`, fonts in `src/assets/fonts/`, and brand files in `src/assets/branding/`.
- Layouts use external `.html`/`.css` files as required by the structure; feature components use
  inline templates and small component `styles` blocks. Shared visual language remains Tailwind
  utility classes with the brand tokens, so no separate CSS framework is introduced.

## 8. Conventions and guardrails
- Keep existing URLs, page titles/area prefixes and API response handling. Add new screens under
  the area that owns them and lazy-load them via `loadComponent`.
- Keep route-level features out of `core/`; put reusable domain UI in `shared/ui` only after a
  second screen needs the same primitive.
- All authenticated API traffic must target `/api/...` (or the configured base) so the auth
  interceptor attaches the token. SignalR is the only place the token is passed as a query
  parameter, and only via `SignalRService`.
- Do not persist tokens in `localStorage`/`sessionStorage`. Refresh tokens will be HttpOnly
  cookies when the API adds them; then `AuthStore.clear()`/`AuthService.logout()` become the
  session boundary.
- Never store prices in cart/POS state; recalculate from catalogue data on the client for display
  and let the API calculate authoritative totals.
- Add a co-located `*.spec.ts` for new stores, guards, pure helpers and components with logic;
  keep specs fast and dependency-free (no live API, no browser), faking HTTP with
  `HttpTestingController`/`provideHttpClientTesting` and using `TestBed.tick()` for effects.
- Do not add a route guard without a corresponding API check; client guards are for UX only.
- Planned folders (`*.gitkeep`) should get a real component/service when their feature phase
  starts, not generic filler. Update `UI_UX_BLUEPRINT.md`, `PROJECT_ROADMAP.md` and this file when
  the structure changes.

## 9. Verification checklist for frontend changes
```powershell
# from the repository root — runs backend build/tests/audit/EF check + frontend tests/build
powershell -ExecutionPolicy Bypass -File .\verify.ps1 -SkipBackend   # frontend only

# or just the client
cd Client\crave-district-web
npm run test:ci
npm run build
```
Automated coverage today: 62 tests in 8 spec files — `AuthStore`, guards/permissions, `CartStore`,
`PosStore`, `OrderStore`, `ReceiptSlip`, phone validator and kitchen status helpers (see
`TESTING.md` for the per-file table and coverage baseline). New client logic should ship with a
co-located `*.spec.ts`.

Manual/live checks (API running with seeded database):
1. `/`, `/menu`, `/menu/burgers`, `/product/<slug>`, `/cart`, `/checkout`, `/track/<number>?token=...`,
   `/about` and an unknown URL each render inside the public layout.
2. `/pos/login`, `/kitchen/login`, `/admin/login` sign in and land on Billing, Kitchen Orders and
   Admin Products respectively.
3. Role redirects: Cashier → `/admin/products` goes to `/admin/login`; Manager → `/admin/users`
   redirects to `/admin/products`; Kitchen hits `/kitchen/orders` and receives live updates.
4. Place a guest order with a deliberate API stop/retry to confirm the same Idempotency-Key is
   reused; refresh `/track/...` directly.
5. POS: add item, F9/create, cash and card payment, reprint links; leave-unpaid path from Orders
   exact-cash/card actions.
6. Print routes hide controls in print preview and switch 58/80mm widths.
7. Admin forms show “Saved.”/API detail as appropriate; reports date range works.
8. Admin Customers adds/lists/deletes a customer; Admin Settings saves profile, tax rate, delivery
   fee and receipt width and reloads the saved values (Administrator only).
9. Checkout promo: enter a valid code and press Enter/Apply → server estimate appears (no form
   submit); Place order → tracking shows the discount line and reduced total; an unknown code
   shows the API message; changing the cart drops the applied code. Admin → Discounts (signed in
   as Administrator/Manager) lists/adds/edits/deletes a code and its dates round-trip in local
   time; POS Billing shows the promo input and the payment panel/history show the discount.

## 10. Known client gaps
Admin Orders remains a placeholder; unit coverage is still a baseline (statements 35.67%) and
there is no browser E2E/axe/visual suite yet; promo codes apply at checkout/POS only (no
cart-level discount code, deals or stacked discounts yet); no shared UI primitive library beyond
`LoadingState` and inline patterns; theme service is not exposed in the UI and dark tokens are
not designed; images/fonts folders are empty; no offline/PWA support; no i18n; no route
transition animations; no refresh-token/session-restore/logout flow (a page refresh signs staff
out because `AuthStore` is in-memory — Phase 2 adds refresh tokens, an interceptor retry and
sign-out controls); no accessible fallback for native `confirm()` yet. Admin Discounts, the POS
promo/payment/receipt flow and role redirects were browser-verified while signed in during Phase 1
QA (see `TESTING.md`). See `UI_UX_BLUEPRINT.md` section 13 and `PROJECT_ROADMAP.md`.
