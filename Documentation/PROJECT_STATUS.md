# Project Status
Last verified: 2027-01-02 (UI/UX rebuild areas A–G complete — `verify.ps1` passed in 176 s:
171 backend tests, 231 client tests in 40 spec files, zero-warning build; Phase 2 session &
access security and Phase 3 hardening remain as described below).

## UI/UX rebuild progress (approved 2027-01-02, applied one area at a time)

### Area A — Design system, theming & shared UI foundation  [Done — 2027-01-02]
- **Tokens** (`src/styles.css`): fixed brand palette (`charcoal`, `ember`, `ember-strong`,
  `mustard`, `mustard-strong`, `cream`) plus semantic runtime tokens (`canvas`, `surface`,
  `surface-2`, `panel`, `on-panel`, `ink`, `ink-muted`, `line`, `line-strong`, `focus`, `link`,
  `success/danger/warning/info` ink + soft backgrounds, overlay, shadows, motion durations/easing).
  Every semantic pair was contrast-checked: ink/canvas 17.5, ink-muted/canvas 6.8,
  ink-muted/surface 7.3, white/ember 4.7, white/ember-strong 6.3, charcoal/mustard 10.5.
  Focus ring: light `#B45309` (4.7 on canvas, 5.0 on surface, 3.7 on charcoal — fixes the old
  mustard-on-cream 1.67:1 outline); dark `#F5B82E` (10+ on dark surfaces).
- **Dark theme completed**: real dark palette on `html[data-theme="dark"]`, no-flash bootstrap
  script in `index.html`, `ThemeService` now exposes `resolved` and follows OS changes in `system`
  mode, and a `ThemeToggle` button sits in all four layout headers. Layout headers use the semantic
  `panel`/`on-panel` tokens so the theme flips correctly.
- **Fonts self-hosted**: Barlow Condensed 600/700 + Inter variable (Latin subsets, 93 KB total) in
  `src/assets/fonts`, declared with `font-display: swap` and preloaded; the Google Fonts CDN link
  was removed from `index.html`.
- **Shared UI primitives** (`src/app/shared/ui/`): `appButton` directive (primary/brand/secondary/
  ghost/danger, 3 sizes, block, ≥44 px targets), `appInput` directive + `app-field` (visible label,
  hint, error `role="alert"`), `app-badge` (7 contrast-checked tones), `app-page-header`,
  skeleton `app-loading-state` (`role="status"` + `sr-only` label), `app-empty-state`,
  `app-error-state` with retry output, `app-quantity-stepper`, `app-pagination`,
  `app-theme-toggle`, and the app-wide `ConfirmService` + `app-confirm-dialog` (promise-based,
  Escape/backdrop cancel, initial focus, Tab trap, focus restore) replacing `window.confirm()`.
  Empty `.gitkeep` placeholder folders for badges/buttons/inputs/modals/pagination/tables/dropdowns
  were removed.
- **Tests**: client **112 tests in 16 spec files** pass (was 99/12): new `theme.service.spec.ts` (4),
  `quantity-stepper.spec.ts` (3), `confirm-dialog.spec.ts` (4), `field.spec.ts` (2).
- **Build**: `npx ng build` zero warnings — initial 353.14 kB raw / 94.48 kB transfer
  (main 324.60 kB, styles 28.54 kB; +9.7 kB JS / +10.1 kB CSS raw over the Phase 2 baseline from
  the new kit and tokens). Backend untouched in this area.

### Area B — Brand identity, Home scroll story & honest About  [Done — 2027-01-02]
- **Brand mark**: original flame emblem component `app-brand-mark` + rewritten `public/favicon.svg`
  (charcoal tile, ember flame, mustard core matching the CSS tokens). Brand copy centralised in
  `shared/utilities/brand.ts` (`heroLineOne`/`heroLineTwo`).
- **Home scroll story** (`features/storefront/home/home.ts`, fully rewritten, lazy chunk 11.7 kB):
  1. Pulsing hero on the dark `panel` token with brand mark art, two CTAs and three honest facts.
  2. Decorative mustard ticker (CSS marquee only under `prefers-reduced-motion: no-preference`).
  3. "Three steps" section with staggered scroll reveal.
  4. Category grid from the live **signals-based** catalogue.
  5. Live dishes: featured products when the kitchen flags any, otherwise the first six products
     (never hard-coded); explicit **loading skeletons**, **error state with retry** and **empty state**.
  6. "Three ways to enjoy" dark band and a mustard closing CTA.
  - `RevealDirective` (`[appReveal]` + optional `[appRevealDelay]`) uses IntersectionObserver,
    disconnects after revealing, and shows content immediately for reduced motion or when the
    observer is unavailable (no hidden content without JS).
- **About** rewritten: removed unsupported claims ("call ahead", "order from the table",
  "kitchen to your door"); now describes only real flows (counter dine-in with table number,
  takeaway/online pickup, pay-on-receipt delivery, order tracking).
