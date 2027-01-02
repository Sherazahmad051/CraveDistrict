# Changelog
## 2027-01-02 — UI/UX rebuild (areas A–G)
- **Phase G — final sweep**: keyboard "Skip to content" link (`.cd-skip-link`, revealed on focus)
  as the first focusable element in all four layouts, each `<main id="main-content" tabindex="-1">`.
  Staff `Login` rebuilt on `app-field`/`appInput`/`appButton` (labelled email/password with
  autocomplete, `aria-invalid`, alert rendered only on error, "Signing in..." disabled +
  `aria-busy` with double-submit guard, `loginErrorText()` mapping 401/429/0/API detail/fallback);
  `ChangePassword` rebuilt on the same kit with all existing strings and behaviour kept;
  `Register` and `NotFound` tokenised with `appButton` links. `PrintSlip` toolbar and states
  themed (Back, 58mm/80mm `aria-pressed` group, Print disabled until loaded, "Loading slip..."
  status, retryable `app-error-state` "Cannot load this slip", stale-refresh banner) while the
  paper stays black on white and print CSS hides the toolbar/notices. Removed empty placeholder
  folders (`shared/pipes`, `.gitkeep`-only feature folders). New `login.spec.ts` (4) and
  `print-slip.spec.ts` (4); client tests 231 in 40 files. Docs (`UI_UX_BLUEPRINT.md`,
  `TESTING.md`, `PROJECT_STATUS.md`) reconciled; `verify.ps1` green in 176 s (171 backend tests,
  231 client tests, zero-warning build).
- **Phase F — Admin**: removed the raw-palette `ADMIN_FORM_STYLES`; `AdminPage` now provides
  `message`/`failed`/`busy`/`formVersion` signals with a double-submit-guarded `send()` that
  resets forms on success and reports server detail (or "Session expired. Sign in again." on
  401) on failure, plus `warn()` for local validation; new `<app-admin-status>` (`role="status"`
  for success, `role="alert"` for failure). `Reports` rewritten on semantic tokens with
  `heading`/`subtitle` inputs and shared by Dashboard and Reports (labelled date range, blank-date
  alert, summary cards, four bar lists with empty texts, retryable server-detail errors).
  `AdminOrders` replaces the placeholder with the real `GET /api/v1/orders?page=N` register
  (search, status chips, Previous/Next paging, next-valid-status actions, confirm-guarded cancel,
  kitchen/receipt links, busy guard); `PlaceholderPage` deleted; `OrderRow` gains optional
  `items`. Categories, Products, Customers (now with edit, search and confirm-guarded delete),
  Inventory, Promo codes (confirm dialog replaces `window.confirm`), Settings and Users (role
  change, confirm-guarded disable/reset, self-row protection) rebuilt on the shared UI kit with
  loading skeletons, empty states, error + retry and stale banners. Client tests: 223 in 38
  files (new `admin-orders`, `admin-users`, `admin-customers`, `admin-discounts`,
  `admin-products`, `admin-inventory`, `admin-settings`, `admin-categories`, `reports` specs).
## 2027-01-02 — UI/UX rebuild (areas A–E)
- **Phase A — design system**: `styles.css` now defines semantic runtime tokens (`canvas`,
  `surface`, `surface-2`, `panel`, `on-panel`, `ink`, `ink-muted`, `line`, `line-strong`, `focus`,
  `link`, success/danger/warning/info ink + soft backgrounds) with a full `html[data-theme="dark"]`
  palette; all pairs contrast-checked (focus ring light `#B45309`, dark `#F5B82E`). Fonts
  self-hosted in `src/assets/fonts` (Barlow Condensed 600/700, Inter variable; Google Fonts link
  removed, preload added). No-flash theme bootstrap in `index.html`. New shared UI kit in
  `src/app/shared/ui`: `appButton`, `appInput`, `app-field`, `app-badge`, `app-page-header`,
  `app-loading-state`, `app-empty-state`, `app-error-state`, `app-quantity-stepper`,
  `app-pagination`, `app-theme-toggle`, `app-brand-mark`, `ConfirmService` + `app-confirm-dialog`
  (focus trap, Escape/backdrop cancel, focus restore). `ThemeService` exposes `resolved`, follows
  OS changes in `system` mode; toggle shown in all four layout headers.
