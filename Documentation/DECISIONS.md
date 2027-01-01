# Decisions
1. One Angular app with lazy feature areas and separate public/staff layouts, keeping the existing URLs.
2. Application services per use case with focused repository ports in `Application/Abstractions/Repositories`.
   No MediatR. Infrastructure provides a small `GenericRepository<T>` base (`GetByIdAsync`, `Add`,
   `Remove`) plus specific repositories for query logic; the generic base is not exposed to Application.
3. Guest checkout in version 1.
4. Tracking needs a secret token, because order numbers can be guessed.
5. Refresh token in an HttpOnly cookie, nothing sensitive in localStorage (planned; the current login
   returns only a 30-minute JWT access token).
6. ASP.NET Core 10, EF Core 10, Angular 22.
7. Preserve existing frontend routes, API URLs and response shapes, plus existing database table
   names. New planned entities use singular table names mapped now but not exposed through endpoints
   until their feature phase.
8. Keep EF Core migrations under `Infrastructure/Persistence/Migrations` and apply them with the API
   as startup project from `Server`.
9. Organise the Angular client by the target feature tree: `core/{auth,guards,interceptors,realtime,
   configuration,services}`, four area layouts, feature folders (`storefront`, `catalog`, `orders`,
   `pos`, `kitchen`, `billing`, `reports`, `admin`, `authentication`) and shared UI/utility folders.
   Reserved folders carry `.gitkeep`; built screens live in their owning feature folder.
10. Keep authentication state in signals (`AuthStore`) with the JWT only in memory; interceptors
    handle bearer attachment, global loading and HTTP failure toasts. Area routes use role and
    permission guards for UX while the API remains the security boundary.
11. Use `httpResource` for GET screen state, `CatalogApi` for the app-initialized catalogue,
    component-scoped `OrderStore` for checkout placement, root `PosStore` for a persistent counter
    ticket, and `SignalRService` for the single order-hub connection. Environment files and
    `app-config.ts` hold base URLs and limits; no hosts or storage keys are hard-coded in features.
12. Keep existing URLs during UI restructuring; `/about` and `/pos/dashboard` are additive. Split
    `/print/:kind/:number` into `PrintSlip` + `ReceiptSlip`/`KotSlip`, and split admin products and
    categories into separate routed screens while keeping category quick-add on Products.
13. Bind `environment.ts` and `environment.prod.ts` to the absolute API origin
    `https://localhost:7100` and allow the Angular dev origin through a configurable `Frontend` CORS
    policy (`Cors:AllowedOrigins`, credentials allowed) instead of relying on a dev proxy.
    `proxy.conf.json` remains as a fallback when both environment URLs are set to `''`.
14. Store restaurant profile, tax rate, delivery fee and receipt width as a single
    `RestaurantSetting` row. Until that row exists, reads fall back to `Restaurant:*`/`Orders:*`
    configuration and width 80. New orders price from the current settings and receipts read the
    same row; existing orders keep their stored totals. `TaxRate` is a fraction (0.16 = 16%).
15. Expose planned schema through small vertical slices rather than leaving placeholders: Customers
    (CRUD/search), Discounts (admin CRUD + public validation) and Billing (read-only bill by order
    number). Payment writes stay in the POS payment endpoint and receipt/KOT rendering stays in
    `PrintController`. `ProductImage`, modifiers and `KitchenTicket` stay schema-ready without
    endpoints.
16. Store an applied discount as a snapshot on the order (`Orders.DiscountCode`,
    `Orders.DiscountAmount` through `Order.ApplyDiscount`), not as a link to the `Discount` row.
    One code per order; the amount is calculated from the server-side subtotal, taken off before
    tax, and the delivery fee is never discounted; `Total = Subtotal - DiscountAmount + Tax +
    DeliveryFee`. `OrderService` validates the code through `IDiscountService.ValidateAsync`
    before saving, and counts usage with `RedeemAsync` only after `TryAddAsync` succeeds, so a
    repeated idempotency key returns the existing order without consuming the code twice and the
    public validate endpoint never consumes it. Admin discount dates are mapped as UTC (`Z`) so
    the Angular admin screen can convert to and from local `datetime-local` values while the API
    still compares against UTC. Known limitation accepted for now: redemption is a plain increment
    without a rowversion/conditional update on `Discount`, so concurrent distinct orders near a
    usage limit can over-redeem by the number of simultaneous requests; sequential orders stop at
    the limit. Fix with a conditional `UPDATE ... WHERE TimesUsed < UsageLimit` and an atomic
    order+redemption transaction when concurrent counters matter.
17. Phase 1 quality gates: use Angular's `@angular/build:unit-test` builder with Vitest and
    happy-dom (co-located `*.spec.ts`, specs excluded from `tsconfig.app.json`); coverage is
    reported (v8, baseline statements 35.67%) but not gated yet. `AuthStore` stays in-memory until
    Phase 2 adds refresh tokens, so a page reload deliberately asks staff to sign in again. Backend
    access-control tests mint HS256 tokens with a fixed test-only key (`ApiFactory.JwtKey`, all
    zero bytes) and `JsonWebTokenHandler` so RBAC can be tested without SQL or seeding. `verify.ps1`
    is the single local gate (`-warnaserror`, NuGet audit, EF pending-model check, client tests and
    build); `.github/workflows/ci.yml` mirrors it in backend (.NET 10) and frontend (Node 26) jobs.

## Risks
- Scope is large for one developer: finish one phase before the next.
- Printer behaviour differs by driver: test on real hardware early.
- Animation and large images can slow phones: set a performance budget.
- Angular 22 needs Node.js 22.22.3+, 24.15+ or 26 and TypeScript 6.
