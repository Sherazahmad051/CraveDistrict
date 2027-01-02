# Crave District — UI/UX Blueprint

Last updated: 2026-12-31. This is the working design brief for the product we are building:
what each screen is for, how it looks and behaves, who can use it, and what is still planned.
`Current` means the screen is wired in the Angular app; `Placeholder` means the route is kept but
the feature is not built; `Planned` means it is in the design target only.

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
| Administrator only | Create/disable staff accounts and change restaurant settings | Admin Users, Admin Settings (planned UI) | `Administrator` |

The API is the security boundary. The client role/permission matrix is for navigation and a clear
first response; every protected API call is checked again on the server.

## 3. Brand and visual identity

### 3.1 Palette and tokens
Defined in `Client/crave-district-web/src/styles.css` as Tailwind v4 theme variables.

| Token | Hex | Use | Notes |
|---|---|---|---|
| Charcoal | `#16110F` | Header/footer, primary text, dark surfaces | Warm near-black, not pure `#000` |
| Ember | `#D7352A` | Primary CTAs, active nav, overdue kitchen cards, alerts | Use white text on ember |
| Mustard | `#F5B82E` | Brand wordmark, highlights, selected chips, secondary actions | Use charcoal text on mustard — never white |
| Cream | `#FFF6E9` | Page background | Warm, reduces glare compared with white |
| White | `#FFFFFF` | Cards, inputs, elevated panels | Supports the cream/charcoal contrast |

Rules: check contrast before shipping; white on mustard is not allowed. Ember is an accent, not
a large page background. Success/neutral UI uses charcoal/cream; error and overdue states use
ember plus text or a label (never colour alone).

### 3.2 Typography
- Display/headings: **Barlow Condensed** 600–700, uppercase, tight tracking. Used for the
  wordmark, H1/H2 and big numbers on tickets.
- Body/UI: **Inter** 400/600. Forms, buttons, tables, helper text.
- Price and order totals use tabular numerals where practical. Currency is shown as `Rs. 1,234`
  (`en-PK`/`PKR`, Pakistan time zone `Asia/Karachi`).

### 3.3 Imagery and iconography
- Current stage: product cards use a mustard-to-ember gradient block as a photo placeholder;
  `src/assets/products/` and `src/assets/images/` are reserved for real product photography.
- Photography direction: warm, close, high-contrast food shots; one hero image per featured
  product; consistent crop (4:3 card, 1:1 option thumbnail).
- Icons: simple line/solid shapes in `src/assets/icons/`; the favicon lives at `public/favicon.svg`
  and is also printed on receipts.
- Motion: only the home hero and small hover lifts use motion. Everything must respect
  `prefers-reduced-motion`; the global stylesheet and `app.css` disable non-essential animation.

### 3.4 Voice and microcopy
- Short, concrete, appetising. Use “Add to cart”, “Place order”, “Create order”, “Mark ready”,
  “Print receipt”.
- Explain errors in plain language and say what to do next, for example:
  “Enter your name, an 11-digit mobile number starting 03, and an address for delivery.”
  or “Your session has expired. Sign in again.”
- Never blame the user; never show raw stack traces, status codes or exception names.
- API validation/domain messages (`detail`) can be shown directly when they are already written
  for staff (for example “Amount received is less than the total.”).

## 4. Experience principles
1. **Food first on the website.** The menu, price and next action are always visible without
   hunting. Mobile-first layouts from 360px.
2. **Speed and touch on POS and kitchen.** Tablet-first controls, 44px minimum targets, large
   totals and order numbers, minimal taps between add → create → pay.
3. **One-handed clarity on the line.** Kitchen tickets show order number, type/table, elapsed
   minutes, items/add-ons and one obvious next step. Tickets become ember-bordered at 15 minutes.
4. **Trust through server truth.** Clients never send prices; totals come from the server. Retrying
   the same order reuses an Idempotency-Key so a slow network never creates a duplicate.
5. **Every screen has four states.** Loading, empty, error and success are designed, not accidental.
6. **Accessible by default.** Keyboard paths, visible focus, semantic labels, live status regions
   and reduced-motion support are part of “done”.

## 5. Information architecture and routes