- **Phase B — brand & Home**: new flame `app-brand-mark` + favicon; `Home` rewritten as a
  reduced-motion-safe scroll story (hero, CSS ticker, steps, live categories, live featured dishes,
  three ways to enjoy, CTA) with loading/error/empty states; `RevealDirective` (`[appReveal]`) uses
  IntersectionObserver and reveals immediately for reduced motion. `About` rewritten to remove
  unsupported claims. `CatalogApi` converted to signals with `status`/`error`/`retry`/`hasMore`/
  `loadMore` (hardcoded category fallback and swallowed error removed; `byId`/`bySlug` kept).
  `Menu` has skeletons, error+retry and "Load more"; `CategoryNav` uses `aria-current`; product
  grid uses original gradient monogram tiles. Public layout: cart count badge, footer nav and a
  sticky mobile cart bar.
- **Phase C — ordering flow (backend, additive)**: new public `POST /api/v1/orders/quote`
  (`QuoteOrder` -> `OrderQuote`, rate limit `quote` 30/min/IP, excluded from the `OrdersChanged`
  broadcast) sharing the exact pricing code with `POST /orders`. `GET /api/v1/tracking/{number}`
  now also returns `type`, `createdAt`, `tax`, `deliveryFee`, `items` and `statusHistory`, with
  UTC-marked timestamps. Tests: Application 32 (+2 quote tests), API integration 117 (+2 tests for
  quote and tracking detail).
- **Phase C — ordering flow (client)**: `OrderApi.quote()`; mobile-first product page with size and
  extras cards, quantity stepper, live price, loading/error/not-found states; cart page with
  touch steppers, per-line totals, clear-cart confirmation, loading/error/empty states; checkout
  with visible labels and inline validation errors (name, phone, delivery address), server-quote
  totals breakdown (subtotal, discount, tax, delivery fee, total) that re-quotes on type/promo
  changes, honest error fallback, busy button state; tracking page with status badge, 5-step
  timeline (timestamps from history), cancellation banner, items, totals, 15 s auto-refresh while
  active, missing-link and 404 states. Client tests: 144 in 23 files (new `checkout.spec.ts`,
  `product-details.spec.ts`, `order-tracking.spec.ts`, `order-status.spec.ts`).
- **Phase D — POS**: `PosStore` gains `setQuantity`/`changeQuantity` (clamped 1–50), `setTable`,
  a `failed` flag and lock guards on ticket edits; every real ticket change rotates the
  Idempotency-Key. `PosTerminal` rewritten with touch cards, extras chips, per-size buttons with
  accessible labels, F2 search focus, loading/error/empty/no-match states. `PosCart` adds
  quantity steppers, per-line totals and confirm-guarded Clear ticket. `PosCheckout` adds
  labelled fields and a live server quote preview (`POST /orders/quote`, 250 ms debounce).
  `PosPayment` adds live change/short preview, Exact fill, busy guards and honest card-payment
  wording (records a payment taken on the card machine; never charges a card). `PosBilling` has
  a sticky ticket panel with status/alert messages; `PosOrders` has search, status filter chips,
  loading/error/empty/no-match states and one-action-at-a-time guards; `PosDashboard` uses
  semantic tokens and lists only real shortcuts. Client tests: 171 in 28 files (+5 store tests,
  new `pos-cart`, `pos-terminal`, `pos-checkout`, `pos-payment`, `pos-orders` specs).
