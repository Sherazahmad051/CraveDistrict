# Crave District — UI/UX Blueprint

Last updated: 2027-01-02 (UI/UX rebuild areas A–G applied and verified). This is the working design
brief for the product we are building: what each screen is for, how it looks and behaves, who can
use it, and what is still planned. `Current` means the screen is wired in the Angular app and has
been rebuilt on the design system; `Planned` means it is in the design target only. There are no
placeholder screens left in the app.

## 1. Product in one paragraph
Crave District is a single fast-food restaurant that sells through four connected surfaces:
a public ordering website (dine-in information, takeaway and delivery ordering), a counter POS
for cashiers, a live kitchen display for the line, and an admin area for managers and the
administrator. Receipts and kitchen order tickets (KOT) are printed from the same order data.
The brand promise is **“Your Favourite Food, Freshly Served.”** — fast, appetising, direct, and
never fussy.

## 2. People and jobs

| Persona | Main job | Surfaces | Roles in the app |
|---|---|---|---|
| Guest / customer | See the menu, choose food, order quickly, know when it is ready | Website (`/`, `/menu`, `/product/:slug`, `/cart`, `/checkout`, `/track/:orderNumber`) | No login |
| Cashier | Build a counter ticket, take payment, print, manage open orders | POS (`/pos/dashboard`, `/pos/billing`, `/pos/orders`) | `Cashier` |
| Kitchen staff | See what to cook next, start and finish tickets with one tap | Kitchen display (`/kitchen/orders`) | `Kitchen` |
| Manager / Administrator | Maintain menu, stock and staff; read sales; resolve orders | Admin (`/admin/*`), POS, kitchen | `Manager`, `Administrator` |
| Administrator only | Create/disable staff accounts, change roles, reset passwords and change restaurant settings | Admin Users, Admin Settings | `Administrator` |

The API is the security boundary. The client role/permission matrix is for navigation and a clear
first response; every protected API call is checked again on the server.

## 3. Brand and visual identity

### 3.1 Palette and tokens
Defined in `Client/crave-district-web/src/styles.css`. Two fixed brand anchors (**charcoal**
`#16110F` and **mustard** `#F5B82E`, with **ember** `#D7352A`, **ember-strong** `#B4261C` and
**cream** `#FFF6E9`) sit under a **semantic token layer** that flips between the light and dark
themes (`html[data-theme="dark"]`). Screens use the semantic tokens, never raw grey/white classes.

| Semantic token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | cream `#FFF6E9` | `#120E0C` | Page background |
| `surface` / `surface-2` | white / soft cream | `#1C1714` / `#2A2320` | Cards, inputs, table headers, tracks |
| `panel` / `on-panel` | charcoal / cream | `#16110F` / cream | Header, footer, sidebar (always dark) |
| `ink` / `ink-muted` | charcoal / `#5E554F` | cream / `#C4B8AC` | Body text / secondary text |
| `line` / `line-strong` | soft warm greys | dark warm greys | Borders, dividers |
| `focus` | `#B45309` | `#F5B82E` | 3px focus outline |
| `link` | ember-strong | mustard-light | Text links |
| `success` / `danger` / `warning` / `info` (`-ink`, `-bg`) | dark ink on soft tint | light ink on deep tint | Badges, banners, status lines |
| `ember`, `mustard`, `charcoal` | fixed brand accents | fixed brand accents | Primary buttons (`white` on ember 4.7:1), selected chips, brand badges (`charcoal` on mustard 10.5:1) |

Rules: check contrast before shipping; white on mustard is never allowed; ember is an accent, not
a large page background. Success and failure are never colour-only — they always carry text and a
`role="status"` or `role="alert"`. The selected filter chip uses white on ember in both themes.

### 3.2 Typography
- Display/headings: **Barlow Condensed** 600–700, uppercase, tight tracking. Used for the
  wordmark, H1/H2 and big numbers on tickets.
- Body/UI: **Inter** variable 400/600. Forms, buttons, tables, helper text.
- Both fonts are **self-hosted** from `src/assets/fonts` (Latin subsets, `font-display: swap`,
  preloaded in `index.html`); the Google Fonts CDN is not used.
- Price and order totals use tabular numerals where practical. Currency is shown as `Rs. 1,234`
  (`en-PK`/`PKR`, Pakistan time zone `Asia/Karachi`).

### 3.3 Imagery and iconography
- Original art direction only — no stock, generated or invented photography. Product cards and the
  product page use a mustard-to-ember gradient monogram tile with the dish initials; the Home hero
  uses CSS radial glows, the flame brand mark and a pulsing ring; the brand emblem
  (`app-brand-mark`) is inline SVG and the favicon lives at `public/favicon.svg`.
- Icons are small inline SVGs (theme toggle, brand mark) marked `aria-hidden="true"`.
- No product photo assets are shipped. `src/assets/products/` and `src/assets/images/` remain
  reserved for real photography if it is ever added, and the gradient tile is the honest fallback.

### 3.4 Voice and microcopy
- Short, concrete, appetising. Use “Add to cart”, “Place order”, “Create order”, “Mark ready”,
  “Print receipt”.
- Explain errors in plain language and say what to do next, for example:
  “Enter your name, an 11-digit mobile number starting 03, and an address for delivery.”,
  “Email or password is incorrect.”, “Cannot reach the server. Check your connection and try again.”
  or “Your session has expired. Sign in again.”
- Never blame the user; never show raw stack traces, status codes or exception names.
- API validation/domain messages (`detail`) are shown directly when they are already written for
  staff (for example “Amount received is less than the total.” or “A customer with this phone
  already exists.”); when there is no detail the screen falls back to its own sentence.
- Never overstate what a control does. POS card payment says plainly that it records a payment
  taken on the card machine and does not charge the card.

## 4. Experience principles
1. **Food first on the website.** The menu, price and next action are always visible without
   hunting. Mobile-first layouts from 360px.
2. **Speed and touch on POS and kitchen.** Tablet-first controls, 44px minimum targets, large
   totals and order numbers, minimal taps between add → create → pay.
3. **One-handed clarity on the line.** Kitchen tickets show order number, type/table, elapsed
   minutes, items/add-ons and one obvious next step. Tickets become ember-bordered at 15 minutes.
