# Decisions
1. One Angular app with lazy feature areas and separate public/staff layouts, keeping the existing URLs.
2. Application services per use case with focused repository ports in `Application/Abstractions/Repositories`.
   No MediatR. Infrastructure provides a small `GenericRepository<T>` base (`GetByIdAsync`, `Add`,
   `Remove`) plus specific repositories for query logic; the generic base is not exposed to Application.
3. Guest checkout in version 1.
4. Tracking needs a secret token, because order numbers can be guessed.
5. Refresh token in an HttpOnly cookie, nothing sensitive in localStorage (implemented in Phase 2:
   `POST /auth/login` still returns only `{ accessToken }` — a 30-minute JWT — and sets the rotating
   `crave_refresh` cookie described in decision 18; see the Security section of `ARCHITECTURE.md`).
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
    reported (v8, baseline statements 35.67% in Phase 1; 48.52% after Phase 2) but not gated yet.
    In Phase 1 `AuthStore` stayed in-memory only (a page reload asked staff to sign in again);
    Phase 2 keeps tokens in memory but restores the session through the HttpOnly refresh cookie.
    Backend access-control tests mint HS256 tokens with a fixed test-only key (`ApiFactory.JwtKey`,
    all zero bytes) and `JsonWebTokenHandler` so RBAC can be tested without SQL or seeding.
    `verify.ps1` is the single local gate (`-warnaserror`, NuGet audit, EF pending-model check,
    client tests and build); `.github/workflows/ci.yml` mirrors it in backend (.NET 10) and
    frontend (Node 26) jobs; CI run `53252066983` on `e556c6f` confirmed both jobs green.
18. Phase 2 session & access security (implemented 2027-01-02):
    - **Refresh token format and storage**: `POST /auth/login` and every successful refresh issue a
      64-byte random token (86-char base64url) in the `crave_refresh` cookie. Only its SHA-256 hash
      (64-char lowercase hex) is stored in `RefreshToken.TokenHash` (unique); raw tokens are never
      persisted. Each row carries `UserId` (FK cascade), `FamilyId`, `CreatedAt`, `ExpiresAt`,
      `RevokedAt?`, `ReplacedByTokenHash?`, `SecurityStamp`, `DeviceInfo?` (max 200, from the
      User-Agent) and `RowVersion` (`timestamp`).
    - **Cookie**: `HttpOnly`, `Secure`, `SameSite=None`, `Path=/api/v1/auth`, `IsEssential`, expiry
      matching the refresh lifetime. This is required because the Angular dev app on
      `http://localhost:4200` calls `https://localhost:7100` cross-origin with credentials
      (`withCredentials` on auth calls + `AllowCredentials` CORS). Logout/expiry deletes it with an
      empty value and a UnixEpoch expiry. Trade-off: `SameSite=None` relies on the API being HTTPS
      only; production deployment keeps HTTPS and a same-origin proxy for `/api`.
    - **Rotation and reuse**: every refresh revokes the presented row, stores its hash in
      `ReplacedByTokenHash` and inserts a new row in the same family. Presenting an already-revoked
      token returns `401`; a revoked token still present in the table triggers revoking the whole
      family (`RevokedAt` on all family rows). Strict reuse detection (revoking the family even if
      the old token was replayed by an attacker) is accepted over the small risk of a malicious
      replay logging the legitimate session out.
    - **Immediate revocation via security stamp**: access JWTs carry `sub` (user id), `jti` (random
      Guid for uniqueness), `stamp` (Identity security stamp) and the role claim. JWT bearer
      validation uses `MapInboundClaims = false`, so `sub` stays `sub`; `OnTokenValidated` resolves
      `IIdentityService` and fails authentication with `"The session is no longer valid. Sign in
      again."` when the user is missing, locked out/disabled, or the stamp no longer matches.
      Tokens without a `stamp` claim are skipped by that check so hand-minted test JWTs in
      `AuthAccessTests` keep working. Logout, change-password, admin reset-password, role change and
      disable/enable call `RevokeAllForUserAsync`; disabling sets `LockoutEnd = DateTimeOffset.MaxValue`
      and refreshes the stamp. Re-enabling clears lockout but does not revive old tokens because the
      stamp changed. Role changes go through `POST /admin/users/{id}/role` only (no UI until Phase 6)
      and cannot change the caller's own role.
    - **Lifetimes**: `Auth:AccessTokenMinutes` (default 30) and `Auth:RefreshTokenDays` (default 7)
      are strict options read by `AuthTokenSettings`; tests can shorten the access lifetime
      (for example `Auth__AccessTokenMinutes=0.2` in the browser QA run).
    - **Client flow**: `AuthService.restore()` runs as an app initializer and exchanges the cookie
      for an access token on reload; a proactive timer refreshes before expiry
      (`lead = min(60 s, floor(remaining / 2))`, minimum delay 1 s, so short-lived tokens do not
      spin), treats 401/403 from refresh as session expiry and transient failures as retry-in-30 s.
      The auth interceptor refreshes-and-retries once on a 401, shares one in-flight refresh across
      concurrent 401s, ends the session when refresh or the retry is rejected, and keeps the
      session when refresh fails transiently. `error.interceptor` stays silent for the auth
      endpoints (login/refresh/logout) and toasts only 403/network/5xx. Login/refresh/logout
      failures stay inline on their screens (the change-password screen shows the server detail;
      admin reset-password uses an inline per-row form).
    - **Rate limits**: `login` stays 5/min/IP fixed window; a new `auth` policy (30/min/IP) covers
      `POST /auth/refresh` and `POST /auth/logout`.

## Risks
- Scope is large for one developer: finish one phase before the next.
- Printer behaviour differs by driver: test on real hardware early.
- Animation and large images can slow phones: set a performance budget.
- Angular 22 needs Node.js 22.22.3+, 24.15+ or 26 and TypeScript 6.