| Route | Layout | Screen / purpose | Access | Status |
|---|---|---|---|---|
| `/` | Public | Home: hero, categories, featured, about teaser | Public | Current |
| `/menu`, `/menu/:category` | Public | Searchable menu, category chips, product grid | Public | Current |
| `/product/:slug` | Public | Size (variant), extras/add-ons, live price, add to cart | Public | Current |
| `/cart` | Public | Quantity controls, line totals, subtotal, checkout link | Public | Current |
| `/checkout` | Public | Name, phone, takeaway/delivery, address, optional promo code (server validate + estimate), place order | Public | Current |
| `/track/:orderNumber?token=…` | Public | Status, discount (when applied), total, refresh | Public with tracking token | Current |
| `/about` | Public | Brand story, service modes, menu CTA | Public | Current |
| `/pos/login` | POS | Staff sign-in for POS (also used by kitchen/admin logins) | Public | Current |
| `/pos` → `/pos/billing` | POS | Default POS entry | Staff (Administrator, Manager, Cashier) | Current |
| `/pos/dashboard` | POS | Shortcut cards and current ticket summary | Staff (Administrator, Manager, Cashier) | Current |
| `/pos/billing` | POS | Product search/add on the left, ticket + payment on the right | Staff (Administrator, Manager, Cashier) | Current |
| `/pos/orders` | POS | Open order history with confirm/complete/pay/print actions | Staff (Administrator, Manager, Cashier) | Current |
| `/kitchen/login` | Kitchen | Staff sign-in with next `/kitchen/orders` | Public | Current |
| `/kitchen/orders` | Kitchen | New / Preparing / Ready columns with live SignalR refresh | Staff (Administrator, Manager, Kitchen) | Current |
| `/admin/login` | Admin | Staff sign-in with next `/admin/products` | Public | Current |
| `/admin` → `/admin/products` | Admin | Default admin entry | Admin area | Current |
| `/admin/products` | Admin | Product list, add/edit product, category quick-add | Administrator, Manager (`catalog.manage`) | Current |
| `/admin/categories` | Admin | Category list and add category | Administrator, Manager (`catalog.manage`) | Current |
| `/admin/users` | Admin | Add staff user, enable/disable user, reset a user's password (inline row form) | Administrator (`users.manage`) | Current |
| `/admin/inventory` | Admin | Stock items, stock in/out/adjustment, history | Administrator, Manager (`inventory.manage`) | Current |
| `/admin/dashboard`, `/admin/reports` | Admin | Reports summary with date range and bar lists | Administrator, Manager (`reports.view`) | Current (reports) |
| `/admin/orders` | Admin | Dedicated order management screen | Administrator, Manager | Placeholder |
| `/admin/customers` | Admin | Customer list, add customer, delete | Administrator, Manager (`admin.access`) | Current (baseline) |
| `/admin/discounts` | Admin | Promo code list, add/edit/delete, validity window, usage limit/usage | Administrator, Manager (`admin.access`) | Current (baseline) |
| `/admin/settings` | Admin | Restaurant profile, tax rate, delivery fee, receipt width | Administrator (`settings.manage`) | Current (baseline) |
| `/print/:kind/:number` | None (print) | Receipt (`receipt`) or KOT (`kot`); back, 58/80mm, print | Any signed-in staff (API enforces kind roles) | Current |
| `/account/password` | None (standalone) | Change own password (current, new, confirm); signs out every device on success | Any signed-in staff | Current (Phase 2) |
| `**` | Public | Friendly 404 with home link | Public | Current |
| `/register` | — | Explains staff accounts are created by an Administrator | Not routed | Current guidance component |

Routes not present in the earlier app and added with the target structure: `/about`,
`/pos/dashboard` and (Phase 2) `/account/password`; `/register` is not a route. All previous URLs
and titles are preserved.

## 6. Layouts

| Layout | Shell | Navigation | Footer |
|---|---|---|---|
| Public (`public-layout`) | Cream page, charcoal header/footer, sticky-feeling centered content; session menu at the right end of the header | Brand wordmark → `/`; Home, Menu, Cart; active link ember/white | Tagline + About link |
| POS (`pos-layout`) | Charcoal horizontal header with “POS” badge and session menu | Brand → `/`; Dashboard, Billing, Orders | None |
| Kitchen (`kitchen-layout`) | Charcoal horizontal header with “Kitchen” badge and session menu | Brand → `/`; Orders | None |
| Admin (`admin-layout`) | On tablet/desktop a 14rem charcoal sidebar on the left; stacks on mobile; session menu in the top bar/sidebar | Dashboard, Products, Categories, Orders, Customers, Discounts, Inventory, Reports, Users, Settings | None |
| Account | No layout chrome: standalone page with heading, form and “Back to home” | — | None |
| Print | No layout; white page, mono slip, controls hidden when printing | Back, 58mm, 80mm, Print | None |