- **Catalogue store** (`CatalogApi`) converted to signals: `categories()`, `products()`,
  `status()` (`idle|loading|ready|error`), `error()`, `hasMore()`, `loadingMore()`,
  `loadMoreError()`; removed the hardcoded 11-category fallback and swallowed load error. Supports
  `retry()` and deduplicated `loadMore()` pagination. `byId`/`bySlug`/`categoryName` kept so
  `CartStore` and its existing spec remain unchanged. Consumers updated: Home, Menu (loading skeleton,
  error + retry, load-more button), CategoryNav (aria-current chips, semantic tokens), POS terminal
  (signal access only; full POS pass is Area D).
- **Product grid** art direction: original gradient monogram tiles (photo-free, no invented imagery),
  category label from the live category list, "From Rs." price, semantic tokens.
- **Public layout**: theme toggle, cart count badge on the Cart nav link, footer nav, and a sticky
  mobile "View cart · N items · Rs. total" bar shown only when the cart has items and the visitor is
  not already on `/cart` or `/checkout`; main content gets bottom padding so nothing is covered.
- **Tests**: client **125 tests in 19 spec files** pass (was 112/16): new `catalog-api.spec.ts` (4),
  `reveal.directive.spec.ts` (3), `home.spec.ts` (6 incl. an About copy regression guard).
- **Build**: `npx ng build` zero warnings — initial 359.38 kB raw / 95.58 kB transfer (home 11.72 kB
  lazy, menu 6.13 kB, about 4.71 kB). Backend untouched in this area.

### Area C — Mobile ordering flow (product, cart, checkout, tracking)  [Done — 2027-01-02]
- **Backend (additive, shapes preserved)**
  - New `POST /api/v1/orders/quote`: body `{ type, lines, discountCode? }` → `{ subtotal,
    discountCode, discountAmount, tax, deliveryFee, total }`. `OrderService` now shares one
    `PriceLinesAsync` + `PriceAsync` path between `PlaceAsync` and `QuoteAsync`, so preview and
    order totals can never diverge (tax on discounted subtotal, delivery fee only for Delivery,
    total = subtotal − discount + tax + fee). Quoting saves nothing and does not redeem the code.
    Own rate-limit policy `quote` (30/min/IP); the SignalR `OrdersChanged` broadcast now excludes
    `/api/v1/orders/quote`.
  - `GET /api/v1/tracking/{number}?token=` now also returns `type`, `createdAt`, `tax`,
    `deliveryFee`, `items[{ name, variant, addons, quantity, unitPrice, lineTotal }]` and
    `statusHistory[{ status, at }]`; timestamps are marked UTC (`Z`) so browsers show local time.
    Still `404` for a wrong number or token; no customer PII added.
  - Tests: **171 backend tests pass** (Domain 14, Application 32, Infrastructure 8, API
    integration 117; +2 quote unit tests, +2 integration tests covering quote and tracking).
    `dotnet build -warnaserror`: 0 warnings, 0 errors.
- **Client**
  - **Product page** rewritten mobile-first: size and extras as large checked cards, quantity
    stepper, live unit price and "Add to cart · Rs. X" total, breadcrumb, loading skeleton, error +
    retry, and a dedicated "not on the menu" state. Keeps `CartStore.add` contract.
  - **Cart page**: per-line touch stepper, remove, line totals, subtotal with "taxes and delivery
    calculated at checkout" note, "Clear cart" behind the shared confirm dialog, empty state, and
    an error + retry state when the catalogue failed to load.
  - **Checkout**: visible labels via `app-field` + `appInput`, inline `role="alert"` errors after
    submit for name, phone and delivery address (`aria-invalid` + `aria-describedby`), radio-card
    Takeaway/Delivery, server-quote totals breakdown that refreshes when the basket, type or promo
    changes (skeletons while loading, honest fallback message if the quote fails — ordering is
    still allowed because the server recalculates), promo apply/remove with busy label, inline
    placement error banner, busy "Placing order..." button with `aria-busy` and double-submit
    guard. OrderStore idempotency untouched.
  - **Tracking** (`/track/:orderNumber?token=`): status badge + tone, 5-step timeline with
    timestamps from `statusHistory` (cancelled orders get a dedicated banner), items list, totals
    breakdown, manual Refresh plus 15 s auto-refresh while the order is active
    (`APP_CONFIG.trackingRefreshMs`), missing-link state, dedicated 404 state without retry, and
    retryable network error state.
  - `OrderApi.quote()`, expanded `TrackedOrder` model, shared `features/orders/order-status.ts`
    helpers. `app-field` error text now carries `id="<for>-error"` so inputs can reference it.
  - Tests: **144 client tests in 23 spec files pass** (was 125/19): new `checkout.spec.ts` (6),
    `product-details.spec.ts` (5), `order-tracking.spec.ts` (4), `order-status.spec.ts` (4)
    (file count +4, plus one extra class-merge assertion in `field.spec.ts`).
  - Build: zero warnings — initial 359.18 kB raw / 95.29 kB transfer; checkout 59.20 kB,
    tracking 10.71 kB, product 7.08 kB, cart 4.98 kB lazy chunks.