4. **Trust through server truth.** Clients never send prices; totals come from the server (orders
   and the checkout/POS quote preview share the same pricing code). Retrying the same order reuses
   an Idempotency-Key so a slow network never creates a duplicate.
5. **Every screen has four states.** Loading, empty, error and success are designed, not accidental.
6. **Accessible by default.** Skip links, keyboard paths, visible focus, semantic labels, live
   status regions, dark theme and reduced-motion support are part of “done”.
7. **Honest UI.** No dead buttons, placeholder screens or invented data; where the API cannot do
   something (for example card charging, pagination totals or email password reset), the screen
   says so.

## 5. Information architecture and routes

| Route | Layout | Screen / purpose | Access | Status |
|---|---|---|---|---|
| `/` | Public | Home: hero, ticker, three steps, live categories, live dishes, ways to enjoy, CTA | Public | Current (rebuilt) |
| `/menu`, `/menu/:category` | Public | Searchable menu, aria-current category chips, product grid, Load more | Public | Current (rebuilt) |
| `/product/:slug` | Public | Size and extras as checked cards, quantity stepper, live price, add to cart | Public | Current (rebuilt) |
| `/cart` | Public | Touch steppers, line totals, subtotal, clear-cart confirm, checkout link | Public | Current (rebuilt) |
| `/checkout` | Public | Name, phone, takeaway/delivery radio cards, address, promo code, live server-quote breakdown, place order | Public | Current (rebuilt) |
| `/track/:orderNumber?token=…` | Public | Status badge, 5-step timeline, items, totals, 15 s auto-refresh while active | Public with tracking token | Current (rebuilt) |
| `/about` | Public | Honest brand story, the three ways to order, menu CTA | Public | Current (rebuilt) |
| `/pos/login`, `/kitchen/login`, `/admin/login` | Area layout | One shared Staff Login component (rebuilt with labelled fields, busy state, plain-language errors) | Public | Current |
| `/pos` → `/pos/billing` | POS | Default POS entry | Staff (Administrator, Manager, Cashier) | Current |
| `/pos/dashboard` | POS | Billing/Orders cards, current ticket summary, Shortcuts card (F2, F9) | Staff (Administrator, Manager, Cashier) | Current (rebuilt) |
| `/pos/billing` | POS | Touch dish cards, ticket, quote preview, cash/card payment, last paid links | Staff (Administrator, Manager, Cashier) | Current (rebuilt) |
| `/pos/orders` | POS | Newest 20 orders with search, status chips and status/payment actions | Staff (Administrator, Manager, Cashier) | Current (rebuilt) |
| `/kitchen/orders` | Kitchen | New / Preparing / Ready columns, live badge, sound toggle, SignalR refresh | Staff (Administrator, Manager, Kitchen) | Current (rebuilt) |
| `/admin` → `/admin/products` | Admin | Default admin entry | Admin area | Current |
| `/admin/dashboard` | Admin | Sales at a glance (same report screen, heading “Dashboard”) | Administrator, Manager (`reports.view`) | Current (rebuilt) |
| `/admin/products` | Admin | Product list, add/edit product, category quick-add | Administrator, Manager (`catalog.manage`) | Current (rebuilt) |
| `/admin/categories` | Admin | Category list and add category | Administrator, Manager (`catalog.manage`) | Current (rebuilt) |
| `/admin/orders` | Admin | Real order register: search, status chips, paging 20 at a time, next status, confirm-guarded cancel, print links | Administrator, Manager (`admin.access`) | Current (rebuilt) |
| `/admin/users` | Admin | Add user, change role, enable/disable, reset password with confirmations | Administrator (`users.manage`) | Current (rebuilt) |
| `/admin/inventory` | Admin | Stock items, low-stock badge, stock in/out/count movement, recent history | Administrator, Manager (`inventory.manage`) | Current (rebuilt) |
| `/admin/customers` | Admin | Add/edit/search/delete customers, confirm before delete | Administrator, Manager (`admin.access`) | Current (rebuilt) |
| `/admin/discounts` | Admin | Promo code list, add/edit/delete (confirm dialog), validity window, usage limit/usage | Administrator, Manager (`admin.access`) | Current (rebuilt) |
| `/admin/reports` | Admin | Date-range report: summary cards and four bar lists | Administrator, Manager (`reports.view`) | Current (rebuilt) |
| `/admin/settings` | Admin | Restaurant profile, tax rate, delivery fee, receipt width | Administrator (`settings.manage`) | Current (rebuilt) |
| `/print/:kind/:number` | None (print) | Receipt (`receipt`) or KOT (`kot`); themed toolbar with Back, 58/80mm, Print; retryable error | Any signed-in staff (API enforces kind roles) | Current (rebuilt) |
| `/account/password` | None (standalone) | Change own password (current, new, confirm); signs out every device on success | Any signed-in staff | Current (rebuilt) |
| `**` | Public | Friendly 404 with home link | Public | Current (rebuilt) |
| `/register` | — | Explains staff accounts are created by an Administrator | Not routed | Current guidance component |

All previous URLs and titles are preserved. `/about`, `/pos/dashboard` and `/account/password` are
the only additive routes; `/register` is not routed.

## 6. Layouts

| Layout | Shell | Navigation | Footer |
|---|---|---|---|
| Public (`public-layout`) | Sticky dark `panel` header with brand wordmark, theme toggle and session menu; sticky mobile cart bar (“View cart · N items · Rs. total”) when the cart has items and the visitor is not on Cart or Checkout | Home, Menu, Cart (count badge with screen-reader count), active link ember/white | Brand tagline + Menu, About, Cart links |
| POS (`pos-layout`) | Dark `panel` header with “POS” badge, theme toggle and session menu | Brand → `/`; Dashboard, Billing, Orders | None |
| Kitchen (`kitchen-layout`) | Dark `panel` header with “Kitchen” badge, theme toggle and session menu | Brand → `/`; Orders | None |
| Admin (`admin-layout`) | On tablet/desktop a 15rem dark `panel` sidebar on the left; stacks on mobile; theme toggle + session menu at the bottom/top | Dashboard, Products, Categories, Orders, Customers, Discounts, Inventory, Reports, Users, Settings | None |
| Account & login screens | Inside their area layout (login) or standalone (change password) | — | “Back to home” link on Change Password |
| Print | No layout; white paper area, mono slip, themed toolbar hidden when printing | Back, 58mm, 80mm (pressed state), Print | None |