Areas are lazy-loaded. Navigation links come from route `data.links`; each layout receives them
through component input binding. Public content is mobile-first; POS, kitchen and admin are
tablet-first and reflow down to phone widths. **Session menu** (`<app-session-menu>`) shows
**Change password** (link to `/account/password`) and **Sign out** for signed-in staff on every
layout; it renders nothing for guests or on the login screens. Sign out calls the API to revoke the
refresh token, clears the in-memory session and lands on the login of the current area.

## 7. Screen specifications

Each screen below lists **goal**, **key elements**, **actions**, **states**, and **next UX work**.

### 7.1 Storefront
| Screen | Goal and key elements | Actions | States / planned work |
|---|---|---|---|
| Home | Sell the brand and route to food. Hero with wordmark/tagline/View Menu; category pills; Featured grid; About teaser | View menu, pick category, open product, read About | Featured grid already has empty text. Planned: hero food image, deals strip, sticky mobile cart entry, richer loading skeleton |
| Menu | Find food fast. Title, search input, scrollable category chips (All + categories), product grid | Search by name, switch category, open product | No-results text via grid. Planned: sort/filter (price, size), dietary tags, debounced API search, skeleton cards, real images |
| Product details | Choose a configuration with confidence. Product name/description, Size radios, Extras checkboxes, live total on CTA | Choose size/extras, Add to cart → `/cart` | Missing product shows “Product not found” + menu link. Planned: image gallery, quantity stepper, notes, stock/unavailable state, breadcrumbs |
| Cart | Review and adjust before paying. Lines with name, variant, extras, −/+ steppers, line total, remove, subtotal, Checkout | Change quantity, remove, go to checkout/menu | Empty state links to menu. Planned: clear-cart confirmation, upsell, persistent cart badge in header. Promo codes are entered at Checkout |
| Checkout | Collect the minimum needed to fulfil a takeaway/delivery order. Name, phone, type, conditional address, subtotal, optional **Promo code** box (input + Apply, or Remove once applied; Enter applies without submitting), Place order, status line | Submit order (pay on receipt), retry after failure; apply/remove a promo code (validated on the server, estimate shows “CODE saves Rs. X. After discount: Rs. Y”, with a note that tax and delivery are added by the server) | Inline validation with message; Sending disables button; empty cart blocks form; invalid code shows the API message (`Promo code not found.`); the applied code is cleared when the cart subtotal changes. Planned: order-type cards, delivery-fee/tax preview from a quote API, address details, payment-method choice when online payment exists, autocomplete |
| Order tracking | Reassure the guest. Order number, current status, discount line when applied (`Discount (CODE): - Rs. X`), total, Refresh | Refresh status | Loading / error / value states. Planned: visual timeline (`Pending → Confirmed → Preparing → Ready → Completed`), live updates, estimated time, item summary, support contact |
| About | Humanise the restaurant. Brand story, dine-in/takeaway/delivery cards, menu CTA | View menu | Current static content. Planned: real address/hours/contact once restaurant settings exist |

Shared states: the website must never show a dead end. Loading uses a visible “Loading…” status;
empty states give the next useful link; HTTP failure offers a retry; form errors stay next to the
form. Login-required staff errors are handled inside the staff screens.

### 7.2 POS
| Screen | Goal and key elements | Actions | States / planned work |
|---|---|---|---|
| POS Dashboard | Orient the cashier. Billing and Orders shortcut cards; current ticket summary (unpaid order, items, or no open ticket) | Open Billing, open Orders | Current ticket persists because `PosStore` is root-provided. Planned: shift/open-ticket counts, cashier name, quick “resume last order” |
| Billing / Terminal | Build an order and take payment without leaving the screen. Left: search + product cards with extras checkboxes and one button per variant. Right: ticket lines, remove-one, then either table number + optional promo code + Create order or, once created, total (plus `Subtotal … | CODE saves …` when discounted) + cash input + Take cash / Paid by card / Leave unpaid | Search, tick extras, add variant, remove line, enter table (blank = takeaway), optionally enter a promo code (validated by the server when the order is created; an invalid code shows the API detail and keeps the ticket open), Create order (or **F9**), enter cash or mark card, start new, print receipt/KOT links after payment | Empty ticket says “Add products to start.”; search empty says “No products.”; disable add/remove/create while locked; busy state; status message for success/errors; last paid links. Planned: category tabs, quantity edit/void line, order notes, split payment, customer name, printer status, F2 new order / Esc close shortcuts |
| Orders / History | Recover and progress open tickets. Refresh, list with number/status/total/paid and a `CODE -Rs. X` tag when discounted; KOT link; receipt when paid; Confirm (Pending), Complete (Ready), Exact cash/Card when unpaid and not cancelled | Refresh, confirm, complete, take exact cash/card, print slips | Loading list handled by resource; error “Could not load orders. Sign in again.”; empty “No orders yet.”; action errors appear as `role="alert"`. Planned: pagination/infinite list (API is 20/page), filters by status/date/type, order detail drawer, search by number, reprint receipt after payment, saved payment result UX |