### Area D - POS terminal, ticket & order history  [Done - 2027-01-02]
- **PosStore** (`features/pos/pos.store.ts`, additive; existing method contract kept):
  - `setQuantity(index, quantity)` / `changeQuantity(index, delta)` clamped to 1–50 (the server's
    line limit) and `setTable(value)`; `setDiscount` clears the message too. Every real ticket
    change (add / remove / quantity / table / promo) clears the last message and rotates the
    Idempotency-Key, while no-op edits and retries keep the same key.
  - Ticket edits are ignored while an order is open or a request is in flight (`locked()`),
    matching what the screen disables.
  - New `failed` signal so the screen can announce error messages as alerts and success as
    status. Card payment message is now honest ("recorded as paid by card") instead of reporting
    "Change: Rs. 0"; the cash message is unchanged.
- **Terminal** (`pos-terminal.ts`): touch-first dish cards (2 columns on tablet, 3 on wide
  screens); extras are toggle chips with prices, one large button per size with an accessible
  "Add {dish}, {size}, Rs. {price}" label; search with F2 shortcut and visible hint; loading
  skeleton, catalogue error + retry, "No dishes on the menu yet", and "No dishes match" with a
  Clear search action; all controls disabled while the ticket is locked.
- **Ticket** (`pos-cart.ts`): per-line quantity stepper, Remove, extras, unit price and line
  total, item count, "Clear ticket" behind the shared confirm dialog, and the "Add products to
  start." empty state; disabled while locked.
- **Checkout** (`pos-checkout.ts`): labelled Table number (optional, blank = takeaway) and Promo
  code fields via `app-field` + `appInput`; live **server quote preview** (`POST /orders/quote`,
  250 ms debounce, re-quotes on line changes, Takeaway/DineIn switch and promo changes — not on
  every table keystroke) showing subtotal, discount, tax and total, with skeleton, "Updating
  total...", and an error alert plus "final total is calculated when the order is created"
  fallback; Enter in either field or F9 creates; busy "Creating order..." button with
  `aria-busy`, double-submit guarded by the store.