Every layout starts with a keyboard-only **“Skip to content”** link (`.cd-skip-link`) that reveals
on focus and jumps to `<main id="main-content" tabindex="-1">`. Navigation links come from route
`data.links` through component input binding and use `ariaCurrentWhenActive="page"`. **Session
menu** (`<app-session-menu>`) shows **Change password** and **Sign out** for signed-in staff and
renders nothing for guests. **Theme toggle** (`<app-theme-toggle>`) sits in all four headers; it
switches light/dark, persists in `localStorage` (`crave-theme`), follows the OS in `system` mode
and is applied before first paint by a small script in `index.html`.

## 7. Screen specifications

Each screen below lists **goal**, **key elements**, **actions**, **states**, and **remaining
backlog**. All of them use `appButton` / `appInput` / `app-field` and semantic tokens.

### 7.1 Storefront
| Screen | Goal and key elements | Actions | States / behaviour |
|---|---|---|---|
| Home | Sell the brand and route to food. (1) Dark hero with brand mark, pulsing ring, two-line display headline, pitch, “View menu” + “See how it works” CTAs and three honest facts. (2) Decorative mustard ticker (CSS marquee only under `prefers-reduced-motion: no-preference`). (3) “From craving to counter in three steps” with staggered reveal. (4) “What are you craving?” live category tiles. (5) “Featured dishes” (when the kitchen flags any) or “Straight from the kitchen” (first six). (6) Dark “However you're eating today” band with Counter dine-in / Takeaway & pickup / Delivery. (7) Closing CTA | View menu, open a category, open a product, read About | Categories and dishes come live from `CatalogApi`; skeletons while loading, error state with retry, empty states with honest text. `[appReveal]` reveals on scroll and shows immediately for reduced motion or without IntersectionObserver. No hard-coded dishes or numbers |
| Menu | Find food fast. Title, search input, category chips (All + live categories), product grid | Search by name, switch category, open product, Load more | Skeleton cards while loading, blocking error + retry, “No dishes match” with Clear search, Load more with “Loading more...” and an inline retry if a page fails. Server is not asked to search; filtering is local over the loaded catalogue |
| Product details | Choose with confidence. Breadcrumb, gradient monogram tile, size cards, extras toggle cards with prices, quantity stepper, live unit price, “Add to cart · Rs. X” | Choose size/extras/quantity, add to cart → `/cart` | Loading skeleton, error + retry, dedicated “not on the menu” state with menu link |
| Cart | Review and adjust. Lines with monogram tile, size, extras, −/+ stepper, remove, line total, subtotal, note that taxes/delivery are calculated at checkout, Checkout, Clear cart | Change quantity, remove, clear (confirm dialog), go to checkout/menu | Empty state links to menu; catalogue error + retry when lines cannot be priced |
| Checkout | Collect the minimum to fulfil a takeaway/delivery order. Visible labels, Takeaway/Delivery radio cards (address only for Delivery), optional promo code (Apply / Remove), live server-quote breakdown (subtotal, discount, tax, delivery fee, total), Place order | Submit (pay on receipt), apply/remove promo, retry after failure | Inline `role="alert"` errors with `aria-invalid`/`aria-describedby` for name, phone and delivery address; quote skeletons, “Updating total...”, honest fallback if the quote fails (ordering still allowed, server recalculates); promo detail from server; busy “Placing order...” with double-submit guard; server recalculates every price |
| Order tracking | Reassure the guest. Order number, status badge, 5-step timeline (Pending → Confirmed → Preparing → Ready → Completed) with timestamps from `statusHistory`, cancellation banner, item summary, totals breakdown, Refresh | Refresh status | Auto-refreshes every 15 s while the order is active (`APP_CONFIG.trackingRefreshMs`); loading, retryable network error, dedicated 404 state without retry, and a missing-token state |
| About | Humanise the restaurant honestly. Brand story limited to real flows (counter dine-in with table number, takeaway/online pickup, pay-on-receipt delivery, order tracking), three service cards, closing CTA | View menu | Static content; makes no claim the system cannot keep |

### 7.2 POS
| Screen | Goal and key elements | Actions | States / behaviour |
|---|---|---|---|
| POS Dashboard | Orient the cashier. Billing and Orders shortcut cards, current ticket summary (awaiting payment / open lines with table or takeaway / none) with continue links, Shortcuts card listing only real shortcuts: **F2** dish search, **F9** create order | Open Billing, open Orders, continue current ticket | Semantic-token cards; no invented shift/cashier statistics |
| Billing / Terminal | Build and pay a counter order without leaving the screen. Left: search (F2) + touch dish cards (2 columns on tablet, 3 wide), extras toggle chips, one large button per size with an accessible “Add {dish}, {size}, Rs. {price}” label. Right: ticket lines with −/+ stepper (1–50), Remove, line totals, item count, Clear ticket; then Checkout (Table number optional — blank = takeaway; Promo code; live quote preview with subtotal/discount/tax/total) or, once created, the Payment panel (amount due, order number, discount breakdown, cash input with Change/Short preview, “Exact · Rs. X”, Take cash; card section with the note “Take payment on the card machine first, then record it here. This screen does not charge the card.” and “Card payment received · Rs. X”; “Leave unpaid and start a new ticket”) | Search, toggle extras, add a size, change quantity, remove, clear ticket (confirm), enter table/promo, Create order (button, **F9**, or Enter in a field), enter cash / Exact / card, leave unpaid, open receipt or kitchen ticket links | Loading skeleton, catalogue error + retry, “No dishes on the menu yet”, “No dishes match” + Clear search, “Add products to start.”; ticket edits are locked while an order request is in flight; every real ticket change rotates the Idempotency-Key and clears the stale status message; quote preview debounced 250 ms with skeleton / “Updating total...” / error fallback; only the clicked payment method shows “Saving...”; messages announced as `role="status"` or `role="alert"`; last paid order links to “Print receipt” / “Print kitchen ticket” |
| Orders / History | Recover and progress open tickets. Page header with Refresh (“Refreshing...”), search by number, status chips (All, Pending, Confirmed, Preparing, Ready, Completed, Cancelled) with `aria-pressed`; rows show number, status and paid badges, type, time, discount code/amount and total, with only the actions valid for that status | Refresh, filter, Confirm (Pending), Start preparing (Confirmed), Mark ready (Preparing), Complete (Ready), Exact cash (unpaid, not cancelled), Card received (unpaid, not cancelled), Kitchen ticket, Receipt (paid only) | Skeletons, blocking error + retry, stale-list banner after a failed refresh, “No orders yet”, “No orders match” + Clear filters; one server action at a time (all action buttons disable, only the clicked one reads “Saving...”) with server detail as an alert; shows the newest 20 orders returned by `GET /api/v1/orders` (Admin → Orders has paging) |