POS keyboard targets: **/** focus search, **F2** new order, **F9** create order (currently wired),
**Esc** close payment/dialog. Touch targets are at least 44px. Cash input accepts `0`; underpayment
is rejected by the API with a clear detail message.

### 7.3 Kitchen display
| Element | Behaviour |
|---|---|
| Board header | Live status (`Live` / `Not live: press Refresh`), update error message, Refresh |
| Columns | **New** (`Confirmed`), **Preparing**, **Ready** in a 3-column grid on tablet+, stacked on phone |
| Order card (`app-kitchen-order-details`) | Order number, status badge, type + table, elapsed minutes, item lines with quantity, variant, and bold add-ons. Border turns ember at ≥ 15 minutes |
| Card action | New → “Start preparing”; Preparing → “Mark ready”; Ready has no action here. One tap posts the next status |
| Real-time | `SignalRService` connects on first board subscription to `/hubs/orders`; `OrdersChanged` reloads the list; reconnect reloads; disconnect shows “Not live”; timer ticks every 30s for elapsed time |

States: initial loading shows only the live line and Refresh; error text says “Could not load
orders. Sign in again.”; empty columns simply have no cards. Action errors show in the status line
and the list reloads. Planned: sound/flash on new order, per-column counts, ticket age sorting,
bump/recall, kitchen-friendly dark mode, “unable to make item” note, printer failure hint.

### 7.4 Print slips
- `/print/receipt/:number` uses the receipt template: favicon, restaurant name/address/phone,
  receipt number, order number, date/time, type/table, item lines with unit and line totals,
  subtotal, discount row (`Discount (CODE)  -amount`) when applied, tax, delivery, total, payment
  method/tendered/change, thank-you line.
- `/print/kot/:number` uses the compact kitchen ticket: title, order number, date/time, type/table,
  item lines with variant/add-ons only.
- Toolbar: Back, 58mm, 80mm, Print. Width switches the slip between 48mm and 72mm; print hides the
  toolbar and uses zero page margin.
- Error state: “Cannot load this slip. Check that you are signed in and the order is paid.”
  (the API returns `409` when a receipt is requested for an unpaid order).
- Planned: 80mm/58mm print QA on real hardware, browser print dialog fallback copy, reprint audit.

### 7.5 Admin
All admin screens share a compact form style (inputs/selects bordered, 6px radius; buttons bordered)
and a `role="status"` message line. Save success shows “Saved.”; failures show the API detail or
“Not saved. Check the fields and your permission.”

| Screen | Elements and actions | Roles / notes | Planned |
|---|---|---|---|
| Products | Category quick-add form; product form (name, SKU, description, category, regular price, large price, Active, Featured); list with Edit. Submit adds or updates | Administrator/Manager. Product list errors say “Could not load. Sign in as a manager.” | Real product images, variant/add-on/modifier management, archive/delete, search/paging, unsaved-change guard, confirmations |
| Categories | Add category form; list of categories with slug | Administrator/Manager. New category reloads list | Reorder, rename, hide, delete rules once API exists |
| Users | Add user (email, password 10+, role: Cashier/Kitchen/Manager/Administrator); list with Disable/Enable and **Reset password** (inline row form: password input labelled `Temporary password for <email>`, Set password / Cancel; empty → `Enter a temporary password.`, success → `Saved.` and list reload) | Administrator only. Error “Only an administrator can see users.”; cannot disable self or reset own role. Disabling or resetting a password revokes the user's sessions immediately (their next request gets `401` and the login screen). The reset form's `aria-label` identifies the row; no toast is used (status line only) | Edit display name, role change UI (API exists), invite flow, audit log, last-login, confirmation before reset/disable |
| Inventory | Add stock item (name, unit, low-stock level); cards with quantity/unit + LOW STOCK flag; movement form (In/Out/Adjustment, quantity, reason); latest 5 history rows | Administrator/Manager. Missing quantity → “Enter a quantity.” | Purchase orders/suppliers, waste reasons, low-stock alerts, filter/search, unit conversions |
| Dashboard / Reports | From/To date inputs, Show; three summary cards (Sales, Paid orders, Average order); four bar lists (Daily sales, Best sellers, Categories, Payment methods) | Administrator/Manager. Date default today in Pakistan time; error mentions dates and manager sign-in | Dedicated dashboard with KPI trend, export CSV/PDF, comparison ranges, charts library optional, empty-range guidance |
| Orders | Placeholder page titled Orders | Route-guarded placeholder; order actions are available in POS → Orders | Build a dedicated admin order list/detail/status screen |
| Customers | List customers (name, phone), add customer (name, phone), delete customer; validation detail shown in the status line | Administrator/Manager via `/api/v1/admin/customers`; duplicate phone returns `400 A customer with this phone already exists.`; empty list says “No customers yet.” | Search box, edit form, order history/loyalty, confirm before delete |
| Discounts | Promo code form (code, type Percentage/Fixed amount, value, minimum order, usage limit, optional valid from/to in local time) with Add code / Update code / Cancel; list showing code, amount or %, minimum order, usage `used / limit`, validity dates, Edit and Delete; validation hints | Administrator/Manager via `/api/v1/admin/discounts`; codes are trimmed/uppercased; duplicate code and bad percentage show the API detail; Delete asks for confirmation; empty list says “No promo codes yet.” | Usage/search filters, enable/disable, bulk expiry, deal bundles; signed-in browser QA of the screen is still pending |
| Settings | Restaurant name, address, phone, tax rate (fraction), delivery fee, receipt width (mm) form; Save settings reloads the saved row | Administrator only (`settings.manage`) via `GET /api/v1/settings` + `PUT /api/v1/admin/settings`; errors show API detail | Tax as percentage input helper, logo/branding upload, open/close hours, printer selection |

### 7.6 Authentication & session
- One login component is reused at `/pos/login`, `/kitchen/login`, `/admin/login`. It shows
  “Staff Login”, email, password, Sign in, and an error alert. Failed sign-in shows the inline
  message `Sign in failed. Check your details and that the API is running.` with no toast. Success
  stores the access token in memory, sets the HttpOnly `crave_refresh` cookie (rotating, 7 days by
  default) and navigates to the area `next` path (POS defaults `/pos/billing`).
- **Session survives reload**: tokens are never written to `localStorage`/`sessionStorage`; on boot
  the app calls `POST /api/v1/auth/refresh` with the cookie and restores the staff session. While
  signed in, the access token is refreshed proactively shortly before it expires (or halfway
  through short tokens), and a `401` on any staff API call triggers one shared refresh and a retry
  of the original request, so expiry is invisible to the user.
- **Sign out**: every layout header shows a session menu while signed in — **Change password**
  (link to `/account/password`) and **Sign out**. Sign out clears the in-memory session
  immediately, calls `POST /api/v1/auth/logout` (revoking the refresh family and clearing the
  cookie), and redirects to the area login (`/pos/login`, `/kitchen/login` or `/admin/login`).
  Guarded navigation after sign-out returns to the right login; reloading stays signed out.
- **Expired/revoked session**: if refresh is rejected (expired cookie, logout elsewhere, admin
  disabled the user, password reset, role change or password change), the next API call or timer
  clears the session, shows the error toast `Your session has expired. Sign in again.` and
  navigates to the area login; it is shown once even if several requests failed together.
- **Change password** (`/account/password`, standalone screen, any signed-in staff): heading
  “Change Password”, note “Changing your password signs this account out on every device.”,
  Current password / New password / Confirm new password (with password-manager autocomplete
  hints), button `Change password` (disabled while saving, label `Saving...`), inline alert for
  validation (`Enter your current password and a new password.`, `New password and confirmation do
  not match.`) or the API detail (`Current password is incorrect.`, Identity password-policy
  text), and a “Back to home” link. On success the session is cleared, the success toast
  `Password changed. Sign in again with your new password.` appears and the user goes to
  `/pos/login` (POS-capable roles) or `/kitchen/login` (kitchen-only staff).
- `/register` is not routed: staff accounts are created by an Administrator under Admin → Users.
  The component explains this and can become a real registration screen if the API adds one.
- Planned: show/hide password, caps-lock hint, remember email, loading state on Sign in, return
  to the attempted URL, forgot-password flow (needs SMTP/API), role-change UI (Phase 6),
  confirmation before signing out on shared POS terminals.

## 8. Core user flows

### 8.1 Guest places an order
1. Home or Menu → open product → choose size/extras → **Add to cart**. Cart lines persist in
   `localStorage` (`crave-cart`) as ids/quantities only; prices are recomputed from the catalogue.
2. Cart → review/adjust → **Checkout**.
3. Enter name, phone (`^03\d{9}$`), takeaway/delivery, and address for delivery. Optionally type a
   promo code and press **Apply** (or Enter): the server validates it and the box shows the
   estimated saving; **Remove** clears it, and changing the cart drops the applied code.
   → **Place order**.
4. While sending, the button is disabled and status reads “Sending…”. The payload is built with
   product/variant/add-on ids and quantities plus the applied promo code; no price is sent, and the
   server re-validates the code and recalculates the total.
5. **Success:** cart clears, navigates to `/track/{number}?token=…`. **Failure:** error detail or
   generic retry message appears, cart is kept, and retrying the identical payload reuses the same
   Idempotency-Key. Changing the form or cart generates a new key.

### 8.2 Cashier completes a counter sale
1. Sign in at `/pos/login` (or finish another area login and return to POS through the guard/login).
2. Dashboard → Billing. Search products, tick extras, tap a variant button to add a line.
3. Optional table number (blank = takeaway) and optional promo code. Create order (button or
   **F9**). The ticket locks while busy; the API validates the code and returns number, subtotal,
   discount and server total (an invalid code returns the detail and no order is created).
4. Enter cash received → **Take cash**, or **Paid by card** (tendered is ignored for card).
   Underpayment is rejected with the API detail; the order stays unpaid and editable via Orders.
   When a discount was applied the payment panel shows the subtotal and saving above the total.
5. On success the ticket resets, the paid number is remembered for the session, and “Print receipt”
   / “Print kitchen ticket” links appear. Payment retry is safe: paying an already-paid order
   returns the original change, so no double charge is recorded.
6. Unpaid orders can be progressed from `/pos/orders` (Pending → Confirm; Ready → Complete;
   take Exact cash/Card; KOT link always, receipt when paid).

### 8.3 Kitchen moves a ticket
1. Sign in at `/kitchen/login` → `/kitchen/orders`; the SignalR connection opens.
2. New ticket appears under **New**; elapsed time counts from `createdAt`; ≥15 min turns the card
   border ember.
3. **Start preparing** posts `Preparing`; card moves to the Preparing column on reload.
4. **Mark ready** posts `Ready`; Ready is the final kitchen step (cashier/manager completes later).

### 8.4 Manager updates the menu / stock / staff
- Products/Categories: add or edit; a category created from either screen reloads category lists.
  Product prices are sent as form values and saved by the API; the public catalogue picks them up
  on next app load.
- Inventory: create item at quantity 0, then Stock in/Out/Adjustment with reason; history shows the
  newest movements; `LOW STOCK` appears when quantity ≤ reorder level.
- Users (Administrator): add a user with a valid role and 10+ character password; Disable/Enable
  toggles the account. Disabling or resetting a password revokes the user's sessions immediately
  (old access and refresh tokens return `401`; re-enabling still requires a fresh sign-in). The
  Administrator cannot disable their own account, and role changes are API-only until Phase 6.

## 9. Components, state and feedback patterns

### 9.1 Shared UI inventory
| Area | Current | Planned |
|---|---|---|
| Loaders | `shared/ui/loaders/loading-state.ts` (text “Loading…”) | Skeleton cards for menu/product, table row skeletons, POS product skeleton |
| Notifications | Toast queue in `NotificationService` rendered by app shell (`role="alert"` for errors, auto-dismiss, Dismiss button); used for session expiry (`Your session has expired. Sign in again.`), change-password success, 403/offline/5xx | Success toasts for admin saves/POS actions instead of inline-only messages, optional undo |
| Session menu | `shared/ui/session-menu/session-menu.ts` in all four layouts: Change password link + Sign out button for signed-in staff; nothing for guests | Dropdown with user email/role, sign-out confirmation on shared terminals |
| Badges | Kitchen `app-preparation-status` (New = mustard/charcoal, Preparing = ember/white, Ready = charcoal/cream) | Shared `shared/ui/badges` status + payment badges for POS/admin lists |
| Buttons, inputs, modals, tables, pagination, dropdowns | `shared/ui/*` folders reserved; current screens use Tailwind-styled native elements and compact admin styles | Build shared primitives as a second admin/POS screen needs the same control; standardize focus, disabled, error and loading |
| Pipes, directives, validators, utilities | `phoneValidator`, brand, navigation types, placeholder page, loading state | Currency pipe, date/time pipe, click-outside/autofocus directives, permission directive (`*appCan`) once more screens exist |

### 9.2 Feedback rules
- **Loading:** resource/form-specific. Global slim mustard bar at the top (from `LoadingService`)
  shows any in-flight HTTP request; it pulses and stops animating under reduced motion.
- **Empty:** always says what is missing and offers the next action (e.g., empty cart → menu link).
- **Error:** inline near the cause when a form/screen can explain it; global toast for session
  expiry (`Your session has expired. Sign in again.`), 403, offline and 5xx. Validation `400/409`
  from the API stays inline where the form shows it; no duplicate toast is raised by the error
  interceptor, and login/refresh/logout failures are never toasted (they stay inline/silent).
- **Success:** “Saved.” for admin mutations; cleared ticket + status with change for POS payment;
  navigation to tracking for guest checkout.
- **No double submission:** checkout and POS buttons disable while sending; order endpoints rely
  on Idempotency-Key; checklist/radio inputs are disabled while a POS ticket is locked.

### 9.3 Forms
- Visible labels above controls (not placeholder-only). Required fields marked or explained by
  the validation message. Use the correct input type (`tel`, `email`, `number`, `search`, `date`).
- Inline validation on submit with a summary message in `role="status"`/`role="alert"`.
- Do not clear a failed form; keep the user’s input so they can correct it.
- Destructive or irreversible actions need a confirmation step once implemented (void, refund,
  disable user from self, delete category/product).

## 10. Interaction, keyboard and responsive rules

| Area | Breakpoints / layout behaviour | Keyboard / touch |
|---|---|---|
| Public | Mobile-first at 360px; single column; grid `sm:grid-cols-2 lg:grid-cols-3`; hero type scales `text-6xl md:text-8xl` | Native tab order; 44px minimum for stepper buttons (`size-11` = 44px); search input full width |
| POS | Stacked on phone; from `lg` a 1fr + 24rem billing split; product buttons wrap | **F9** creates order from Billing (existing); planned **/** search, **F2** new order, **Esc** close |
| Kitchen | 1 column on phone, 3 columns from `md`; cards full column width | Card action buttons full-width with 44px+ height (`p-4`); no drag-and-drop dependency |
| Admin | Sidebar becomes top bar below `md`; forms wrap with `flex-wrap` | Native controls in DOM order; planned skip link and table keyboard navigation |
| Print | Receipt 48mm (58mm paper) or 72mm (80mm paper) centered on screen; `.controls` hidden in print | Print dialog via button; Back via browser history |