- **Payment** (`pos-payment.ts`): amount due, order number and discount breakdown; cash input
  with live "Change: Rs. X" / "Short by Rs. X" and an "Exact · Rs. X" button; Take cash disabled
  until the cash covers the total or while saving. The card section states plainly that staff
  take payment on the card machine first and this screen only records it ("Card payment
  received · Rs. X"); "Leave unpaid and start a new ticket" is disabled while saving; only the
  clicked method shows "Saving...".
- **Billing** (`pos-billing.ts`): sticky ticket panel on large screens with an "Awaiting
  payment" badge; messages styled and announced as status or alert via `store.failed()`; print
  receipt / kitchen ticket links for the last paid order.
- **Orders** (`pos-orders.ts`): `PageHeader` with Refresh ("Refreshing..."); search by order
  number and status filter chips (All, Pending, Confirmed, Preparing, Ready, Completed,
  Cancelled) with `aria-pressed`; loading skeleton, blocking error + retry, stale-list refresh
  banner, "No orders yet" and "No orders match" + Clear filters; rows show number, status and
  paid badges, type, time, discount and total with only the actions valid for that status. One
  server action at a time: every action button locks, only the clicked action group shows
  "Saving...", and server detail messages appear as alerts. Kitchen ticket always; Receipt only
  when paid.
- **Dashboard** (`pos-dashboard.ts`): semantic-token cards for Billing and Orders, current ticket
  summary (awaiting payment / open lines with table or takeaway / none) with continue links, and
  a Shortcuts card listing only the shortcuts that exist: F2 (dish search), F9 (create order).
- Tests: **171 client tests in 28 spec files pass** (was 144/23): `pos.store.spec.ts` +5
  (quantity clamp + key rotation, table setter, locked edits ignored, failure flag, card
  message); new `pos-cart.spec.ts` (3), `pos-terminal.spec.ts` (5), `pos-checkout.spec.ts` (4),
  `pos-payment.spec.ts` (4), `pos-orders.spec.ts` (6).
- Build: zero warnings — initial 359.36 kB raw / 95.40 kB transfer; pos-billing 20.94 kB and
  pos-orders 9.87 kB lazy chunks.

### Area E - Kitchen display  [Done - 2027-01-02]
- **Board** (`features/kitchen/order-board/order-board.ts`): header with page title, Live /
  Not live badge (plus screen-reader status line), opt-in Sound on/off toggle, and Refresh
  ("Refreshing..."). When SignalR is disconnected a warning banner says new orders will not
  appear automatically and to press Refresh. Three labelled columns — New (`Confirmed`),
  Preparing, Ready — in a 3-column grid on tablet+ and stacked on phone, each with a ticket
  count pill and its own empty text ("No new tickets." / "Nothing on the line." / "Nothing
  waiting."). Loading skeletons, blocking error state with retry, and a refresh-failed banner
  that keeps the last loaded tickets visible. Status updates are guarded one-at-a-time across
  the board; failures show the server detail (or "Session expired. Sign in again." on 401) as
  an alert and reload the board to show current truth.
- **Opt-in new-order sound**: off by default, stored under `crave-kitchen-sound`, generated
  with Web Audio (short two-tone chime, no audio files); it only chimes for tickets that were
  not on the board at the previous load and still need cooking, and the first load only primes
  the list so existing tickets never beep on sign-in. Turning it on plays a sample chime.
- **Ticket card** (`features/kitchen/order-details/order-details.ts`): large display order
  number, status badge, type + table, elapsed minutes (30 s clock tick,
  `APP_CONFIG.kitchenClockTickMs`), item rows with large quantity, dish name with variant and
  bold add-ons. Card border turns ember at ≥ 15 minutes and the age pill switches to the danger
  tone with a screen-reader "(waiting long)" note. One full-width action — "Start preparing"
  (New) or "Mark ready" (Preparing) — disabled while any update is saving with an "Saving..."
  label and `aria-busy`; Ready tickets show "Ready for pickup or hand-off." and have no action.
- SignalR subscription is released and the clock timer and any audio context are closed when
  the board is destroyed.
- `PreparationStatus` and its spec are unchanged (classes `bg-mustard text-charcoal`,
  `bg-ember text-white`, `bg-charcoal text-cream` remain locked).
- Tests: **179 client tests in 29 spec files pass** (was 171/28): new `order-board.spec.ts` (8)
  covering loading/columns/counts/actions, empty columns, live badge and reconnect notice,
  retryable load error, one-at-a-time update guard + reload, server-detail failure + reload,
  sound toggle persistence + SignalR reload, and realtime unsubscribe on destroy.
- Build: zero warnings — initial 359.96 kB raw / 95.42 kB transfer; order-board lazy chunk
  68.79 kB (includes the SignalR client).

### Area F - Admin (dashboard, reports, orders, catalogue, customers, stock, promo codes, settings, users)  [Done - 2027-01-02]
- **Shared admin plumbing** (`features/admin/admin-page.ts`, `admin-status.ts`): the raw-palette
  `ADMIN_FORM_STYLES` block is gone and no admin screen uses hand-written palettes any more.
  `AdminPage` exposes `message`, `failed`, `busy` and `formVersion` signals. `send()` runs one
  request at a time (double-submit guarded), clears the previous message, reports success
  ("Saved." by default, or a screen-specific sentence) and bumps `formVersion`; templates wrap
  their fields in `@for (v of [formVersion()]; track v)` so a successful save (or switching an
  edit) re-renders the form clean. Failures set `failed` with `adminErrorText()`: 401 → "Session
  expired. Sign in again.", otherwise the API's `detail` or `title`, else "Not saved. Check the
  fields and your permission.". `warn(text)` shows a local validation message in the same line.
  New `<app-admin-status [message] [failed]>`: success is `role="status"` in success colours,
  failure is `role="alert"` in danger colours. Removing `PlaceholderPage`
  (`shared/utilities/placeholder-page.ts`) once Orders became real left no dead utility behind.
- **Reports / Dashboard** (`features/reports/reports.ts`, `admin-dashboard.ts`,
  `admin-reports.ts`): one screen with `heading`/`subtitle` inputs (Dashboard and Reports each
  pass their own). Labelled From/To date fields defaulting to today in Pakistan time, Show
  button ("Loading..."), a note that ranges can cover up to 93 days, and a local alert when
  either date is blank. Loading skeletons, a retryable error state that shows the server reason
  (e.g. "Choose a range of up to 93 days.") and a stale banner that keeps the last figures
  visible. Three summary cards (Sales, Paid orders, Average order) and four bar lists (Daily
  sales, Best sellers by quantity, Categories, Payment methods) drawn with `bg-ember` bars on
  `bg-surface-2` tracks, each with its own empty text. Shows and retries the same range when the
  dates have not changed.
- **Orders** (`features/admin/orders/admin-orders.ts`; replaces the old placeholder): a real
  register backed by `GET /api/v1/orders?page=N` (newest first, 20 per page). Search by order
  number plus status filter chips with `aria-pressed` and a Clear filters action. Loading
  skeletons, blocking error + retry and a stale-list banner. Empty states: "No orders yet",
  "No orders match" and "No orders on this page" with "Go to first page". Table columns: order
  number and type, placed time, item count (sum of `items[].quantity`), total with discount code
  and amount, status badge, Paid/Unpaid badge and actions. Only the next valid step is offered
  for each status (Confirm → Start preparing → Mark ready → Complete); Cancel order is offered
  for Pending, Confirmed and Preparing orders behind the shared confirm dialog ("Keep order" to
  dismiss). One action at a time: every action button disables while saving, only the clicked
  action shows "Saving..." with `aria-busy`, and success reports "`<number>` is now `<status>`."
  then reloads the page; failures surface the server's detail as an alert. Every row links to
  its Kitchen ticket, and paid rows also link to their Receipt. Previous/Next paging with
  "Page N"; because the endpoint returns no total count, Next is enabled only when a full page
  of 20 came back (labelled "more orders available"). Added optional `items` to `OrderRow`.
- **Categories** (`admin-categories.ts`, `category-create-form.ts`): PageHeader + status line,
  an "Add category" card built on the shared quick-add form (busy "Adding...", whitespace-only
  input ignored, maxlength 80) and an "All categories" card listing name + slug with loading
  skeletons, blocking error + retry, stale banner and "No categories yet". The quick-add field
  is inside the `formVersion` loop so it is cleared after a successful add.
- **Products** (`admin-products.ts`): one card that toggles between "Add product" and
  "Edit {name}" with labelled Name, SKU, Description (optional), Category select (from the live
  `/api/v1/categories`), Regular price, Large price (optional) and Active / Featured checkboxes;
  Cancel returns to adding. A separate "Quick add category" card reuses the category form. Clear
  notes when categories failed to load or none exist yet. The list shows product + SKU, category
  name, regular and large prices, Active/Hidden and Featured badges and a per-row Edit button
  with loading, error + retry, stale and "No products yet" states.
- **Customers** (`admin-customers.ts`): add/edit combined form (editing keeps the customer's
  linked `userId`; saving or cancelling returns to add), client-side search by name or phone
  with a "Showing X of Y customers" status line, Linked account badge, and per-row Edit and
  Delete; Delete asks for confirmation first. Empty state, "No customers match" + Clear search,
  loading skeletons, error + retry and stale banner.
- **Inventory** (`admin-inventory.ts`): add item form (name, unit, low-stock level — blank
  defaults to 0) and one card per stock item with quantity + unit, a Low stock badge, a movement
  form (Stock in / Stock out / Set counted quantity, Quantity, Reason, "Save movement") and the
  recent movements. Missing or non-numeric quantity warns "Enter a quantity.", missing reason
  warns "Enter a reason for the movement."; server errors show as alerts. Loading skeletons,
  error + retry, stale banner and "No stock items yet".
- **Promo codes** (`admin-discounts.ts`): labelled add/edit form (code, type Percentage /
  Fixed amount, value, minimum order, optional usage limit, optional valid from/to in local time
  that convert to and from UTC), with hints that codes are trimmed and uppercased, percentages
  are 1–100 and only one code applies per order. Table shows code, discount, minimum order,
  used/limit ("no limit" when unlimited), validity ("Anytime" when open-ended) and Edit/Delete.
  Delete goes through `ConfirmService` (no `window.confirm`) and its message explains that new
  orders stop getting the code while existing orders keep their discount. Loading, error + retry,
  stale banner and "No promo codes yet".
- **Settings** (`admin-settings.ts`): labelled fields for restaurant name, address, phone, tax
  rate ("Fraction: 0.16 means 16%."), delivery fee and receipt width ("58 for small slips, 80
  for standard."), Save settings ("Saving..."), loading skeletons, error + retry and a stale
  banner; a successful save reloads the stored row so the form shows what the server kept.
- **Users** (`admin-users.ts`): add user (Email, Password with minlength 10, Role select:
  Cashier / Kitchen / Manager / Administrator) plus a plain-language note on what each role can
  open. The accounts table marks the signed-in account "(you)", shows its role as text and
  disables its Disable button (the API refuses self-disable and self re-role). Other accounts
  get a labelled role picker and "Change role": choosing the current role warns "That is
  already their role."; a real change is confirmed first, then `POST /admin/users/{id}/role`
  reports the new role and that the user signs in again. Disable asks for confirmation; Enable
  does not. "Reset password" opens an inline row with an input labelled "Temporary password for
  `<email>`", a "Set password" submit (empty warns "Enter a temporary password."; a real value
  is confirmed first since every session of that user is signed out) and Cancel. Initial load
  failure shows "Only an administrator can see users." with retry. All existing button and
  message strings were kept.
- Tests: **223 client tests in 38 spec files pass** (was 179/29): new `admin-orders.spec.ts` (8),
  `admin-users.spec.ts` (7), `admin-customers.spec.ts` (6), `admin-discounts.spec.ts` (5),
  `admin-products.spec.ts` (5), `admin-inventory.spec.ts` (4), `reports.spec.ts` (4),
  `admin-categories.spec.ts` (3), `admin-settings.spec.ts` (2).
- Build: zero warnings — initial 360.94 kB raw / 95.49 kB transfer; admin-orders 12.60 kB,
  admin-discounts 10.72 kB, admin-products 10.41 kB, admin-users 10.05 kB, admin-inventory
  8.50 kB, admin-customers 8.47 kB lazy chunks. Backend untouched in this area.

### Area G - Final sweep (skip links, login, change password, register, 404, print toolbar, cleanup, docs)  [Done - 2027-01-02]
- **Skip links**: `.cd-skip-link` in `styles.css` stays off-screen until focused and then appears
  with the panel colours and shadow. All four layouts (`public`, `pos`, `kitchen`, `admin`) now
  start with `<a class="cd-skip-link" href="#main-content">Skip to content</a>` as the first
  focusable element and give their main region `id="main-content" tabindex="-1"`.
- **Staff Login** (`features/authentication/login/login.ts`, shared by `/pos/login`,
  `/kitchen/login`, `/admin/login`): rebuilt on `app-field` + `appInput` + `appButton` with
  labelled Email (`#login-email`, `autocomplete="username"`) and Password (`#login-password`,
  `autocomplete="current-password"`) fields inside a `cd-card` form. The alert is rendered only
  when there is an error (danger tokens, `role="alert"`) and both fields get `aria-invalid`; the
  Sign in button is full-width, shows "Signing in..." with `disabled` + `aria-busy` while the
  request is pending and ignores repeated submits. `loginErrorText()` maps `401` to "Email or
  password is incorrect.", `429` to "Too many sign-in attempts. Wait a minute and try again.", `0`
  to "Cannot reach the server. Check your connection and try again.", else the API `detail` or
  "Sign in failed. Check your details and try again.". Success navigates to `next()` or
  `/pos/billing`. New `login.spec.ts` (4 tests).
- **Change Password** (`change-password.ts`): same `app-field` / `appInput` / `appButton`
  treatment (ids `current-password`, `new-password` with a hint, `confirm-password`, password
  autocomplete values), error alert only when present, `cd-link` "Back to home", saving guard.
  All existing strings, input order and behaviour are unchanged and the 6 existing tests pass.
- **Register guidance & 404**: `register.ts` uses semantic tokens and an `appButton` "Staff sign
  in" link; `not-found.ts` replaces `opacity-70` with `text-ink-muted` and its raw link with
  `appButton` "Back to home". Copy unchanged.
- **Print toolbar and slip states** (`features/billing/printing/print-slip.ts`): the toolbar and
  messages are now themed (`bg-surface text-ink`, `appButton` Back, a "Paper width" group with
  58mm / 80mm buttons exposing `aria-pressed`, and a brand Print button disabled until the slip
  has loaded). Loading shows a `role="status"` "Loading slip..." line; a failed load shows the
  themed `app-error-state` "Cannot load this slip" / "Check that you are signed in and the order
  is paid." with a Try again retry that reloads (`slip.reload()`); a failed refresh keeps the last
  loaded slip and shows a danger-tone stale note. The paper area is still always black on white in
  both themes and `@media print` hides the toolbar, loading/error bands and stale note. New
  `print-slip.spec.ts` (4 tests).
- **Cleanup**: removed empty, unused `shared/pipes/` and the `.gitkeep`-only placeholder folders
  `features/admin/roles`, `features/catalog/modifiers`, `features/catalog/variants`,
  `features/customers`, `features/inventory`, `features/payments` plus `shared/directives/.gitkeep`.
  No `window.alert/confirm/prompt`, `href="#"`, TODO/FIXME/coming-soon/lorem or `console.log` remain
  under `src/`.
- Tests: **231 client tests in 40 spec files pass** (was 223/38; new `login.spec.ts` 4 and
  `print-slip.spec.ts` 4). Backend untouched in this area (171 tests).
- Build: zero warnings — initial 361.45 kB raw / 95.53 kB transfer (main 324.21 kB / 88.44 kB,
  styles 37.24 kB / 7.08 kB); largest lazy chunks: order-board 68.77 kB, checkout 57.69 kB,
  pos-billing 20.95 kB, admin-orders 12.60 kB, home 11.78 kB, print-slip 7.77 kB.
- Docs reconciled with the built app: `UI_UX_BLUEPRINT.md` (all 14 sections, screens marked
  Current/backlog), `CHANGELOG.md`, `TESTING.md` and this file.

## Verified on this machine
- `powershell -ExecutionPolicy Bypass -File .\verify.ps1` (repository root, clean shell):
  **passed end-to-end in 176 s after the UI/UX rebuild (areas A–G, 2027-01-02)** — tool restore,
  `dotnet build CraveDistrict.sln -warnaserror` (0 warnings / 0 errors), `dotnet test --no-build`
  (**171 passed**: Domain 14, Application 32, Infrastructure 8, API integration 117), NuGet audit
  (all 8 projects clean), EF pending-model check (no pending model changes), `npm run test:ci`
  (**40 files / 231 tests passed**), `npm run build` (zero warnings; initial 361.45 kB raw /
  95.53 kB transfer). The earlier Phase 2 run took 111 s with 167 backend / 99 client tests.
- `powershell -ExecutionPolicy Bypass -File .\verify.ps1` (repository root, clean shell): **passed
  end-to-end in 111 s** (final Phase 2 run) — tools restore, `dotnet build CraveDistrict.sln
  -warnaserror` (0 warnings / 0 errors), `dotnet test --no-build`, NuGet audit (all 8 projects
  clean), EF pending-model check (no pending model changes), `npm run test:ci`, `npm run build`
  (zero warnings).
- `dotnet build CraveDistrict.sln` (from `Server`): succeeds, 0 warnings, 0 errors.
- `dotnet test CraveDistrict.sln`: **171 tests passing** — Domain 14, Application 32 (incl. the
  Phase C order-quote tests), Infrastructure 8 (`ModelTests` 2 incl. `RefreshToken` mapping,
  `RefreshTokenCodecTests` 3, `DateTimeServiceTests` + `ReportQueryTests`), API integration 117
  (15 feature tests incl. the order quote and expanded tracking payload + 89 `AuthAccessTests.cs`
  auth/RBAC/validation cases + 13 `SessionAuthTests.cs` tests for login cookie shape, refresh
  rotation/reuse/family revocation, logout, change-password, admin reset-password/role change,
  disable/enable and stale-stamp `401`). The Phase 2 baseline was 167 tests.
- Client tests (`npm run test:ci` from `Client/crave-district-web`): **231 tests passing in 40
  spec files** using `@angular/build:unit-test` + Vitest 5.1.2 + happy-dom (Phase 2 baseline was 99
  tests in 12 files; areas A–G added 28 spec files — see `TESTING.md` for the full table). Earlier
  coverage from Phase 2 (`npm run test:coverage`, v8): statements 48.52% (527/1086), branches
  65.35% (249/381), functions 36.02% (125/347), lines 43.65% (351/804); not re-measured after the
  rebuild. Reports in `coverage/` (gitignored).
- `.github/workflows/ci.yml`: backend (.NET 10.0.x) and frontend (Node 26) jobs matching
  `verify.ps1`; YAML validated with `js-yaml` (exit 0). First run `53129847185` (on `fb6b77b`):
  frontend job passed; backend job failed only the EF pending-model step (no `Jwt:Key` user-secret
  on runners). Fixed in `e556c6f` with step-only throwaway `Jwt__Key`/`ConnectionStrings__Default`
  values and current action majors (`checkout@v7`, `setup-dotnet@v6`, `setup-node@v7`,
  `upload-artifact@v7`); **confirming run `53252066983` (on `e556c6f`): both `Backend (.NET 10)`
  and `Frontend (Angular 22)` jobs green.** Phase 2 push verified the same way after commit.
- `npm run build` (production) after the rebuild succeeds with zero warnings: initial total
  361.45 kB raw / 95.53 kB transfer (main 324.21 kB / 88.44 kB, styles 37.24 kB / 7.08 kB); every
  area screen compiles as a lazy chunk (largest: `order-board` 68.77 kB incl. the SignalR client,
  `checkout` 57.69 kB, `pos-billing` 20.95 kB). The Phase 2 build was 337.20 kB raw / 90.76 kB
  transfer.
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
  with external templates/styles, `<app-theme-toggle>`, `<app-session-menu>` and a keyboard
  “Skip to content” link to `<main id="main-content">` in each header/shell), feature folders
  (`storefront`, `catalog`, `orders`, `discounts`, `pos`, `kitchen`, `billing`, `reports`, `admin`,
  `authentication` incl. `login`, `change-password`, `register`), the shared UI kit in
  `shared/ui/` (buttons, inputs/field, badges, page header, loading/empty/error states,
  `<app-admin-status>`, quantity stepper, pagination, modals/`ConfirmService` + confirm dialog,
  theme toggle, session menu, brand mark), `shared/directives/reveal.directive.ts`,
  shared validators/utilities, plus `environments/` and `src/assets/` (self-hosted fonts; empty
  placeholder feature folders and reserved `.gitkeep` folders under `app/` were removed). All
  previous frontend URLs are preserved; `/about`, `/pos/dashboard` and `/account/password` are
  additive. Global loading bar and toast host are rendered by the app root, with one app-wide
  confirm dialog.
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
  - Tests at that time: backend 167, client 99 in 12 spec files (after the UI/UX rebuild: 171
    backend, 231 client in 40 files); live API QA 78/78 and browser QA recorded in `TESTING.md`.
- **Website**: Home scroll story (reduced-motion safe, live catalogue, skeletons/error/empty),
  menu with search/category chips/Load more, product page with size and extras cards, quantity
  stepper and live price, cart with touch steppers and confirm-guarded clear, checkout with
  visible labels, inline validation, takeaway/delivery cards and a live **server quote preview**
  (`POST /api/v1/orders/quote`) alongside the promo apply/remove flow, idempotent placement,
  5-step tracking timeline with 15 s auto-refresh while active, honest About, 404.
- **POS**: semantic-token dashboard (real shortcuts F2/F9), billing terminal with touch dish
  cards/extras chips/size buttons, ticket steppers and line totals, table/takeaway, debounced
  server quote preview, create (button, F9 or Enter), cash payment with change/short preview and
  Exact fill, honest card-payment recording (“recorded as paid by card”, never charges), leave
  unpaid, orders list with search, status chips and one-action-at-a-time status/payment actions,
  discount tags and receipt/KOT links.
- **Kitchen**: Live/Not live badge, reconnect notice, opt-in Web Audio new-order chime (off by
  default, persists in `crave-kitchen-sound`, never beeps for tickets already on the board),
  New/Preparing/Ready columns with count pills and per-column empty text, skeletons, retryable
  error and stale-board banner, large ticket cards with elapsed minutes, 15-minute ember border +
  danger age pill, one full-width status action, live refresh through `SignalRService` +
  `/hubs/orders`.
- **Printing**: `/print/:kind/:number` outside layouts, split receipt/KOT slip components, themed
  toolbar (Back, Paper width 58mm/80mm with `aria-pressed`, Print), loading status, retryable
  error state and stale note, 48/72mm slip width, print CSS that hides the toolbar and notices.
  Receipt data comes from the saved settings (restaurant name/address/phone and `receiptWidthMm`);
  the receipt adds a `Discount (CODE)  -amount` row when the order has a discount.
- **Admin** (rebuilt on the shared kit in Area F; no placeholder screens remain): page header,
  status/alert line and loading/empty/error/stale states on every screen. Products (add/edit +
  category quick-add), Categories (add + list), Orders (real register from `GET /api/v1/orders`
  paged 20 at a time, search, status chips, next-status actions, confirm-guarded cancel, kitchen
  ticket/receipt links), Users (add, role change, enable/disable, confirm-guarded reset password
  inline form; self-row protected), Inventory (add item, movement form with local validation,
  recent history, Low stock badge), Customers (add/edit/search/delete with confirmation),
  Discounts (add/edit/delete with confirmation dialog, code/type/value/minimum order/usage
  limit/valid-from–to local↔UTC, validation hints), Settings (restaurant profile, tax rate as a
  fraction, delivery fee, receipt width; Administrator only) and Dashboard/Reports (one shared
  date-range report with summary cards and four bar lists). Server detail (or the 401 session
  message and the “Not saved…” fallback) is shown as an alert; destructive or session-revoking
  actions ask through `ConfirmService`.
- **Client screens rebuilt on the design system**: storefront (Home scroll story, Menu, Product,
  Cart, Checkout with server-quote preview, Tracking with timeline and 15 s refresh, About,
  404), POS (dashboard, terminal, ticket, checkout, payment, orders), Kitchen board and tickets,
  Admin, Login, Change Password, Register guidance and the print toolbar/slip states. Semantic
  tokens with a full dark theme, self-hosted fonts (Barlow Condensed + Inter), original CSS/SVG
  art direction only (no stock or generated photos).
- **Backend**: Domain/Application/Infrastructure/API layers with four test projects; root scripts
  and docs use the `Client`/`Server` layout.
- **Quality gates**: root `verify.ps1` (backend tool restore/build with `-warnaserror`/tests/NuGet
  audit/EF pending-model check/frontend tests/production build, optional `-SkipBackend`/
  `-SkipFrontend`), `.github/workflows/ci.yml` (backend .NET 10 + frontend Node 26 jobs, `dist`
  artifact; run `53252066983` both green), 89 auth/RBAC/validation + 13 session + 13 feature
  integration cases (115), Angular unit test target (Vitest + happy-dom, `test`/`test:ci`/
  `test:coverage` scripts, 40 co-located `*.spec.ts` files, **231 tests** after the UI/UX rebuild),
  `readRoles` hardened to drop whitespace-only role claims. Access tokens remain in memory only;
  the refresh token lives in the API's HttpOnly cookie.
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
billing yet. Self-service forgot-password has no UI/API yet (admin reset-password covers staff
today; self-service email reset needs SMTP config).

## Missing
Deals, refunds/voids, modifier/image editing, customer accounts/loyalty/order history, split
payments/invoices, forgot-password/self-service reset, edit/delete for products/categories/users,
real product imagery, concurrent-safe discount redemption, hashed tracking tokens, proxy-aware
rate limits, security headers/CSP/HSTS, startup config validation, token redaction in logs, real
SQL Server integration tests, browser E2E/visual/axe suites, interactive signed-in browser QA and
real-printer QA of the rebuilt screens (the rebuild was verified by automated tests and production
builds; no dev server/API browser pass was possible on this machine), and the remaining manual
checklist items (fresh-machine setup, backup/restore, Lighthouse).

## Next
Execute Phase 3 — Data integrity, concurrency & privacy in `COMPLETION_PLAN.md`: hashed tracking
tokens (migration + backfill), transactional order+discount redemption with a conditional update
(and `Discount` rowversion), payment concurrency, env-gated real SQL Server integration harness in
CI, proxy-aware rate limits across login/refresh/tracking/validate/orders, security headers
(CSP/HSTS etc.), `access_token` redaction in logs, and startup configuration validation. See
`COMPLETION_PLAN.md` for the 14-phase plan, `TESTING.md` for the manual checklist still to walk
(including real-printer QA) and `UI_UX_BLUEPRINT.md` for the screen-level UX backlog.