POS keyboard: **F2** focuses dish search, **F9** creates the order (from the ticket/payment step),
**Enter** in the Table or Promo field creates the order. Touch targets are at least 44px. Cash
input accepts `0`; underpayment is rejected by the API with a clear detail message. Card payment
is always taken on the physical card machine first and only recorded here.

### 7.3 Kitchen display
| Element | Behaviour |
|---|---|
| Board header | Title “Kitchen orders”, `Live` / `Not live` badge (plus screen-reader status line), opt-in **Sound on/off** toggle (`aria-pressed`, persisted in `localStorage 'crave-kitchen-sound'`, off by default), Refresh (“Refreshing...”) |
| Connection notice | When SignalR is disconnected a warning banner says “Not live — new orders will not appear automatically. Press Refresh to reload the board.” |
| Columns | **New** (`Confirmed`), **Preparing**, **Ready** in a 3-column grid on tablet+, stacked on phone; each is a labelled section with a ticket count pill and its own empty text: “No new tickets.” / “Nothing on the line.” / “Nothing waiting.” |
| Order card (`app-kitchen-order-details`) | `font-display` order number, status badge, type + table, elapsed minutes pill (30 s clock, `APP_CONFIG.kitchenClockTickMs`), item lines `2× Zinger Burger (Large)` with bold add-ons. Border turns ember at ≥ 15 minutes and the age pill switches to the danger tone with a screen-reader “(waiting long)” note |
| Card action | New → “Start preparing”; Preparing → “Mark ready”; Ready shows “Ready for pickup or hand-off.” and has no action. One full-width large button per card, disabled while any update is saving (`Saving...`, `aria-busy`) |
| Real-time | `SignalRService` connects on first board subscription to `/hubs/orders`; `OrdersChanged` reloads the board; reconnect reloads |

States: skeleton grid while loading; initial failure shows “Could not load orders. Sign in again.”
with retry; a failed refresh keeps the last loaded tickets and shows “The board could not be
refreshed”; action errors show the server detail (or “Session expired. Sign in again.” on 401)
as an alert and reload the board. **Sound** is generated with Web Audio (short two-tone chime, no
audio files): it plays only for tickets that were not on the board at the previous load and still
need cooking, never for tickets already present at first load, and turning it on plays a sample
chime. Remaining backlog: ticket-age sorting, bump/recall, “unable to make item” notes, printer
failure hint.

### 7.4 Print slips
- `/print/receipt/:number` uses the receipt template: favicon, restaurant name/address/phone,
  receipt number, order number, date/time, type/table, item lines with unit and line totals,
  subtotal, discount row (`Discount (CODE)  -amount`) when applied, tax, delivery, total, payment
  method/tendered/change, thank-you line.
- `/print/kot/:number` uses the compact kitchen ticket: title, order number, date/time, type/table,
  item lines with variant/add-ons only.
- Toolbar (themed `bg-surface` band above the white paper area): Back, a “Paper width” group with
  58mm / 80mm pressed-state buttons (slot widths 48mm / 72mm) and Print. The slip itself is always
  black on white paper in both themes; `@media print` hides the toolbar, the loading/error bands
  and the stale banner and uses zero page margin.
- Loading: “Loading slip...” status with Print disabled. Error: themed `app-error-state` “Cannot
  load this slip” / “Check that you are signed in and the order is paid.” with a Try again retry
  (the API returns `409` when a receipt is requested for an unpaid order). A failed refresh keeps
  the last loaded slip and shows a danger-tone note above it.
- Remaining backlog: 80mm/58mm print QA on real hardware, reprint audit.

### 7.5 Admin
All admin screens extend `AdminPage` (`features/admin/admin-page.ts`) and share the same plumbing:
`message`, `failed`, `busy` and `formVersion` signals; `send()` runs one request at a time, clears
the previous message, reports success (`Saved.` by default, or a specific sentence such as
“CD-270102-0001 is now Confirmed.”) and bumps `formVersion` so the form re-renders clean; failures
set `failed` with `adminErrorText()`: `401` → “Session expired. Sign in again.”, otherwise the API
`detail` or `title`, else “Not saved. Check the fields and your permission.”. Local validation is
shown in the same line with `warn()`. `<app-admin-status [message] [failed]>` renders success as
`role="status"` in success colours and failures as `role="alert"` in danger colours. Forms keep
what was typed after a failure. Every list has loading skeletons, a blocking error with retry,
a stale banner if a refresh fails while data is already shown, and an honest empty state.
Destructive or session-revoking actions (delete customer/promo code, cancel order, disable user,
change role, reset password) go through the shared `ConfirmService` dialog — never `window.confirm`.