Motion budget: transform/opacity only, short durations (hover lift on product cards and POS
dashboard cards). `motion-reduce:transform-none` on hover lifts and global reduced-motion rules.
No autoplay carousels or looping background video. Target budget: initial compressed JS under
~150 kB for the public landing path (current main bundle includes the shared shell/admin lazy
machinery; measure after real images are added).

## 11. Accessibility target (WCAG 2.2 AA)
- Landmarks: `<header>`, `<nav aria-label="Main">`, `<main>`, `<footer>` per layout; one `<h1>` per
  page; headings in order.
- Focus: `:focus-visible` uses a 2px mustard outline with offset globally. Focus must never be
  hidden by sticky elements; modals must trap/restore focus once built.
- Colour: body charcoal on cream; buttons white on ember; mustard surfaces always charcoal text.
  Never use colour as the only status signal (kitchen low-stock/overdue includes text/label).
- Forms: programmatic labels for every control. Icon-only controls (`-` remove in POS, steppers,
  dismiss) have accessible names. Errors are announced (`role="status"` / `role="alert"`).
- Live regions: kitchen “Live / Not live” and update messages, POS status, checkout message,
  tracking loading, and toast host all use live/alert roles.
- Touch targets: at least 44×44 CSS px for POS/kitchen actions and mobile steppers.
- Motion: respect `prefers-reduced-motion`; the home hero should offer a static composition.
- Zoom/reflow: usable at 200% zoom and 320px width without horizontal page scroll (data tables may
  scroll inside a labelled region).