- **Phase E — Kitchen display**: `OrderBoard` rewritten with a header (Live / Not live badge,
  Refresh), reconnect notice when SignalR is disconnected, New / Preparing / Ready columns with
  ticket counts and per-column empty text, loading skeletons, retryable error and stale-board
  banner, one-at-a-time status updates with server-detail alerts, and an opt-in, persisted
  new-order chime generated with Web Audio (off by default; never plays for tickets already on
  the board at first load). `KitchenOrderDetails` rewritten with large ticket text, type/table,
  elapsed minutes, ember border + danger age pill from 15 minutes, and a single full-width
  Start preparing / Mark ready action with busy and locked states. New `order-board.spec.ts`
  (8 tests); client total 179 in 29 files.
## 2027-01-02 — Phase 2: session & access security
- **Schema**: new EF migration `20270102051352_AddRefreshTokens` adds the `RefreshToken` table
  (Id, UserId FK cascade to `AspNetUsers`, unique `TokenHash` 64-char lowercase hex, `FamilyId`,
  `CreatedAt`, `ExpiresAt`, `RevokedAt?`, `ReplacedByTokenHash?`, `SecurityStamp`, `DeviceInfo?`
  max 200, `RowVersion`) with indexes on `FamilyId`/`UserId`; applied to `CraveDistrictDb`; no
  pending model changes; 26 tables total. Only SHA-256 hashes of refresh tokens are stored.