| Screen | Elements and actions | Roles / notes | Remaining backlog |
|---|---|---|---|
| Dashboard / Reports | One `app-reports` screen with `heading`/`subtitle` inputs. Labelled From/To date fields (default today in Pakistan time), Show (“Loading...”), note that a range can cover up to 93 days, local alert “Choose both a From and a To date.” when one is blank. Three summary cards (Sales, Paid orders, Average order) and four bar lists (Daily sales, Best sellers by quantity, Categories, Payment methods) with `bg-ember` bars on `bg-surface-2` tracks and per-chart empty text | Administrator/Manager (`reports.view`). Server reason shown on failure (e.g. “Choose a range of up to 93 days.”) with retry; Show retries the same range when dates are unchanged | Export CSV/PDF, comparison ranges, trend KPIs |
| Products | “Add product” / “Edit {name}” card: Name, SKU, Description (optional), Category select from live categories, Regular price, Large price (optional), Active and Featured checkboxes, Add product/Update product, Cancel. “Quick add category” card. List: product + SKU, category name, prices, Active/Hidden and Featured badges, per-row Edit | Administrator/Manager (`catalog.manage`). Category select area warns when categories failed to load or none exist yet. List error title “Could not load. Sign in as a manager.” | Variant/add-on/modifier management, archive/delete, search/paging, product images |
| Categories | “Add category” card with the shared quick-add form (busy “Adding...”, whitespace ignored, maxlength 80, cleared after save) and an “All categories” table with Name and Slug | Administrator/Manager (`catalog.manage`). Empty state “No categories yet” | Reorder, rename, hide, delete rules once API exists |
| Orders | Real register from `GET /api/v1/orders?page=N` (20 per page, newest first): search by order number, status chips with `aria-pressed`, Refresh. Table: order number + type, placed time, item count, total with discount code/amount, status badge, Paid/Unpaid badge and actions: the next valid step only (Confirm → Start preparing → Mark ready → Complete), Cancel order for Pending/Confirmed/Preparing behind a confirm dialog (“Keep order” to dismiss), Kitchen ticket link always, Receipt link only when paid | Administrator/Manager (`admin.access`). One action at a time: every action button disables, only the clicked action shows “Saving...” with `aria-busy`; success reports “`<number>` is now `<status>`.” and reloads; failure shows the server detail as an alert. Previous/Next paging with “Page N”; Next is enabled only when a full page of 20 came back (labelled “more orders available”) because the endpoint returns no total count. Empty states: “No orders yet”, “No orders match” + Clear filters, “No orders on this page” + Go to first page | Order detail drawer, total count in the API, date/type filters |
| Customers | Add/Edit customer card (Name, Phone with “Format: 03001234567.” hint; editing keeps the linked account; Cancel returns to add). List with search by name or phone, “Showing X of Y customers”, Linked account badge, per-row Edit and Delete (confirm dialog) | Administrator/Manager (`admin.access`). Duplicate phone and other API details show as an alert. Empty state “No customers yet”, no-match state “No customers match” + Clear search | Order history/loyalty |
| Inventory | “Add stock item” card (Name, Unit, Low-stock level — blank defaults to 0). One card per item: quantity + unit, Low stock badge, movement form (Movement: Stock in / Stock out / Set counted quantity, Quantity, Reason, Save movement) and Recent movements (“Stock out · Lunch prep”, date) or “No movements recorded yet.” | Administrator/Manager (`inventory.manage`). Blank/non-numeric quantity warns “Enter a quantity.”; blank reason warns “Enter a reason for the movement.”; server errors as alert. Empty state “No stock items yet” | Purchase orders/suppliers, search/filter, unit conversions |
| Promo codes | “Add promo code” / “Edit {code}” card: Code, Type (Percentage / Fixed amount), Value, Minimum order, Usage limit (optional — blank = unlimited), Valid from / Valid to (optional, local time converted to/from UTC), Add code/Update code, Cancel, plus hints (trimmed and uppercased, percentages 1–100, one code per order). Table: code, discount, minimum order, used/limit (“no limit”), validity (“Anytime” or local from/until), Edit and Delete | Administrator/Manager (`admin.access`). Delete goes through the confirm dialog and explains that new orders stop getting the code while existing orders keep their discount. Empty state “No promo codes yet” | Enable/disable, bulk expiry, deal bundles |
| Settings | Restaurant name, address, phone, tax rate (“Fraction: 0.16 means 16%.”), delivery fee, receipt width (“58 for small slips, 80 for standard.”), Save settings (“Saving...”), note that saved settings apply to new orders and receipts | Administrator only (`settings.manage`) via `GET /api/v1/settings` + `PUT /api/v1/admin/settings`. A successful save reloads the stored row so the form shows what the server kept; API detail shown on failure | Tax as percentage helper, logo upload, opening hours, printer selection |
| Users | “Add user” card (Email, Password minlength 10 with autocomplete hints, Role select Cashier/Kitchen/Manager/Administrator) and a plain note on what each role can open. Table: Account (with “(you)” on the signed-in account), Role, Status badge (Active/Disabled) and actions. Other accounts get a labelled role picker + **Change role**; choosing the current role warns “That is already their role.”; a real change is confirmed first and reports the new role. **Disable** asks for confirmation; **Enable** does not. **Reset password** opens an inline row with an input labelled `Temporary password for <email>`, Set password and Cancel; empty value warns “Enter a temporary password.” and a real value is confirmed first | Administrator only (`users.manage`). The signed-in administrator’s row shows its role as text and its Disable button is disabled (the API refuses self-disable and self re-role). Role change, disabling and password reset all sign that user out on every device, which the confirmations and success messages state. Initial load failure shows “Only an administrator can see users.” with retry | Audit log, last-login, invite flow |

### 7.6 Authentication & session
- One **Login** component (`features/authentication/login/login.ts`) is reused at `/pos/login`,
  `/kitchen/login` and `/admin/login`. It shows “Staff Login”, a short note, labelled Email and
  Password fields (`app-field` + `appInput`, autocomplete `username` / `current-password`), and a
  Sign in button that becomes “Signing in...” (disabled, `aria-busy`) while the request is in
  flight; repeated submits are ignored. Failures are shown inline as a danger alert and set
  `aria-invalid` on the fields: `401` → “Email or password is incorrect.”, `429` → “Too many
  sign-in attempts. Wait a minute and try again.”, `0` → “Cannot reach the server. Check your
  connection and try again.”, otherwise the API detail or “Sign in failed. Check your details and
  try again.”. Success stores the access token in memory, sets the HttpOnly `crave_refresh`
  cookie (rotating, 7 days by default) and navigates to `next` (POS defaults `/pos/billing`,
  kitchen `/kitchen/orders`, admin `/admin/products`).
- **Session survives reload**: tokens are never written to `localStorage`/`sessionStorage`; on boot
  the app calls `POST /api/v1/auth/refresh` with the cookie and restores the staff session. While
  signed in, the access token is refreshed proactively shortly before it expires (or halfway
  through short tokens), and a `401` on any staff API call triggers one shared refresh and a retry
  of the original request, so expiry is invisible to the user.
