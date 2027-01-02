# Roadmap

Last updated: 2027-01-01. Each phase ends with a passing build, tests where they exist, and updated
documents. Status values: **Done** (verified), **In progress** (usable baseline exists, scope
below is still open), **Planned** (not started).

This roadmap covers the whole product: Angular client in `Client/crave-district-web`, ASP.NET Core
API in `Server`, and the SQL Server database. The screen-level brief is in `UI_UX_BLUEPRINT.md`;
the client implementation is described in `FRONTEND_ARCHITECTURE.md`. The detailed execution plan
that maps every open item below to a numbered phase with tasks and acceptance criteria is
`COMPLETION_PLAN.md` (14 phases, from quality gates to the `v1.0.0` release).

## Current baseline (2027-01-01)

| Layer | What exists now | Evidence |
|---|---|---|
| Backend | .NET 10 Clean Architecture solution, 4 source + 4 test projects, EF Core `InitialCreate` + `AddOrderDiscount` applied, JWT staff auth with 4 roles, catalogue, online/POS orders with server-side discount validation/application and usage counting, idempotency, payments, status workflow, kitchen, printing, reports, admin products/categories/users/inventory, SignalR hub, Swagger, CORS, settings/customers/discounts/billing endpoints | `verify.ps1` green end-to-end (109 s); `dotnet build -warnaserror` 0 warnings/0 errors; 142/142 tests (Domain 14, Application 30, Infrastructure 5, API integration 93, incl. 80 auth/RBAC/validation cases); NuGet audit clean; `has-pending-model-changes` clean; CLI API stopped, port 7100 free |
| Client | Angular 22 standalone app with the target feature/core/layout/shared structure, 4 layouts, all previous URLs, storefront connected to the API (checkout promo code validated on the server), POS (promo code on the ticket, discount on payment/history), kitchen with SignalR, receipt/KOT slips with discount row, admin products/categories/users/inventory/customers/discounts/settings/reports, role-aware route guards, global toasts/loading bar; environment files bound to `https://localhost:7100` | `npm run test:ci` 62/62 tests in 8 spec files (Vitest + happy-dom; coverage baseline statements 35.67%); `npm run build` zero warnings; checkout promo, Admin Discounts, POS promo/payment/receipt and role redirects verified in a signed-in browser (Phase 1 QA); `verify.ps1` + `.github/workflows/ci.yml` added (first GitHub run: frontend job passed; backend job failed only on the EF step's missing runner user-secret, fixed and re-verified on the next push) |
| Database | 25 application/identity tables + migration history; clean seeded state (11 categories, 1 product with 2 variants/3 add-ons, 1 admin user, 4 roles, no discounts/stock/customers/settings; one locally placed unpaid website order in this dev database) | Applied `20261231092459_InitialCreate` and `20270101095707_AddOrderDiscount` (`Orders.DiscountCode nvarchar(40) null`, `Orders.DiscountAmount decimal(18,2) default 0`); no pending model changes |
| Planned entities | `Customer`, `Discount` and `RestaurantSetting` have repositories/services/controllers and admin UI; `ProductImage`, `ModifierGroup`, `ModifierOption`, `OrderItemModifier`, `KitchenTicket` remain schema-ready with no use cases or UI | Domain/EF mapping + tables exist; remaining feature folders are reserved |

## Phase plan

| Phase | Scope | Status | Done when / what remains |
|---|---|---|---|
| 1. Foundation and design system | Angular workspace, Tailwind v4 tokens (Charcoal/Ember/Mustard/Cream, Barlow Condensed + Inter), 4 area layouts, route map, brand wordmark, shared UI foundations | **In progress** | `ng build` passes and layouts are responsive — done. Open: shared `shared/ui/buttons|inputs|modals|tables|pagination|dropdowns|badges` primitives, product/brand image assets, visual QA at 360/768/1280, optional dark tokens |
| 2. Public storefront | Home, menu/search/categories, product options, cart, checkout (with promo code), order tracking, about | **In progress** | All named screens are routed and connected to the live API; checkout validates and applies promo codes on the server and tracking shows the discount. Open: real product imagery, filter/sort, quantity on product page, delivery/tax quote before placing, visual tracking timeline + live status, loading skeletons and richer empty states |
| 3. Backend foundation | Solution split, EF Core model + migration, seeding, Identity/JWT, catalogue read endpoints, admin product/category endpoints | **Done** | Build/tests/migration verified; clean seeded database. Roles are the source of truth for both API and client guards |
| 4. Ordering, pricing and tracking | Server-side pricing, online order placement with Idempotency-Key, tracking token, order status history, tax/delivery rules | **Done (baseline)** | Order totals recomputed from Product/Variant/Addon data; retry returns the same order; tracking returns only with the token. Open: live tracking updates, quote endpoint, customer accounts |
| 5. POS | Dashboard, terminal + ticket, table/takeaway, optional promo code, cash/card payment, order history with discount tag, reprint links | **Done (baseline)** | Cashier completes an order, retries safely, takes payment without double charging; counter orders accept a promo code that is validated on the server and shown on payment/history/receipt. Open: edit quantity/void line, split payments, customer on ticket, pagination/filter, offline-safe queue, printer status (POS promo UI browser-verified in Phase 1 QA) |
| 6. Kitchen display | New/Preparing/Ready board, elapsed time, 15-minute highlight, status actions, SignalR refresh/reconnect | **Done (baseline)** | Status changes appear live and survive refresh; board recovers after reconnect. Open: ticket age sorting, column counts, new-order sound/flash, bump/recall, kitchen theming |
| 7. Receipt and KOT printing | Print routes outside layouts, receipt and KOT templates, 58/80mm width switch, print CSS | **In progress** | Slips render from API data and are verified by endpoint checks. Real 58mm/80mm printer testing, paper/logo tuning and reprint audit remain |
| 8. Administration | Products, categories, users, inventory, customers, discounts, settings, Orders placeholder; planned modals, modifiers, roles | **In progress** | Working forms for products, category add, users, inventory, customers, discounts (list/add/edit/delete with local↔UTC validity dates), settings (restaurant profile, tax, delivery fee, receipt width), reports summary; discount redemption now applies at checkout and POS. Open: admin Orders screen, product images/uploads, variants/modifiers, password reset, audit log, logout/refresh-token UX, concurrent-safe redemption (Admin Discounts signed-in browser check done in Phase 1 QA) |
| 9. Reports | Date-range summary, three KPI cards, four bar lists, empty-range text | **Done (baseline)** | Figures match database totals (backend tests + live checks). Open: exports, dedicated dashboard visuals, comparisons, scheduled reports |
| 10. Hardening and release | Security, performance, accessibility, responsive QA, printer/device tests, deployment | **In progress** | Done in Phase 1: Angular unit-test baseline (62 tests), `verify.ps1` quality gate, CI workflow, baseline auth/RBAC integration tests, signed-in QA of Admin Discounts/POS promo/role redirects. Open (see `TESTING.md` "Must be fixed before real use" and `COMPLETION_PLAN.md`): refresh tokens/logout/revocation, production secrets/HTTPS/proxy, hash tracking tokens, rate-limit review, real SQL Server integration tests, browser E2E/visual tests, accessibility audit, Lighthouse budget, backup/restore drill, fresh-machine `setup.ps1` → `start.ps1` → `smoke-test.ps1` |
| 11. Client quality and testing | Shared UI kit, state coverage, automated tests, documentation upkeep | **In progress** | Done in Phase 1: Angular unit tests for stores/guards/receipt/validators/kitchen status (8 spec files, 62 tests) and CI build/test pipeline (`ci.yml`, `verify.ps1`). Open: component tests for checkout/printing/kitchen board, Playwright (or equivalent) smoke flows for guest/POS/kitchen/admin, visual regression, higher unit coverage |

## Recommended order from here

The authoritative execution order is the 14-phase plan in `COMPLETION_PLAN.md`; the older summary
below is kept for historical context.

1. **Stabilise and verify the restructured client on real screens** — run through all routes in a
   browser with the API, confirm role redirects (Administrator all areas; Cashier POS; Kitchen
   board; Manager no Users/Settings), print slips, and the SignalR reconnect path. Add Angular
   tests around cart math, checkout idempotency, auth token parsing and guards.
2. **Finish the day-one admin gaps** — Admin Orders (list/detail/status), product image handling,
   logout controls, and a signed-in browser check of Admin Discounts. Customers, Discounts and
   Settings are already wired to the API; promo codes already apply to order totals.
3. **Finish the public experience** — product imagery, tracking timeline, quote support
   (delivery fee/tax preview before placing), and skeleton/empty/error polish.
4. **Kitchen and POS hardening** — counts, sound alerts, edit/void/split payment, printer QA on
   actual 58mm/80mm paper.
5. **Release hardening** — refresh-token session, production hosting/secrets, observability,
   backup/restore, accessibility and performance audits.

## Working definition of done for every phase
- The relevant screen states (loading, empty, error, success) are implemented and keyboard reachable.
- URLs and API response shapes already in use keep working; new routes/links are added to
  `UI_UX_BLUEPRINT.md`, `FRONTEND_ARCHITECTURE.md` and `API_CONTRACT.md` as appropriate.
- `dotnet build Server/CraveDistrict.sln`, `dotnet test Server/CraveDistrict.sln` (when backend
  changed) and `npm run build` (in `Client/crave-district-web`) pass.
- Any schema change ships as a new EF migration under `Persistence/Migrations` with no pending
  model changes, and `PROJECT_STATUS.md`/`CHANGELOG.md` record what was verified.
- Screens meet the accessibility/responsive rules in `UI_UX_BLUEPRINT.md`.