- **Backend auth**: `AuthTokenSettings` (`Auth:AccessTokenMinutes` default 30,
  `Auth:RefreshTokenDays` default 7); `IdentityService` issues an access JWT (`sub`, `jti`,
  `stamp`, role) plus a 64-byte random refresh token (`RefreshTokenCodec`); refresh rotates the
  token in the same family and revokes the presented row; replaying a revoked/rotated token
  returns `401` and revokes the whole family (concurrent rotation handled by `RowVersion` + family
  revocation); logout revokes the family; change-password, admin reset-password, role change and
  disable/enable revoke all refresh tokens and change the security stamp. New endpoints:
  `POST /api/v1/auth/refresh` (anonymous, rotates the `crave_refresh` cookie, returns
  `{ accessToken }`), `POST /api/v1/auth/logout` (anonymous, idempotent `204`, clears the cookie),
  `POST /api/v1/auth/change-password` (`[Authorize]`, `204`, clears the caller's cookie), admin
  `POST /api/v1/admin/users/{id}/reset-password` and `POST /api/v1/admin/users/{id}/role` (blocks
  changing the caller's own role; no UI until Phase 6). `POST /api/v1/auth/login` keeps its
  `{ accessToken }` response shape and now also sets the cookie via `RefreshTokenCookie`
  (`crave_refresh`: `HttpOnly`, `Secure`, `SameSite=None`, `Path=/api/v1/auth`, `IsEssential`,
  refresh-lifetime expiry). JWT bearer validation uses `MapInboundClaims = false` and
  `OnTokenValidated` rejects missing/locked-out users or a stale `stamp` with `401`
  ProblemDetails `The session is no longer valid. Sign in again.` (tokens without `stamp` are
  skipped for hand-minted test JWTs). Disabling sets `LockoutEnd = DateTimeOffset.MaxValue` and
  changes the stamp; re-enabling does not revive old tokens. New rate-limit policy `auth`
  (30/min/IP) on refresh/logout/change-password (`login` stays 5/min/IP). `UseExceptionHandler`
  is registered before `GlobalExceptionMiddleware` so validation errors stay ProblemDetails
  `application/problem+json` instead of generic `500`.
- **Client**: `AuthStore.expiresAt`; `AuthService` gains `restore()` (app initializer; one
  `POST /auth/refresh` with `withCredentials` when the cookie exists), single-flight `refresh()`,
  proactive refresh timer (`REFRESH_LEAD_MS = 60 s`, half of short remaining lifetimes, minimum
  1 s, transient failures retry in 30 s, 401/403 ends the session), `logout()` (clears state,
  revokes the cookie, redirects to the area login), `changePassword()` and
  `handleSessionExpired()` (one toast `Your session has expired. Sign in again.` + area login).
  `auth.interceptor` skips auth endpoints, refreshes and retries once on `401` (shared refresh,
  transient-vs-401 distinction); `error.interceptor` is silent for auth endpoints. New
  `SessionMenu` (`Change password` + `Sign out`, hidden for guests) in all four layouts; new
  standalone `/account/password` `ChangePassword` screen (inline mismatch/empty errors, server
  detail, success toast `Password changed. Sign in again with your new password.` then
  `/pos/login` or `/kitchen/login`); Admin → Users per-row **Reset password** inline form
  (`Temporary password for <email>`, empty → `Enter a temporary password.`, success → `Saved.`,
  list reload). No tokens in `localStorage`/`sessionStorage`.
- **Tests**: backend **167** (Domain 14, Application 30, Infrastructure 8 = `ModelTests` 2,
  `RefreshTokenCodecTests` 3, `DateTimeServiceTests`/`ReportQueryTests`; API integration 115 =
  13 feature + 89 `AuthAccessTests` + 13 `SessionAuthTests`). Client **99 tests in 12 spec files**
  (`auth.store` 8, `auth.service` 20, `auth.interceptor` 9, `change-password` 6, `session-menu` 2,
  guards 12, `cart.store` 12, `pos.store` 11, `order.store` 6, `receipt-slip` 7, phone validator 3,
  kitchen status 3). Coverage after Phase 2: statements 48.52% (527/1086), branches 65.35%
  (249/381), functions 36.02% (125/347), lines 43.65% (351/804).
- **Verified**: `verify.ps1` green end-to-end in 111 s (0 warnings / 0 errors, NuGet audit clean,
  EF pending-model check clean, production build zero warnings; initial 337.20 kB raw / 90.76 kB
  transfer, lazy `change-password` 2.47 kB and `admin-users` 3.48 kB). Live API QA script
  (temporary, not committed) **78/78 checks passed**: login body still exactly `{ accessToken }`,
  cookie attributes, rotation + replay family revocation, logout idempotency, change-password,
  admin reset-password, role change, disable/enable, hashes-only storage. Browser QA in an
  isolated QA tab with `Auth__AccessTokenMinutes=0.2` (12 s tokens): reload restore via one
  `/auth/refresh`, proactive refresh, navigation after expiry, change-password mismatch/success
  and old-password inline failure, kitchen redirect, sign-out + reload signed out, admin reset
  form, revoked-session expiry toast — all passed, no high/medium defects. QA users
  (`qa.%@crave.test`), refresh tokens and temp files removed; CLI API stopped and port 7100 free;
  DB verified at baseline (the user's order `CD-270101-F6EC1407` untouched).
- **Docs**: `API_CONTRACT.md` (Sessions and tokens section, new public/admin rows), `DATABASE_DESIGN.md`
  (`RefreshToken` table/rules/indexes, migration list), `ARCHITECTURE.md` (layout, DI, pipeline
  order, token lifecycle, Security section, test/CI counts), `DECISIONS.md` (#5 and #17 updated,
  new #18), `FRONTEND_ARCHITECTURE.md` (auth flow, session lifecycle, routes, interceptors,
  change-password, session menu, verification checklist, gaps), `UI_UX_BLUEPRINT.md` (new route,
  layouts, 7.6 Authentication & session, users reset form, inventory/backlog), `TESTING.md` (test
  tables, coverage, CI confirming run, Phase 2 live API QA, Phase 2 browser QA, manual checklist,
  must-fix list), `PROJECT_STATUS.md`, `COMPLETION_PLAN.md` (Phase 2 Done + evidence + progress
  tracker), `PROJECT_ROADMAP.md`, `README.md`.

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
- Confirming run **`53252066983` on `e556c6f`: both `Backend (.NET 10)` and `Frontend (Angular 22)`
  jobs green** (verified through the GitHub API).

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