- **Sign out**: every layout header shows a session menu while signed in — **Change password**
  (link to `/account/password`) and **Sign out**. Sign out clears the in-memory session
  immediately, calls `POST /api/v1/auth/logout` (revoking the refresh family and clearing the
  cookie), and redirects to the area login (`/pos/login`, `/kitchen/login` or `/admin/login`).
- **Expired/revoked session**: if refresh is rejected (expired cookie, logout elsewhere, admin
  disabled the user, password reset, role change or password change), the next API call or timer
  clears the session, shows the error toast `Your session has expired. Sign in again.` and
  navigates to the area login; it is shown once even if several requests failed together.
- **Change password** (`/account/password`, standalone screen, any signed-in staff): heading
  “Change Password”, note that changing it signs the account out on every device, labelled Current
  password / New password (with a “use a new password” hint) / Confirm new password fields with
  password-manager autocomplete hints, button `Change password` (disabled while saving, label
  `Saving...`, `aria-busy`), inline alert for validation (`Enter your current password and a new
  password.`, `New password and confirmation do not match.`) or the API detail (`Current password
  is incorrect.`, Identity password-policy text), and a “Back to home” link. On success the
  session is cleared, the success toast `Password changed. Sign in again with your new password.`
  appears and the user goes to `/pos/login` (POS-capable roles) or `/kitchen/login` (kitchen-only
  staff).
- `/register` is not routed: staff accounts are created by an Administrator under Admin → Users.
  The component explains this and links to Staff sign in.
- Remaining backlog: show/hide password, caps-lock hint, remember email, return to the attempted
  URL, forgot-password flow (needs SMTP/API), confirmation before signing out on shared POS
  terminals.

## 8. Core user flows

### 8.1 Guest places an order
1. Home or Menu → open product → choose size, extras and quantity → **Add to cart**. Cart lines
   persist in `localStorage` (`crave-cart`) as ids/quantities only; prices are recomputed from the
   catalogue.
2. Cart → review/adjust → **Checkout**.
3. Enter name, phone (`^03\d{9}$`), choose Takeaway or Delivery (address required for Delivery).
   Optionally type a promo code and press **Apply** (or Enter): the server validates it and the
   promo box shows the saving; **Remove** clears it. The server quote beneath the form refreshes
   with the basket, type and promo.
4. → **Place order**. While sending, the button is disabled, reads “Placing order...” and the
   payload is built with product/variant/add-on ids and quantities plus the applied promo code;
   no price is sent, and the server re-validates the code and recalculates the total.
5. **Success:** cart clears, navigates to `/track/{number}?token=…`. **Failure:** the API detail or
   a generic retry message appears as an alert, the cart is kept, and retrying the identical
   payload reuses the same Idempotency-Key. Changing the form or cart generates a new key.
6. Tracking shows the timeline, items and totals and refreshes itself every 15 s while active.

### 8.2 Cashier completes a counter sale
1. Sign in at `/pos/login` (or finish another area login and return to POS through the guard/login).
2. Dashboard → Billing. Search dishes (**F2**), toggle extras, tap a size button to add a line;
   adjust quantities with the stepper or Remove; Clear ticket asks for confirmation.
3. Optional table number (blank = takeaway) and optional promo code. The quote preview shows
   subtotal, discount, tax and total from the server. Create order (button, **F9**, or Enter). The
   ticket locks while the request is in flight; an invalid code returns the detail and no order is
   created.
4. Payment: enter cash → **Take cash** (live Change / Short preview, **Exact · Rs. X** fills the
   amount), or take payment on the card machine and press **Card payment received** (tendered is
   recorded as the total; the screen never charges a card). Underpayment is rejected with the API
   detail; the order stays unpaid and can be completed via Orders or **Leave unpaid and start a new
   ticket**.
5. On success the ticket resets, the paid number is remembered for the session, and “Print
   receipt” / “Print kitchen ticket” links appear. Payment retry is safe: paying an already-paid
   order returns the original change, so no double charge is recorded.
6. Unpaid orders can be progressed from `/pos/orders` (Confirm, Start preparing, Mark ready,
   Complete, Exact cash, Card received; KOT link always, receipt when paid).

### 8.3 Kitchen moves a ticket
1. Sign in at `/kitchen/login` → `/kitchen/orders`; the SignalR connection opens and the badge
   reads Live. Optionally turn **Sound on** to hear a chime for newly arrived tickets.
2. New ticket appears under **New** with its count pill; elapsed time counts from `createdAt`;
   ≥15 min turns the card border ember and the age pill danger-toned.
3. **Start preparing** posts `Preparing`; the card moves to the Preparing column on reload.
4. **Mark ready** posts `Ready`; Ready is the final kitchen step (cashier/manager completes later).

### 8.4 Manager updates the menu / stock / staff
- Products/Categories: add or edit; a newly added category reloads the category lists. Public
  catalogue picks up changes on next app load.
- Orders: from Admin → Orders a manager can confirm, start preparing, mark ready, complete or
  cancel (behind a confirmation) and open the kitchen ticket or receipt.
- Inventory: create an item at quantity 0, then Stock in / Stock out / Set counted quantity with a
  reason; recent movements show newest first; Low stock appears when quantity ≤ reorder level.
- Customers: add, edit or delete (confirmed); duplicate phones show the API detail.
- Promo codes: add or edit; delete is confirmed and keeps existing orders' discounts.
- Users (Administrator): add a user with a valid role and a 10+ character password; change a role
  (confirmed); Disable (confirmed) / Enable; Reset password (confirmed). Role changes, disabling
  and resets revoke that user's sessions immediately, so they sign in again. The signed-in
  administrator cannot disable or re-role their own account.

## 9. Components, state and feedback patterns