## 12. Data shown in the UI and where it comes from
| UI data | Source | Notes |
|---|---|---|
| Categories/products/variants/addons | `GET /api/v1/categories`, `GET /api/v1/products?pageSize=100` loaded by `CatalogApi` at startup | Fallback category list exists if the API is unreachable; products stay empty and console explains the error |
| Cart | `localStorage` ids + server catalogue prices | Cart validates stored lines on load; clears on successful order |
| Order placement | `POST /api/v1/orders` with `Idempotency-Key` | Client never sends prices |
| Tracking | `GET /api/v1/tracking/{number}?token=` | Token comes from route query; refresh triggers refetch |
| POS create/pay | `POST /api/v1/pos/orders`, `POST /api/v1/pos/orders/{number}/payment` | `PosStore` holds ticket (including optional promo code) in memory |
| Promo code preview | `POST /api/v1/discounts/validate` via `DiscountApi` | Public; never consumes the code; checkout and POS show the estimate |
| Admin discounts | `GET/POST/PUT/DELETE /api/v1/admin/discounts` | Administrator/Manager; validity dates converted between UTC and local `datetime-local` |
| Open orders | `GET /api/v1/orders`, `POST /api/v1/orders/{number}/status/{next}` | API returns 20 per page; POS list currently shows that page |
| Kitchen board | `GET /api/v1/kitchen/orders` + `/hubs/orders` `OrdersChanged` | Reloads on event, reconnect and Refresh |
| Print slips | `GET /api/v1/print/{receipt|kot}/{number}` | Receipt requires paid order (`409` otherwise) |
| Reports | `GET /api/v1/reports/summary?from=&to=` | Max 93-day inclusive range, Pakistan time |
| Admin products/categories/users/inventory | `/api/v1/admin/*`, `/api/v1/categories` | Errors mapped to inline message or API detail |
| Sign in / restore session / sign out | `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` | Refresh token lives only in the HttpOnly `crave_refresh` cookie; access token only in memory |
| Change own password | `POST /api/v1/auth/change-password` | Revokes every session and clears the cookie on success; server detail shown inline on failure |
| Admin reset user password | `POST /api/v1/admin/users/{id}/reset-password` | Inline row form on Admin → Users; revokes that user's sessions immediately |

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
1. Catalog imagery/upload UI; product, variant, modifier and category editing beyond add category.
2. Deals UI, order notes, delivery-fee/tax quote before placing an order, stacked/multiple discounts.
3. Tracking timeline + live updates; item summary on tracking.
4. POS pagination/filter/search, quantity editing, split payments, refunds/voids, customer on ticket.
5. Kitchen sound/alerting, counts, sorting, bump/recall, dark kitchen display.
6. Admin Orders and Roles screens; role-change UI for staff (API exists); forgot-password flow (needs SMTP); signed-in browser QA of Admin Discounts. Done in Phase 2: session menu (change password + sign out), change-password screen, admin reset-password row form, session-restore/expiry UX (browser-verified, see `TESTING.md` "Phase 2 browser QA").
7. Shared `shared/ui` primitive library and a documented component gallery/visual tests.
8. Dark theme tokens and toggle (service hooks exist; palette overrides are not designed yet).
9. Automated Angular unit/component/e2e tests and accessibility automation.
10. Final 58mm/80mm printer and real-device QA.

## 14. Design QA checklist (use before calling a screen done)
- [ ] Purpose obvious in the first screen; primary action stands out in ember.
- [ ] Loading, empty, error and success states all exist and are reachable.
- [ ] Works at 360px, 768px, 1280px; no unintended horizontal scroll; touch targets ≥ 44px.
- [ ] Keyboard-only path works; focus ring visible; labels/ARIA names present.
- [ ] Colours meet contrast; no white on mustard; status never conveyed by colour alone.
- [ ] Reduced-motion preference disables non-essential motion.
- [ ] Errors are actionable and do not clear the user’s input.
- [ ] Prices/totals are server-calculated; retry does not duplicate orders or payments.
- [ ] Copy matches the voice in section 3.4; currency `Rs.`, dates in Pakistan time.
- [ ] Screen is linked from navigation or a relevant flow and has a page title.
- [ ] Build passes and this blueprint/roadmap status is updated.