### 9.1 Shared UI inventory
| Area | Current (`src/app/shared/ui/…`) |
|---|---|
| Buttons | `buttons/button.directive.ts` — `appButton` for `<button>` and `<a>`: variants primary (ember), brand (mustard), secondary, ghost, danger; sizes sm/md/lg; `block` |
| Inputs & fields | `inputs/input.directive.ts` (`appInput`, the `.cd-input` look), `inputs/field.ts` (`app-field`: visible label, optional marker, hint, error with `id="<for>-error"`) |
| Feedback | `badges/badge.ts` (tones neutral, brand, dark, success, warning, danger, info), `loaders/loading-state.ts` (skeleton rows + `role="status"`), `states/empty-state.ts` (eyebrow, title, message, action slot), `states/error-state.ts` (title, message, retry button, `role="alert"`), admin `app-admin-status` |
| Layout & navigation | `page-header/page-header.ts` (title, subtitle, actions slot), `theme-toggle`, `session-menu`, `brand-mark`, `pagination` |
| Dialogs & steppers | `modals/confirm.service.ts` + `modals/confirm-dialog.ts` (one app-wide dialog, promise API, Escape/backdrop cancel, initial focus, Tab trap, focus restore, tone), `quantity-stepper` |
| Directives, validators, utilities | `shared/directives/reveal.directive.ts` (`[appReveal]`, `[appRevealDelay]`), `shared/validators/phone.validator.ts`, `shared/utilities/brand.ts`, `shared/utilities/navigation.ts` |
| Toasts | `NotificationService` queue rendered by the app shell (`role="alert"` for errors, `role="status"` otherwise, Dismiss button); used for session expiry, change-password success, 403/offline/5xx |

### 9.2 Feedback rules
- **Loading:** skeletons (with a screen-reader `role="status"` line) for lists, cards, forms and
  reports; inline “Loading...” style labels on buttons; global slim mustard bar at the top for
  any in-flight HTTP request (pulsing, still under reduced motion).
- **Empty:** always says what is missing and offers the next action (empty cart → menu link; no
  orders match → Clear filters; no customers match → Clear search; empty column → its own text).
- **Error:** inline near the cause when a form/screen can explain it; server `detail` shown when
  present; global toast for session expiry (`Your session has expired. Sign in again.`), 403,
  offline and 5xx. Validation `400/409` from the API stays inline where the form shows it; no
  duplicate toast is raised by the error interceptor, and login/refresh/logout failures are never
  toasted.
- **Success:** “Saved.” (or a specific sentence) for admin mutations, a status message for POS
  actions, navigation to tracking for guest checkout, toast for password change. Success uses
  `role="status"`; failures use `role="alert"`.
- **No double submission:** every form/action disables its button(s) while sending and ignores
  repeated taps; order endpoints rely on Idempotency-Key; POS ticket edits are locked while
  `locked()`; admin screens allow one request at a time.

### 9.3 Forms
- Visible labels above controls (not placeholder-only). Hints explain formats and limits.
- Inline validation on submit, announced as `role="alert"`; the failed form keeps what was typed.
- Use the correct input type (`tel`, `email`, `number`, `search`, `date`, `datetime-local`,
  `password` with the right `autocomplete`).
- A successful admin save re-renders the form empty (via `formVersion`), ready for the next entry.
- Destructive or irreversible actions are confirmed through `ConfirmService`: clear cart, cancel
  order, delete customer, delete promo code, disable user, change role, reset password.

## 10. Interaction, keyboard and responsive rules

| Area | Breakpoints / layout behaviour | Keyboard / touch |
|---|---|---|
| Public | Mobile-first from 360px; single column; product grid `sm:grid-cols-2 lg:grid-cols-3`; hero type scales `text-6xl sm:text-7xl lg:text-8xl`; sticky mobile cart bar below `md` only | Native tab order; skip link; steppers are 44px buttons with accessible names; category chips are links with `aria-current` |
| POS | Stacked on phone; from `lg` the billing screen is ticket + payment side by side with a sticky ticket panel; product buttons 2 columns on tablet, 3 wide | **F2** dish search, **F9** create order, **Enter** in Table/Promo creates; status chips are buttons with `aria-pressed`; touch targets ≥ 44px |
| Kitchen | 1 column on phone, 3 columns from `md`; cards fill their column | One full-width ≥ 44px action per card; no drag-and-drop dependency; Sound toggle is a pressed-state button |
| Admin | Sidebar becomes a top bar below `md`; tables scroll horizontally inside `.cd-table-wrap`; forms use responsive grids | Native controls in DOM order; skip link; dialogs trap and restore focus; action columns use screen-reader labels |
| Print | 48mm (58mm paper) or 72mm (80mm paper) slip centred on screen; toolbar hidden in print | Print button (or Ctrl+P); Back via browser history; width buttons expose `aria-pressed` |

Motion budget: transform/opacity only, short durations. The Home ticker and scroll reveals are
defined only inside `@media (prefers-reduced-motion: no-preference)`; a global `reduce` block
collapses transitions/animations and stops skeleton shimmer. No autoplay carousels or looping
background video. Initial production bundle (area G): about 361 kB raw / 95 kB transfer for the
shared shell; every area screen is a lazy chunk.

## 11. Accessibility target (WCAG 2.2 AA)
- **Landmarks**: `<header>`, `<nav aria-label="Main">`, `<main id="main-content">`, `<footer>` per
  layout; one `<h1>` per page; headings in order; a “Skip to content” link is the first focusable
  element in every layout.
- **Focus**: `:focus-visible` uses a 3px `--cd-focus` outline with 2px offset globally (light
  `#B45309`, dark `#F5B82E`, both contrast-checked against their surfaces). Dialogs trap focus,
  close on Escape/backdrop and restore focus to the opener. Focus is never hidden by sticky bars.
- **Colour**: all text pairs use the contrast-checked semantic tokens (ink/canvas 17.5, ink-muted/
  canvas 6.8, white/ember 4.7, charcoal/mustard 10.5, dark muted/canvas 9.1). Status is never
  conveyed by colour alone — badges, banners and pills always include text (plus screen-reader
  notes where the visual cue is timing, such as “(waiting long)” on the kitchen card).
- **Forms**: programmatic labels for every control; hints and errors wired with
  `aria-describedby` where validation is inline; icon-only controls have accessible names; errors
  are `role="alert"`, confirmations `role="status"`.
- **Live regions**: kitchen Live/Not live and update messages, POS status, checkout message,
  tracking loading, admin status lines, `aria-live` count lines and the toast host.
- **Touch targets**: at least 44×44 CSS px for POS/kitchen actions, admin action buttons on
  mobile and mobile steppers.
- **Motion**: respect `prefers-reduced-motion`; reveals and marquee are opt-in to motion; hero is a
  static composition otherwise.
- **Zoom/reflow**: usable at 200% zoom and 320px width without horizontal page scroll (data tables
  scroll inside `.cd-table-wrap`).

## 12. Data shown in the UI and where it comes from
| UI data | Source | Notes |
|---|---|---|
| Categories/products | `GET /api/v1/products?pageSize=100` + `GET /api/v1/categories` loaded by `CatalogApi` | Signals with `status`/`error`/`retry`/`hasMore`/`loadMore`; **no fallback data** — failures show an error state with retry |
| Cart | `localStorage` ids + server catalogue prices | Cart validates stored lines on load; clears on successful order |
| Order quote (checkout & POS) | `POST /api/v1/orders/quote` with `{ type, lines, discountCode? }` | Same pricing code as order placement; saves nothing and never redeems the code |
| Order placement | `POST /api/v1/orders` with `Idempotency-Key` | Client never sends prices |
| Tracking | `GET /api/v1/tracking/{number}?token=` | Returns status, type, totals, items, statusHistory; token from the route query; 404 for a wrong number/token |
| POS create/pay/status | `POST /api/v1/pos/orders`, `POST /api/v1/pos/orders/{number}/payment`, `POST /api/v1/orders/{number}/status/{next}` | `PosStore` holds the ticket (incl. promo code) in memory; card payment records tendered = total |
| POS & Admin orders | `GET /api/v1/orders?page=N` | 20 newest first per page; POS shows the first page, Admin Orders pages through with Previous/Next and derives “more available” from a full page of 20 |
| Kitchen board | `GET /api/v1/kitchen/orders` + `/hubs/orders` `OrdersChanged` | Reloads on event, reconnect and Refresh |
| Print slips | `GET /api/v1/print/{receipt|kot}/{number}` | Receipt requires a paid order (`409` otherwise) |
| Reports | `GET /api/v1/reports/summary?from=&to=` | Max 93-day inclusive range, Pakistan time |
| Admin products/categories/customers/discounts/inventory/settings | `/api/v1/admin/*`, `/api/v1/categories`, `GET /api/v1/settings` | Errors mapped to the admin status line (API `detail` or fallback) |
| Admin users, roles, passwords | `GET/POST /api/v1/admin/users`, `POST …/{id}/active/{active}`, `POST …/{id}/role`, `POST …/{id}/reset-password` | Administrator only; role change, disable and reset revoke that user's sessions immediately |
| Sign in / restore / sign out | `POST /api/v1/auth/login`, `/auth/refresh`, `/auth/logout` | Refresh token lives only in the HttpOnly `crave_refresh` cookie; access token only in memory |
| Change own password | `POST /api/v1/auth/change-password` | Revokes every session and clears the cookie on success; server detail shown inline on failure |

Role → permission map used by `permissionGuard` (client-side navigation aid):

| Permission | Administrator | Manager | Cashier | Kitchen |
|---|:---:|:---:|:---:|:---:|
| `pos.access` | ✓ | ✓ | ✓ | — |
| `kitchen.access` | ✓ | ✓ | — | ✓ |
| `admin.access` | ✓ | ✓ | — | — |
| `catalog.manage` | ✓ | ✓ | — | — |
| `inventory.manage` | ✓ | ✓ | — | — |
| `reports.view` | ✓ | ✓ | — | — |
| `users.manage` | ✓ | — | — | — |
| `settings.manage` | ✓ | — | — | — |

Route guards: POS requires `staffGuard` + POS role list; Kitchen requires `kitchenGuard` + kitchen
role list; Admin requires `adminGuard` + admin role list + the screen permission. A denied admin
screen redirects to `/admin/products`; missing/expired sessions go to the area login. The API
enforces the same roles (see `API_CONTRACT.md`).

## 13. What is not built yet (UX backlog)
1. Real product photography and image management (the gradient monogram tile is the deliberate
   original stand-in); variant, add-on/modifier and category edit/delete/reorder APIs and UI.
2. Deals UI, order notes, stacked/multiple discounts, split payments, refunds/voids.
3. POS: paging or date filters on Orders, customer name on the ticket, order detail drawer, reprint
   audit. Card charging stays out of scope (payments are taken on the physical machine).
4. Kitchen: ticket-age sorting, bump/recall, “unable to make item” notes, printer-failure hint.
5. Admin: CSV/PDF export and comparison ranges for Reports, customer order history/loyalty, user
   audit log/last-login/invite flow, promo code enable/disable.
6. Authentication: forgot-password / self-service reset (needs SMTP), show/hide password,
   caps-lock hint, sign-out confirmation on shared terminals.
7. Automated accessibility (axe) and end-to-end browser tests; Lighthouse budget check.
8. Real 58mm/80mm printer QA on hardware; browser QA of the rebuilt screens against a running API
   (the rebuild was verified by unit/component tests and production builds; no dev server or API
   was available for interactive browser passes on this machine).
9. Backend Phase 3 hardening from `COMPLETION_PLAN.md` (hashed tracking tokens, concurrent-safe
   discount redemption, proxy-aware rate limits, security headers, etc.) — tracked in
   `PROJECT_STATUS.md`.

## 14. Design QA checklist (use before calling a screen done)
- [ ] Purpose obvious in the first screen; primary action stands out in ember.
- [ ] Loading, empty, error, stale and success states all exist and are reachable.
- [ ] Works at 360px, 768px, 1280px; no unintended horizontal scroll; touch targets ≥ 44px.
- [ ] Keyboard-only path works, including the skip link; focus ring visible; labels/ARIA names
      present; dialogs trap and restore focus.
- [ ] Looks right in both light and dark themes; colours come from semantic tokens; no white on
      mustard; status never conveyed by colour alone.
- [ ] Reduced-motion preference disables non-essential motion.
- [ ] Errors are actionable, shown as alerts and do not clear the user’s input.
- [ ] Prices/totals are server-calculated; retry does not duplicate orders or payments.
- [ ] Copy matches the voice in section 3.4 and never claims a capability the system lacks.
- [ ] Screen is linked from navigation or a relevant flow and has a page title.
- [ ] `npx ng test --watch=false` and `npm run build` pass, and this blueprint plus
      `PROJECT_STATUS.md` are updated.
