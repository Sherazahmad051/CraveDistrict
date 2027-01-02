# Completion Plan — from today's baseline to 10/10

Created: 2027-01-01. Baseline: commit `a7e9eb2` (discount codes end-to-end).
This document is the execution plan for finishing Crave District. It is intentionally exhaustive:
every open item from `PROJECT_STATUS.md`, `PROJECT_ROADMAP.md`, `TESTING.md`,
`UI_UX_BLUEPRINT.md` section 13, `FRONTEND_ARCHITECTURE.md` section 10, `API_CONTRACT.md`
"Planned work", `ARCHITECTURE.md` and `DECISIONS.md` is mapped to a phase below.

How to use it:
- Execute phases in numeric order unless a dependency says otherwise. One phase = one or more
  focused sessions; finish and verify a phase before starting the next.
- At the end of every phase update the phase status table, `PROJECT_STATUS.md`, `CHANGELOG.md`,
  the relevant contract/architecture docs and this file's progress tracker, then commit and push.
- A phase is only **Done** when its acceptance criteria are verified with real output (build/test/
  browse/API evidence). Never mark partial work as done; put the phase **In progress** and list what
  remains.
- Preserve the standing rules: existing URLs and API response shapes keep working (additive fields
  only), the server is the only source of prices/discounts/totals, order lines store snapshots,
  schema changes ship as a new EF Core migration with no pending model changes, local secrets stay
  in user-secrets and are never printed or committed, and docs are updated with every milestone.

## 1. Why 10/10 is achievable

The hard part of the product already exists and is verified:

- Clean Architecture backend (.NET 10, 4 source + 4 test projects), 62 passing tests, 0 build
  warnings, EF Core `InitialCreate` + `AddOrderDiscount` applied, no vulnerable NuGet packages.
- Angular 22 standalone client with four layouts, all original routes, website checkout with
  server-validated promo codes, POS, kitchen board with SignalR, print slips, admin products /
  categories / users / inventory / customers / discounts / settings / reports, role and permission
  guards, global loading and toast infrastructure.
- Production-ish foundations already in place: ProblemDetails error handling, idempotency keys,
  rate limits, user-secrets, CORS policy, Swagger, clean seeded database, setup/start/smoke scripts.

What is missing is breadth and hardening: there are still placeholders, schema-ready entities with
no use cases, known security/data-integrity limitations, no automated client tests, no CI, no
production deployment path, and a long list of documented UX/polish items. This plan closes all of
them.

Progress note (2027-01-01): **Phase 1 is done** — Angular unit tests (62), 80 new auth/RBAC/validation
integration tests (142 backend tests total), root `verify.ps1` (green) and `.github/workflows/ci.yml`
now exist (run `53252066983` on `e556c6f`: both jobs green), and the signed-in admin discounts / POS
promo QA passed.

Progress note (2027-01-02): **Phase 2 is done** — refresh tokens (hashed, rotating, family reuse
revocation) in an HttpOnly cookie, `POST /auth/refresh`, `/auth/logout`, `/auth/change-password`,
admin reset-password and role endpoints, immediate session revocation through the security stamp,
Angular session restore / single-flight refresh-and-retry / session menu / change-password /
admin reset-password UI. Backend 167 tests, client 99 tests in 12 spec files; live API QA 78/78 and
browser QA passed; `verify.ps1` green in 111 s; database back to baseline. The baseline description
above is kept as written; see section 8 for per-phase status.

Phase 3 starts from this state (data integrity, concurrency & privacy); the next progress note
will be added when it is verified and committed.

## 2. Release gates — what "10/10" means

A release candidate passes only when **all** of these are true:

1. **No placeholders, no dead schema**: `PlaceholderPage` and every `.gitkeep` reserved folder are
   gone or hold real code; `ProductImage`, `ModifierGroup`, `ModifierOption`,
   `OrderItemModifier`, `KitchenTicket`, `Customer.UserId` are used by real flows.
2. **Every documented backlog item is done or explicitly signed off as out of scope** (see external
   dependencies in section 7).
3. **Backend**: `dotnet build` 0 warnings/0 errors; all unit + integration tests pass; real SQL
   Server integration suite passes in CI; `dotnet ef migrations has-pending-model-changes` clean;
   `dotnet list package --vulnerable --include-transitive` clean; every new feature covered by
   domain/application/integration tests.
4. **Frontend**: `npm ci`, `npm test` (unit/component), `npm run build` zero warnings; Playwright
   E2E smoke + critical flows pass; axe accessibility scans pass on every route; no console errors
   on happy paths.
5. **Security**: refresh/logout/revocation/password lifecycle working and tested; disabled users
   lose access immediately; tracking tokens stored hashed; uploads validated; rate limits
   proxy-aware; security headers/CSP set; secrets only from environment/user-secrets; production
   config validated at startup.
6. **Data integrity**: order + items + history + discount redemption are transactional; concurrent
   redemption of a limited promo never over-redeems; payments are idempotent under concurrency;
   refunds/voids are recorded with actor/reason and reflected in reports; existing orders/bills
   never change when catalogue/pricing/settings/promos change.
7. **Operations**: deployment guide (hosting + reverse proxy + SQL Server), production
   migrations/first-admin bootstrap, health checks, structured logs, backup/restore drill, fresh
   machine `setup.ps1` → `start.ps1` → `smoke-test.ps1` rehearsal, CI green on `master`.
8. **UX/accessibility/performance**: all screens have loading/empty/error/success states; usable at
   360/768/1280; keyboard-only paths work; WCAG AA contrast/focus/labels; dark theme real (not just
   a hook); Lighthouse budgets met on home/menu/product.
9. **Docs**: `PROJECT_STATUS`, `PROJECT_ROADMAP`, `COMPLETION_PLAN`, `ARCHITECTURE`,
   `FRONTEND_ARCHITECTURE`, `DATABASE_DESIGN`, `API_CONTRACT`, `UI_UX_BLUEPRINT`, `DECISIONS`,
   `TESTING`, `CHANGELOG`, `README` are consistent with the shipped code; no "planned" language for
   shipped features.
10. **Release**: version tag, changelog entry, final acceptance walkthrough recorded.

## 3. Gap register (traceability)

| # | Gap (source) | Phase |
|---|---|---|
| 1 | Signed-in browser QA of `/admin/discounts` and POS promo (STATUS/TESTING) | 1 |
| 2 | No Angular automated tests; no CI pipeline (TESTING, ROADMAP 11) | 1, 14 |
| 3 | Refresh tokens, logout, token revocation, disabled-user immediate lockout, password reset (DECISIONS #5, TESTING must-fix) | 2 |
| 4 | Discount redemption concurrency limitation (TESTING, DECISIONS #16) | 3 |
| 5 | Tracking token stored raw instead of hashed (TESTING must-fix) | 3 |
| 6 | Rate limiting not proxy-aware / not extended to tracking, validate, refresh (TESTING) | 3 |
| 7 | Security headers/CSP; hub token redaction in logs; production config validation (TESTING, ARCHITECTURE) | 3, 13 |
| 8 | Real SQL Server integration tests (TESTING) | 3, 14 |
| 9 | Product images: schema-ready `ProductImage`, upload UI/API, no real imagery (STATUS, ROADMAP 1/2/8, UX backlog 1) | 4, 7 |
| 10 | Modifiers: schema-ready `ModifierGroup`/`ModifierOption`/`OrderItemModifier`, no linking, pricing, editing (STATUS, UX backlog 1) | 4 |
| 11 | Variants/add-ons editing beyond Regular/Large; product delete; category edit/delete/reorder (UX backlog 1, ROADMAP 1) | 4 |
| 12 | Deals UI/API (API planned, UX backlog 2) | 5 |
| 13 | Order notes on online/POS/kitchen (UX backlog 2, ROADMAP) | 5 |
| 14 | Delivery-fee/tax quote before placing, `orders/quote` (API planned, ROADMAP 2/4) | 5 |
| 15 | Stacked/multiple discounts (UX backlog 2, API planned) | 5 |
| 16 | Admin Orders real screen + order detail/status/timeline + admin billing UI (STATUS, ROADMAP 8, UX backlog 6) | 6 |
| 17 | Roles screen (reserved folder; ROADMAP 8) | 6 |
| 18 | Staff user edit / role change / reset password / session revoke (ROADMAP 8, TESTING) | 2, 6 |
| 19 | Audit log (ROADMAP 8) | 6 |
| 20 | Tracking timeline + live updates + item summary (UX backlog 3, ROADMAP 2/4) | 7 |
| 21 | Storefront polish: filter/sort, quantity picker, skeletons/empty/error states, home/about richness, cart clear confirm/badge/upsell (UX backlog, ROADMAP 1/2) | 7 |
| 22 | POS: quantity edit / void line, customer on ticket, pagination/filter/search, split payments, refunds/voids, offline-safe queue, printer status, F2/Esc shortcuts, POS promo QA (UX backlog 4, ROADMAP 5) | 8 |
| 23 | Kitchen: counts, age sorting, new-order sound/flash, bump/recall, dark kitchen display, per-order realtime, KitchenTicket timings (UX backlog 5, ROADMAP 6) | 9 |
| 24 | Printing: bill vs receipt, logo/paper tuning, reprint audit, 58/80mm hardware QA (ROADMAP 7, UX backlog 10) | 9 |
| 25 | Reports: dashboard visuals, comparisons, exports, sales/products endpoints, promo/refund reporting, scheduled reports (ROADMAP 9) | 10 |
| 26 | Shared UI primitive library + gallery/visual tests (UX backlog 7, ROADMAP 1/11) | 11, 14 |
| 27 | Dark theme tokens + toggle; local fonts/icons/brand assets (UX backlog 8, ROADMAP 1) | 11 |
| 28 | Accessibility automation/audit, responsive QA at 360/768/1280, Lighthouse/performance budget (ROADMAP 10/11, TESTING) | 11, 14 |
| 29 | Customer accounts, loyalty, order history (STATUS Missing, API planned) | 12 |
| 30 | Production hosting/proxy/secrets, production migration + first-admin procedure, backup/restore, observability, load test, fresh-machine rehearsal (TESTING must-fix, ROADMAP 10) | 13 |
| 31 | Playwright/E2E, visual regression, full automated acceptance + release tag (ROADMAP 11, TESTING) | 14 |
| 32 | Docs/README consistency, stale comments (e.g. `RestaurantSetting` summary), remove reserved `.gitkeep` files | every phase, final sweep in 14 |

## 4. Phase overview

| # | Phase | Size | Depends on | Exit outcome |
|---|---|---|---|---|
| 1 | Quality gates, unit tests & CI baseline | M | — | `npm test`, `dotnet test`, CI workflow and signed-in QA of current screens all green |
| 2 | Session & access security | L | 1 | Refresh/rotation/logout/revocation/password lifecycle; disabled users blocked immediately |
| 3 | Data integrity, concurrency & privacy | M | 1, 2 | Transactional order+redemption, hashed tracking tokens, proxy-aware limits, headers, real SQL test harness |
| 4 | Catalogue & admin completeness | L | 2, 3 | Images, variants/add-ons, modifier groups, product/category delete & reorder, schema entities in use |
| 5 | Pricing, quotes, deals & order notes | L | 3, 4 | Quote endpoint/preview, notes everywhere, deals, stacking rules |
| 6 | Admin Orders, Roles, Users & audit | L | 2, 3, 4 | Real admin order management, roles/permissions screen, staff lifecycle, audit log |
| 7 | Storefront experience completion | M–L | 4, 5 | Imagery, menu/product/cart/checkout polish, tracking timeline + live status |
| 8 | POS depth, split payments, refunds & resilience | L | 3, 5 | Ticket editing, customer, split payments, refunds, filters, offline draft/queue, print state |
| 9 | Kitchen efficiency & printing/billing excellence | M | 4, 5, 8 | Ticket lifecycle, counts/sort/alerts/recall, dark display, bill/receipt/logo/reprint audit, hardware QA |
| 10 | Reports & dashboard analytics | M | 8, 9 | Dashboard visuals, exports, comparisons, discount/refund reporting, scheduled reports |
| 11 | Design system, dark theme, accessibility & performance | M–L | 7, 8, 9 | Shared UI kit, semantic/dark tokens, local assets, WCAG AA, responsive QA, Lighthouse budgets |
| 12 | Customer accounts, loyalty & order history | L | 2, 5, 7 | Customer auth/profile/addresses/history/loyalty with guest checkout preserved |
| 13 | Production deployment & operations | L | 2, 3, 11 | Deployment target, ops runbook, migrations/bootstrap, health/logs, backup/restore, load/security checks |
| 14 | E2E expansion, visual regression & final release | M–L | all | Playwright/axe/visual suites, full traceability green, docs sweep, `v1.0.0` |

Size guide: S ≈ half a session, M ≈ 1–2 sessions, L ≈ 2–4 sessions (one session = one focused
implementation pass with verification).

---

## 5. Detailed phases

### Phase 1 — Quality gates, unit tests & CI baseline  `[Status: Done — 2027-01-01]`

**Outcome**: every later phase starts from a repeatable verification harness and the two unverified
signed-in screens are checked in a real browser.

**Completion evidence (2027-01-01)**
- Angular test target (`@angular/build:unit-test`, Vitest 5.1.2 + happy-dom 21.0.4, `tsconfig.spec.json`,
  `test`/`test:ci`/`test:coverage` scripts, v8 coverage) with 8 spec files and **62/62 passing tests**;
  baseline coverage statements 35.67%, branches 48.62%, functions 25.49%, lines 29.2%.
- Backend: 80 new integration cases in `AuthAccessTests.cs` (anonymous `401` on 22 staff routes,
  wrong-role `403`, allowed-role `200`/`404`, unknown/malformed login, order/POS/payment/status/promo
  model-validation `400`); total **142 backend tests** (Domain 14, Application 30, Infrastructure 5,
  API integration 93).
- Root `verify.ps1` ran green end-to-end (109 s): tools restore, `dotnet build -warnaserror`
  (0 warnings/0 errors), backend tests, NuGet vulnerability audit (8 projects clean),
  `has-pending-model-changes` clean, frontend tests, production build (zero warnings).
- `.github/workflows/ci.yml` added: `backend` (.NET 10.0.x) and `frontend` (Node 26) jobs; YAML parsed
  with `js-yaml`. First run (`53129847185`): frontend job passed; backend job passed build, tests and
  audit but failed the EF pending-model check because GitHub runners have no `Jwt:Key` user-secret
  for the EF design-time host. Fixed with step-only throwaway `Jwt__Key`/`ConnectionStrings__Default`
  env values and current action majors (`checkout@v7`, `setup-dotnet@6`, `setup-node@7`,
  `upload-artifact@7`); confirming run **`53252066983` on `e556c6f`: both `Backend (.NET 10)` and
  `Frontend (Angular 22)` jobs green** (recorded in `TESTING.md`).
- Signed-in browser QA (throwaway QA staff accounts created via the API and deleted afterwards;
  API run from the CLI in Development): Admin Discounts create/list/edit/delete/validation, POS
  invalid + valid promo, cash payment, history discount tag, receipt discount row, role redirects
  for Administrator/Manager/Cashier/Kitchen — all passed with no high/medium defects. QA order
  `CD-270101-6416A54A`, promo `QAPCT10` and the 4 QA users were deleted; the user's pre-existing
  order `CD-270101-F6EC1407` was left untouched. Details in `TESTING.md` "Phase 1 signed-in QA".

**Tasks**
- Add Angular unit/component test target using Angular's `@angular/build:unit-test` builder with
  Vitest and a DOM environment (`jsdom`/`happy-dom`); add `tsconfig.spec.json`, `npm test` script,
  and coverage reporter configuration.
- Write first-wave specs for critical logic: `AuthStore` (JWT role/expiry parsing, clearing),
  guards/permissions (Administrator/Manager/Cashier/Kitchen capability map and redirects),
  `CartStore` (merge, quantity clamp, removal, subtotal/count, stale/corrupt localStorage),
  `PosStore` (idempotency-key rotation on ticket/promo change, retry reuse, reset clears promo),
  `OrderStore` (same payload reuses key, changed payload rotates key, error keeps cart),
  `ReceiptSlip` discount row rendering, phone validator and kitchen status helpers.
- Expand `CraveDistrict.API.IntegrationTests` with baseline auth/RBAC cases that don't need SQL:
  invalid login `401`, missing token `401` on each staff route group, wrong-role `403` where
  feasible with a test JWT, model-validation `400` on malformed order payloads.
- Add root `verify.ps1` running: `dotnet build`, `dotnet test`, vulnerable-package check,
  `has-pending-model-changes`, `npm test`, `npm run build`; exit non-zero on any failure.
- Add `.github/workflows/ci.yml`: backend job (.NET 10: restore, build, test, vulnerable audit,
  pending-model check) and frontend job (Node 26: `npm ci`, `npm test -- --watch=false`,
  `npm run build`); upload test/build artifacts or logs on failure.
- Signed-in browser QA with the API running: `/admin/login` → `/admin/discounts` (create with
  dates, list, edit with local-time round-trip, delete with confirm); `/pos/login` → Billing with
  promo code valid/invalid, payment panel and history tag; review role redirects. Fix any defect
  found and record results in `TESTING.md`/`PROJECT_STATUS.md`.
- Keep the seeded DB clean afterwards (delete QA orders/discounts test rows).

**Acceptance criteria**
- `npm test` passes locally and in the new CI workflow; `dotnet test` passes with the added cases.
- `verify.ps1` runs green from a clean shell.
- CI workflow YAML is valid and both jobs pass on push.
- Signed-in QA results recorded with exact steps and outcomes; no unresolved high/medium defects.
- Fresh `npm run build` zero warnings; backend 0 warnings/0 errors.

**Docs**: `COMPLETION_PLAN.md` status, `TESTING.md` (commands, test table, QA record), `PROJECT_STATUS.md`,
`FRONTEND_ARCHITECTURE.md` (test stack + spec layout), `ARCHITECTURE.md` (CI/test counts),
`CHANGELOG.md`, `README.md` (test commands).

---

### Phase 2 — Session & access security  `[Status: Done — 2027-01-02]`

**Outcome**: staff sessions survive refresh safely, can be revoked, and access ends immediately
when an account is disabled or its credentials change.

**Completion evidence (2027-01-02)**
- **Schema**: new EF migration `20270102051352_AddRefreshTokens` adds the `RefreshToken` table
  (unique `TokenHash` 64-char lowercase hex SHA-256, `FamilyId`/`UserId` indexes, cascade FK to
  `AspNetUsers`, `CreatedAt`/`ExpiresAt`/`RevokedAt`/`ReplacedByTokenHash`/`SecurityStamp`/
  `DeviceInfo`/`RowVersion`); applied to `CraveDistrictDb`; `has-pending-model-changes` clean;
  26 tables (25 before). Raw refresh tokens are never stored.
- **Backend**: `POST /auth/login` response shape unchanged (`{ accessToken }`) and now sets the
  `crave_refresh` cookie (`HttpOnly`, `Secure`, `SameSite=None`, `Path=/api/v1/auth`, `IsEssential`,
  expiry `Auth:RefreshTokenDays` default 7); access JWT lifetime `Auth:AccessTokenMinutes` default
  30 and claims `sub`, `jti`, `stamp`, role. `POST /auth/refresh` rotates the cookie and returns a
  fresh access token; replaying a revoked token returns `401` and revokes the whole family.
  `POST /auth/logout` revokes the family, clears the cookie and is idempotent (`204`).
  `POST /auth/change-password`, admin `POST /admin/users/{id}/reset-password` and
  `POST /admin/users/{id}/role` (no self role change, API-only until Phase 6), disabling a user and
  a successful role change revoke all refresh tokens and change the security stamp. JWT validation
  (`MapInboundClaims = false`, `OnTokenValidated`) rejects disabled or stamp-stale access tokens
  immediately with `401` `The session is no longer valid. Sign in again.`; re-enabling does not
  revive old tokens. New `auth` rate limit 30/min/IP on refresh/logout/change-password (login stays
  5/min/IP); validation errors return `application/problem+json` (`UseExceptionHandler` ordered
  outside `GlobalExceptionMiddleware`).
- **Client**: `AuthStore.expiresAt`; `AuthService.restore()` app initializer restores the session
  from the cookie via one `/auth/refresh`; single-flight refresh shared across concurrent 401s;
  proactive refresh timer (`lead = min(60 s, floor(remaining/2))`, minimum 1 s; transient failures
  retry in 30 s, 401/403 ends the session); auth interceptor refreshes and retries once on `401`;
  error interceptor silent for auth endpoints; `SessionMenu` (Change password / Sign out) in all
  four layouts, hidden for guests; standalone `/account/password` `ChangePassword` screen
  (mismatch/empty inline errors, server detail, success toast + POS or Kitchen login); logout
  revokes the family and redirects to the area login; session expiry shows
  `Your session has expired. Sign in again.` once; Admin → Users per-row Reset password inline form
  (`Enter a temporary password.` / `Saved.`). No tokens in `localStorage`/`sessionStorage`.
- **Tests**: backend **167** (Domain 14, Application 30, Infrastructure 8, API integration 115 =
  13 feature + 89 `AuthAccessTests` + 13 `SessionAuthTests`); client **99 tests in 12 spec files**
  (new `auth.service.spec.ts` 20, `auth.interceptor.spec.ts` 9, `change-password.spec.ts` 6,
  `session-menu.spec.ts` 2; `auth.store.spec.ts` extended to 8); coverage statements 48.52%,
  branches 65.35%, functions 36.02%, lines 43.65%.
- **Gates**: `verify.ps1` green end-to-end in **111 s**, 0 warnings / 0 errors, NuGet audit clean,
  EF pending-model check clean, production build zero warnings (initial 337.20 kB raw / 90.76 kB
  transfer). The GitHub Actions run for the Phase 2 commit is checked after push and its result
  recorded in `TESTING.md`/`PROJECT_STATUS.md`.
- **Live API QA** (`phase2-qa.ps1`, 78/78 passed): login cookie shape/attributes, rotation, replay
  `401` + family revocation, logout idempotency, change-password (wrong current password detail,
  policy, old access/refresh/password invalid, new password works, stamp changed), admin reset and
  role change (self blocked, unknown role, old tokens `401`, new role claim), disable/enable,
  hashes-only storage and one active token per fresh login. Details in `TESTING.md`.
- **Browser QA** (all passed, no high/medium defects; API restarted with
  `Auth__AccessTokenMinutes=0.2` for 12 s tokens in a separate QA tab; the user's two `/menu` tabs
  untouched): reload restores the session; proactive refreshes observed; navigation after expiry
  works; mismatch inline error; change-password success toast and area-login redirect (POS and
  kitchen-only staff); old password fails inline with no toast; Sign out + guarded navigation +
  reload stays signed out; admin Reset password row form; session revoked elsewhere shows the
  expiry toast and redirects. Details in `TESTING.md`.
- **Cleanup**: QA tab closed, CLI API stopped and port 7100 freed, `RefreshToken` rows and
  `qa.%@crave.test` users deleted, database verified at baseline (1 admin user, 0 refresh tokens,
  1 order `CD-270101-F6EC1407` — the user's order, untouched — and the seeded catalogue/roles).
- **Docs**: `API_CONTRACT.md`, `DATABASE_DESIGN.md`, `ARCHITECTURE.md`, `DECISIONS.md` (#5, #17,
  new #18), `FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`,
  `COMPLETION_PLAN.md`, `CHANGELOG.md`, `PROJECT_ROADMAP.md`, `README.md`.

**Tasks**
- Schema: add refresh-token storage (hashed token, user id, created/expires/revoked timestamps,
  replaced-by link, device info) and a token-version/security-stamp check. Migration + snapshot.
- Auth API: `POST /auth/refresh` (HttpOnly `Secure` cookie scoped to `/api/v1/auth`, rotation on
  every use, reuse detection revokes the family), `POST /auth/logout` (revokes current refresh
  token, clears cookie), `POST /auth/change-password` (signed-in staff), admin
  `POST /admin/users/{id}/reset-password` (sets temporary password, revokes sessions) and role
  changes revoke sessions. Keep `POST /auth/login` response shape `{ accessToken }` (additive only).
- Validate access tokens against current user state (disabled/lockout, security stamp/token
  version) so disabling a user or changing a password ends access immediately instead of waiting
  for the 30-minute expiry.
- Angular: `AuthService` restores a session via refresh on app init (with `withCredentials` on auth
  calls), single-flight refresh-and-retry in the auth/error interceptor on `401`, logout calls the
  API + clears state + navigates to the area login, session-expiry handling, and visible
  **Sign out** controls in public/staff layouts (staff areas at minimum). Password change UI for
  staff; admin user reset-password action.
- Tests: backend unit + integration for login/refresh rotation/reuse/logout/disabled/password
  change; frontend specs for refresh interceptor queue, logout and session restore; live API check
  and signed-in browser check.

**Acceptance criteria**
- Page reload keeps a signed-in staff session; access token expiry transparently refreshes once
  and retries the request; concurrent 401s trigger one refresh call.
- Logout invalidates the refresh token server-side; replaying it returns `401`; password change or
  admin disable stops existing access and refresh immediately.
- Password policy and rate limits still enforced; no tokens in localStorage/sessionStorage.
- All tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (auth endpoints + status codes), `DATABASE_DESIGN.md` (refresh-token
schema), `ARCHITECTURE.md` (security flow), `DECISIONS.md` (#5 updated), `FRONTEND_ARCHITECTURE.md`
(auth flow/interceptor), `UI_UX_BLUEPRINT.md` (logout/password UX), `TESTING.md`, `PROJECT_STATUS.md`,
`CHANGELOG.md`.

---

### Phase 3 — Data integrity, concurrency & privacy  `[Status: Planned]`

**Outcome**: money/discount data is correct under concurrency, tracking secrets are not stored in
plaintext, and the API is hardened for public exposure.

**Tasks**
- **Tracking token hash**: migration adds `Orders.TrackingTokenHash` (unique-indexed, SHA-256),
  backfills existing rows from the current token, drops raw storage. Order creation returns the
  raw token once; tracking lookup hashes the supplied token. Update tests/docs.
- **Transactional order + discount redemption**: wrap order save and redemption in one DB
  transaction; redeem with an atomic conditional update (`TimesUsed < UsageLimit` when limited) and
  fail the whole order with `400` usage-limit message if no row was affected. Idempotent retries
  still return the existing order without redeeming. Remove the documented limitation.
- **Payment concurrency**: make payment creation conflict-safe (unique `OrderId`, retry returns the
  existing payment result), keep underpayment `409`, add concurrency tests for paying twice at once.
- **Discount admin concurrency**: rowversion or equivalent on `Discount` edits; concurrent update
  returns `409` with a reload message.
- **Real SQL Server integration harness**: add an env-gated SQL Server test fixture (unique throwaway
  database per run, applies real migrations, SQL Server-specific behaviour) for transactional/
  conditional-update tests; configure it in CI with a SQL Server service container, and skip with a
  clear message when no SQL connection env var is present.
- **Rate limiting**: honour `ForwardedHeaders` only from configured proxies; extend policies to
  refresh/login abuse, tracking lookups, discount validation and order/status endpoints; return
  `429` with `Retry-After`.
- **Security headers & logging**: middleware for `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy`, frame ancestors, HSTS in production and a tuned CSP (coordinate Angular
  inline styles with nonce/hashes as needed); redact `access_token` query strings from request
  logs; validate `Jwt:Key` strength/length and required settings at startup.
- Tests: concurrency tests (parallel order requests for last promo slot → exactly one success),
  tracking hash assertions, header assertions, rate-limit assertions, proxy-aware partition tests.
- Live checks + DB verification + clean seeded state.

**Acceptance criteria**
- Parallel distinct orders on a usage-limited code never exceed `UsageLimit`; sequential behaviour
  unchanged; idempotent retry counts once.
- Only the token hash exists in `Orders`; tracking with the raw token still works.
- SQL Server integration suite passes locally (when env configured) and in CI.
- Rate limits apply to the intended endpoints behind a trusted proxy; headers present in responses.
- 0 build warnings/errors; all tests + docs updated.

**Docs**: `DATABASE_DESIGN.md` (tracking hash, indexes, transaction rules), `ARCHITECTURE.md`,
`DECISIONS.md` (#16 superseded), `API_CONTRACT.md` (rate limits, security notes), `TESTING.md`
(SQL harness, concurrency tests), `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 4 — Catalogue & admin completeness  `[Status: Planned]`

**Outcome**: the catalogue is fully editable, uses the schema-ready entities, and supports real
product imagery and modifier choices end to end.

**Tasks**
- **Schema**: link `ModifierGroup` to products (e.g. `ProductModifierGroup` join or `ProductId`);
  add `OrderItemModifier` snapshot collection on `OrderItem`; ensure `ProductImage` ordering;
  migration + snapshot. (Update `DATABASE_DESIGN.md`.)
- **Admin APIs** (Administrator/Manager, additive):
  - Product create/update/delete (soft-delete/deactivate when order history exists; `409`/`400`
    rules documented); nested variants (name + price, add/remove/reorder) and add-ons CRUD; keep
    the existing Regular/Large `price`/`largePrice` fields in admin list compatible.
  - Product images: `POST /admin/products/{id}/images` (multipart), `DELETE .../images/{imageId}`,
    `PUT .../images/order`; validate extension + magic bytes + max size (5 MB); serve from
    `/uploads` with static-file caching and safe content types; delete files on image/product
    removal; `FileStorageService` hardened (size caps, content sniffing, path checks).
  - Modifier groups/options CRUD and assign-to-product; public product DTO adds
    `images: [{ id, url, sortOrder }]` and `modifierGroups: [{ id, name, minSelect, maxSelect,
    options: [{ id, name, priceDelta }] }]` (additive).
  - Categories: `GET/PUT/DELETE /admin/categories` with slug stability, sort-order reorder,
    delete blocked with a clear `409` when products reference it (or deactivate rule documented).
- **Ordering**: extend order lines with optional `modifierOptionIds`; server validates group
  min/max and selection membership, prices `base + addons + modifier deltas`, snapshots chosen
  modifiers to `OrderItemModifier` and keeps `Addons`/line totals consistent; POS and website
  product pages render modifier groups (required/optional, min/max) and send selections.
- **Admin UI**: Products screen gains image upload/preview/delete + reorder, dynamic variant and
  add-on editors, modifier-group editor, delete/deactivate; Categories screen gains edit, delete
  and up/down ordering. Replace native `confirm()` where appropriate (or move to Phase 11 dialog).
- **Assets/seed**: add branded SVG/WebP placeholder images and the first real product photo set
  (user-supplied photos can replace files later); seed sample imagery for the Zinger Burger so
  every environment shows images; ensure product cards use an image or branded fallback.
- Tests: unit/application for pricing with modifiers and validation failures; integration for
  image upload/rejection, product/category CRUD and modifier orders; client unit tests for new
  forms/modifier selection; browser QA + live checks; DB clean.

**Acceptance criteria**
- Admin can create a product with images, multiple named variants, add-ons and modifier groups;
  edit and delete/deactivate it; edit/delete/reorder categories.
- Website/POS show images and modifier choices; adding a product with modifiers creates an order
  whose total and snapshots (including `OrderItemModifier`) are server-calculated and visible in
  detail/tracking/kitchen/receipt.
- Existing API shapes still work; migration clean; tests/builds/docs green.

**Docs**: `API_CONTRACT.md`, `DATABASE_DESIGN.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
`FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 5 — Pricing, quotes, deals & order notes  `[Status: Planned]`

**Outcome**: customers and cashiers see exact totals before placing; notes flow to the kitchen;
deals and discount rules are explicit and server-priced.

**Tasks**
- **Quote endpoint**: `POST /api/v1/orders/quote` (public, rate-limited) and reuse in POS
  (`POST /api/v1/pos/orders/quote` or shared service) accepting the same lines/type/address/
  discount code as placement and returning `{ lines, subtotal, discountCode, discountAmount, tax,
  deliveryFee, total }` without saving anything. Checkout and POS show subtotal, discount, tax,
  delivery fee and total before placing; promo estimate note is replaced by the real breakdown.
- **Order notes**: `Orders.Note` (max 500, nullable) on online and POS orders; snapshotted and
  shown in kitchen cards, KOT, admin/POS order detail and optionally receipt; input on checkout
  and POS ticket; migration. Add `PlaceOrder`/`PosOrder` optional `note` (additive).
- **Deals**: introduce deals/combos (bundle entity or product-based deal — decide and record in
  `DECISIONS.md`): admin CRUD with name, description, image, price, included items/quantities,
  active/featured flags and optional validity window; public `GET /api/v1/deals`; storefront
  `/deals` or Deals section on menu/home; POS quick-add; order pricing snapshot of deal name and
  price so later edits never change existing orders; reporting category for deals.
- **Stacked/multiple discounts**: record the rule in `DECISIONS.md`. Implement per the rule —
  default recommendation: deals set the line price, one promo code applies to the subtotal; add an
  explicit `Stackable`/priority policy only if multiple promos are desired, with `OrderDiscount`
  child rows and best-combination selection. Either way the chosen rule is enforced server-side,
  validated in quote/placement, shown in bills/receipts and covered by tests.
- Tests: quote equals placed order totals for all order types/promo/deal combinations; note
  snapshots; deal pricing/immutability; unit/integration/component specs; browser QA.

**Acceptance criteria**
- Quote and placement always agree (same lines/type/address/promo → same totals); quote never
  writes to the DB or consumes promo usage.
- Order notes appear in kitchen, KOT, admin detail and (for delivery) operational views.
- Deals can be managed and ordered; existing orders keep their snapshots when a deal changes.
- Discount stacking policy documented and enforced; tests/builds/docs green.

**Docs**: `API_CONTRACT.md`, `DATABASE_DESIGN.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
`FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 6 — Admin Orders, Roles, Users & audit  `[Status: Planned]`

**Outcome**: administrators and managers run day-to-day order and staff operations from Admin
without falling back to POS, and sensitive actions are auditable.

**Tasks**
- **Orders API**: add query params to the staff order list (page/pageSize, status, type, paid,
  date from/to, search by number/customer phone) with a backward-compatible response (keep
  `GET /orders` returning the current array shape by default, or add `GET /admin/orders` paged
  result and leave `/orders` untouched); add `GET /orders/{number}` detail: order info, items
  with add-ons/modifiers, discount, totals, payment(s), refunds, status history with actor/time,
  and print/bill links. Enforce role rules consistently.
- **Admin Orders UI** at `/admin/orders` replacing the placeholder: filters/search/pagination, table
  with status/payment badges, row click detail drawer or additive route `/admin/orders/:number`
  with timeline, totals, actions (valid status transitions, cancel with reason, refund entry point
  once Phase 8 lands, print receipt/KOT/bill links). Keep POS history working; share components
  where practical.
- **Roles screen** at `/admin/roles` (`users.manage`, Administrator): list seeded roles with a
  read-only permission matrix that matches the API policies and client map; change a staff
  member's role from Users (at least one Administrator must remain, cannot demote self);
  permission map documented as the single reference.
- **Users lifecycle**: edit/reset password (Phase 2 API), enable/disable, revoke sessions, search;
  confirmation before destructive actions.
- **Audit log**: `AuditLog` entity (migration) recording actor, action, entity type/id, timestamp,
  summary (no secrets) for admin mutations, auth security events, order status/cancel/refund,
  settings changes; admin-only screen with filters (`/admin/audit`, additive) and retention note.
- Tests: API integration for list/filter/detail/RBAC; domain/application for status/cancel;
  audit write assertions; client tests for filters/detail; browser QA signed in.

**Acceptance criteria**
- `/admin/orders` is a working screen with list/filter/detail/status actions and no placeholder
  component; `/admin/roles` and `/admin/audit` work; every admin mutation produces an audit row.
- Existing POS order actions and API shapes still work; role changes respect last-Administrator
  rules; audit log excludes secrets/passwords/tokens.
- Tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (order list params/detail/roles/users/audit), `DATABASE_DESIGN.md`
(AuditLog), `ARCHITECTURE.md`, `FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`,
`PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 7 — Storefront experience completion  `[Status: Planned]`

**Outcome**: the public website feels finished on phones and desktops: rich catalogue pages, a
clear cart/checkout, and a reassuring live tracking page.

**Tasks**
- **Imagery & content**: real/branded product images (from Phase 4) on cards, product gallery and
  home; optimized sizes/formats, width/height attributes, lazy loading, alt text; hero and about
  page content; Open Graph/meta description; favicon/brand assets polished.
- **Menu**: server-backed category/search/filter/sort (name, price, featured) with URL query sync;
  pagination/infinite loading or complete active-catalogue loading beyond the 100-item cap;
  category chips with counts; loading skeleton, empty result state with clear reset, error/retry.
- **Product page**: image gallery, modifier-group selection UI with min/max validation and live
  unit price, add-on selection, quantity picker (1–50), related/featured suggestions, add-to-cart
  feedback and header cart badge.
- **Cart**: accessible steppers/remove, clear-cart confirmation, empty state, upsell suggestions,
  per-line options summary, note that promos/taxes/delivery are confirmed at checkout.
- **Checkout**: order-type cards (Takeaway/Delivery/Table), delivery address fields with clear
  labels, contact validation, order note, quote-powered breakdown (subtotal, discount, tax,
  delivery, total) that updates with promo/cart/type, idempotent placement, inline errors/success.
- **Tracking**: visual timeline (Pending→Confirmed→Preparing→Ready→Completed/Cancelled), current
  step, live status via SignalR group/order-specific event or short polling with fallback, item
  summary, subtotal/discount/tax/delivery/total, order type/table/ETA note, token error state,
  Refresh preserved; page works on reload and after completion.
- **Realtime**: extend hub so guest tracking can subscribe with `(orderNumber, token)` to a private
  group (validated token) and receive `OrderStatusChanged`; keep `OrdersChanged` for staff.
- Tests: component tests for cart/checkout/tracking timeline; e2e-ready data-testid hooks; browser
  QA at 360/768/1280; lighthouse hooks later in Phase 11.

**Acceptance criteria**
- Every public route has loading/empty/error/success states, product imagery or branded fallback,
  and works from 360px to desktop without horizontal scroll.
- Tracking updates live without manual refresh and shows full totals + items + timeline; invalid
  token shows a friendly error.
- Checkout quote matches placed total; promo/cart/type changes refresh it; retry never duplicates.
- Tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (quote/hub/tracking additions), `FRONTEND_ARCHITECTURE.md`,
`UI_UX_BLUEPRINT.md`, `ARCHITECTURE.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 8 — POS depth, split payments, refunds & resilience  `[Status: Planned]`

**Outcome**: cashiers can handle real counter situations — edits, customers, split tenders,
refunds/voids, long order lists and brief connectivity loss — without wrong money.

**Tasks**
- **Ticket editing**: quantity +/- and direct quantity input, remove line, ticket-level note,
  draft persistence across reload (localStorage key separate from public cart), F2 new order /
  Esc clear shortcuts with confirm when non-empty.
- **Customer on ticket**: search/select existing customer or quick-create by name+phone; store
  `CustomerId` snapshot + customer name/phone on the order (additive fields, migration) and show
  in admin/POS detail; optional link in public checkout when signed in (Phase 12).
- **Split payments**: move `Payment` from one-to-one to one-to-many per order (migration: drop
  unique `OrderId` index, add sequence/created-at; order paid when payments total ≥ total).
  `POST /pos/orders/{number}/payment` accepts a payment amount + method + tendered (backward
  compatible when full amount is paid); response returns `change`, `remaining`, `paid` (additive).
  UI shows remaining balance, supports multiple tenders (e.g. cash + card), blocks underpayment
  and overpayment rules, receipt/bill list all payments and tenders. Idempotency: duplicate
  submits return the existing payment result rather than double-charging.
- **Refunds & voids**: full or item-level/partial refund on paid orders, with actor, reason,
  method, timestamp and idempotency key; `Refund` entity + snapshots (migration). Rule for paid
  order cancellation (cancel + refund vs refund only) documented; order status/`PaymentStatus`
  reflects refunded/partially refunded; reports exclude net refunds; bill/receipt/admin show
  refund lines; permissions (Cashier maybe restricted for partial refunds, Administrator/Manager
  full) enforced server-side; audit log entries.
- **POS Orders screen**: pagination/infinite list, filters (status, type, paid, date), search by
  number/customer, open vs closed views, detail drawer, reprint links, exact-cash/card/refund
  actions; POS dashboard shows today's counter summary.
- **Offline-safe queue**: define achievable scope — cached catalogue for offline browsing, queue
  of order-create attempts when the API is unreachable, replayed with the same `Idempotency-Key`
  on reconnect; payments are not finalized offline (show clear "connection needed" state) or only
  queued with explicit warning; conflict/duplicate handling via idempotency; clear queue UI.
- **Printer status**: real browser printing cannot detect hardware; implement honest print state
  (dialog opened / reprint available) instead of fake status; document decision.
- Tests: unit/application for split-payment sums/refunds; SQL concurrency test for double payment;
  client store tests for editing/queue; integration for refunds; browser QA of POS flows.

**Acceptance criteria**
- A counter order can be built, edited, noted, linked to a customer, split-paid, refunded (full or
  partial), reprinted and found again from a filtered history; totals/remaining/change are exact.
- Offline replay creates exactly one order; payments never double-charge; refunds reduce reports
  and show on bills/audit.
- Existing POS API calls still work; migration clean; tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (payments/refunds/orders filters/offline rules), `DATABASE_DESIGN.md`
(Payment changes, Refund, CustomerId), `ARCHITECTURE.md`, `DECISIONS.md` (split payments, refunds,
offline scope, printer state), `FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`,
`PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 9 — Kitchen efficiency & printing/billing excellence  `[Status: Planned]`

**Outcome**: the kitchen line keeps up with rush hours and every printed document is accurate,
branded and auditable.

**Tasks**
- **KitchenTicket lifecycle**: use `KitchenTicket` (migration/usage): create on order placement or
  payment, record `AcceptedAt` when moved to Preparing and `ReadyAt` when Ready; expose times in
  kitchen query/data; keep existing kitchen order response fields intact (additive).
- **Kitchen board**: column counts, oldest-first sorting, aged tickets highlighted (existing 15-min
  border plus elapsed text), new-order sound + flash/visual alert with mute toggle and browser
  autoplay-safe trigger, optional fullscreen/kiosk mode, bump/recall (Ready → Preparing recall with
  history/audit), loud clear actions, empty/error/offline states.
- **Realtime**: per-order events with payload (`OrderChanged { number, status }`) so kitchen and
  admin update without full reload; retain `OrdersChanged` compatibility; reconnect resync.
- **Kitchen theming**: dark/high-contrast kitchen display style option (uses Phase 11 tokens or
  scoped variables) with larger touch targets.
- **Billing/printing**: bill (pre-payment or paid) vs receipt distinction; receipt includes
  logo/restaurant branding (add `LogoPath` to settings or branding asset), discount, tax,
  delivery, split payment rows, refunds; KOT includes notes and modifiers; long name wrapping and
  58mm/80mm layout checks; reprint audit entries (who/when/kind/order); print pages remain
  outside layouts and role-protected; add a printable invoice/bill view link from admin orders.
- **Hardware QA**: real 58mm and 80mm printer test script + recorded results; if hardware is not
  available, mark as pending user device sign-off with browser print-preview evidence for both
  widths (external dependency, section 7).
- Tests: domain (ticket timings, recall), integration (kitchen query, print payloads, reprint
  audit), component tests (counts/sort/alert), browser print-preview QA.

**Acceptance criteria**
- Kitchen board shows counts/sorted tickets, alerts on new orders, records accepted/ready times,
  supports recall, stays live through reconnect and works in dark mode.
- Receipt/KOT/bill print correctly at both widths with discounts, notes, modifiers, split payments
  and refunds; reprints are audited; tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (kitchen/print/events), `DATABASE_DESIGN.md` (KitchenTicket, reprint/
audit entries), `ARCHITECTURE.md`, `DECISIONS.md`, `FRONTEND_ARCHITECTURE.md`,
`UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 10 — Reports & dashboard analytics  `[Status: Planned]`

**Outcome**: owners can see how the business is doing at a glance and export/share the numbers.

**Tasks**
- Keep `/reports/summary` contract; add endpoints (Administrator/Manager): `/reports/sales` (daily
  series, order count, average, discount total, refunds, net sales; optional comparison period),
  `/reports/products` (top products with category/quantity/net), `/reports/payments` (by method
  incl. refunds), `/reports/discounts` (promo usage, discount given, orders), and CSV export
  endpoints (or `format=csv` query) for summary/sales/products/payments/discounts with correct
  content types/filenames.
- Correctness: exclude cancelled/unpaid; treat refunds as negative net; Pakistan-time day
  grouping; totals verified against DB with tests.
- Admin dashboard (`/admin/dashboard`): KPI cards (sales today/range, orders, average, discounts,
  refunds), date-range presets, simple trend/bars (SVG/CSS, accessible tables), low-stock count,
  open kitchen orders, recent orders, quick links. `/admin/reports`: tabs, tables, comparison
  toggle, CSV download buttons, print-friendly view.
- Scheduled reports: background hosted service generating a CSV summary on a configurable schedule
  and storing it locally or emailing via SMTP when configured; admin screen lists generated
  reports for download; disabled cleanly when not configured (no fake emails). Record decision.
- Tests: unit/application query tests, integration for new endpoints/exports, component tests for
  dashboard states; live check numbers.
- Docs updated.

**Acceptance criteria**
- Dashboard/report figures match SQL totals for a seeded mixed day (paid, unpaid, cancelled,
  discounted, refunded, split-paid).
- CSV exports open correctly; reports work with empty ranges; scheduled reports either run with
  configured SMTP/storage or clearly show disabled state, with tests.
- Tests/builds/docs green.

**Docs**: `API_CONTRACT.md` (reports/exports), `ARCHITECTURE.md` (background service),
`DECISIONS.md`, `FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`,
`CHANGELOG.md`.

---

### Phase 11 — Design system, dark theme, accessibility & performance  `[Status: Planned]`

**Outcome**: one consistent visual system, real dark mode, WCAG AA accessibility and measured
performance on phones.

**Tasks**
- **Shared UI kit** in `shared/ui`: button (variants/sizes/loading/disabled), input/field with
  label + error/help + ARIA wiring, select, checkbox/radio, textarea, modal/dialog (focus trap,
  Esc, restore focus), confirm dialog replacing native `confirm()`, table (responsive wrapper,
  loading/empty states), pagination, dropdown/menu, badge/tag, card, skeleton, toast (existing),
  spinner; pipes (`money` Rs. formatting, `appDate` Pakistan time, status label, truncate);
  directives (autofocus, click-outside, permission `*appCan`); migrate screens incrementally.
  Add an internal component gallery route (admin or dev-only) and visual test hooks.
- **Dark theme**: semantic CSS variables/tokens for surface/text/border/status in `:root` and
  `html[data-theme="dark"]`; replace hard-coded colours (`bg-white`, `text-charcoal`, inline
  #999) with tokens; wire `ThemeService` toggle (light/dark/system) into public header and staff
  layouts, persisted in localStorage; verify contrast for both themes; dark kitchen option from
  Phase 9 unified.
- **Assets/fonts/icons**: self-host Barlow Condensed + Inter (or system fallback) instead of
  Google Fonts network dependency; local SVG icon set in `src/assets/icons` used through a small
  icon component; brand assets/product imagery optimized; remove empty reserved asset folders if
  still empty.
- **Accessibility**: skip link, landmarks, heading order, form labels/errors (`aria-invalid`,
  `aria-describedby`), focus-visible everywhere, focus management on route changes and dialogs,
  live regions for status changes/cart count, keyboard paths for menus/dialogs/steppers/tables,
  reduced-motion respected, contrast AA, touch targets ≥44px; document an accessibility statement
  in `UI_UX_BLUEPRINT.md`.
- **Performance**: image dimensions/lazy/priority, `NgOptimizedImage` where applicable, bundle
  budgets in `angular.json`, lazy-route review, font-display swap, critical CSS as needed;
  Lighthouse (mobile) budgets for home/menu/product (e.g. Performance ≥ 85, Accessibility ≥ 95,
  Best Practices ≥ 95, SEO ≥ 90) recorded; add Lighthouse CI or Playwright lighthouse check in
  Phase 14.
- **Responsive QA**: 360/768/1280 walkthrough of every route with screenshots/notes; fix overflow,
  tap targets, layout breaks; update `UI_UX_BLUEPRINT.md`.
- Tests: component tests for primitives, axe checks on main routes, theme toggle test.

**Acceptance criteria**
- No native `confirm()`/`alert()`/`prompt()` left in feature code; screens use shared primitives
  and semantic tokens; dark mode is visually complete on all layouts and public routes.
- Automated axe checks pass with no serious/critical violations on every route; keyboard-only
  walkthrough passes; Lighthouse budgets met or documented with evidence.
- Fonts/icons load without external network calls; tests/builds/docs green.

**Docs**: `UI_UX_BLUEPRINT.md` (design system, dark palette, accessibility statement, QA results),
`FRONTEND_ARCHITECTURE.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 12 — Customer accounts, loyalty & order history  `[Status: Planned]`

**Outcome**: optional customer accounts sit alongside guest checkout, with order history, saved
details and a configurable loyalty programme.

**Tasks**
- Identity: customer registration/login/refresh/logout on a separate customer auth surface
  (Identity role or separate user store; never grant staff routes to customers; staff tokens
  unchanged). Guest checkout remains the default and preserved.
- Link orders: signed-in checkout stores `CustomerId` on the order; guest orders remain
  token-tracked. Optional claim flow for a previous guest order by matching verified phone +
  tracking token. Customer sees only their own orders (object-level authorization tests).
- Profile: name/phone/email, saved delivery address(es), default address, change password.
- Loyalty: `LoyaltyAccount` / `LoyaltyTransaction` ledger (earn on completed/paid orders at a
  configurable rate; redeem points at checkout as a discount line with snapshot and audit;
  reversal on refund); settings for earn rate/point value in admin settings; admin customer
  screen shows balance/history.
- APIs under `/api/v1/customer/*` (or equivalent) + additive order fields; Swagger docs; rate
  limits.
- Storefront UI: header account entry (login/register vs name), account pages (profile, addresses,
  order history/detail with reorder, loyalty balance); checkout prefilled for signed-in customers;
  register/login modals or pages under public layout; accessible forms.
- Tests: auth/security isolation, order history scoping, loyalty earn/redeem/refund calculations,
  integration + client component specs + browser QA.
- If the product owner decides loyalty/customer accounts remain post-v1, record that decision in
  `DECISIONS.md` and close the phase with a signed-off scope note instead of leaving it ambiguous.

**Acceptance criteria**
- Guests can still order exactly as before; customers can register, sign in, restore session,
  manage profile/addresses, see only their orders and use points at checkout.
- Loyalty math is server-side, snapshotted, audited and reversed on refunds; admin controls the
  rates; tests/builds/docs green.

**Docs**: `API_CONTRACT.md`, `DATABASE_DESIGN.md`, `ARCHITECTURE.md`, `DECISIONS.md`,
`FRONTEND_ARCHITECTURE.md`, `UI_UX_BLUEPRINT.md`, `TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.

---

### Phase 13 — Production deployment & operations  `[Status: Planned]`

**Outcome**: the app can be deployed, upgraded, monitored, backed up and recovered by someone who
did not build it.

**Tasks**
- **Hosting decision & artifacts**: pick and document the primary target (recommended: Linux
  containers — API image, SQL Server, nginx serving the Angular build and reverse-proxying `/api`
  and `/hubs` same-origin; document IIS/Windows alternative). Add Dockerfiles + `compose.yaml`
  (dev/prod profiles), `.dockerignore`, health checks, volume for uploads.
- **Production configuration**: all secrets from environment (no dev connection string/secrets),
  predictable allowed hosts/CORS (same-origin), HTTPS/HSTS/forwarded headers, Swagger off,
  uploads path via config, startup validation with clear failure messages, structured JSON logs,
  request/exception logging without tokens/passwords.
- **Database lifecycle**: production migrations procedure (bundle or migration job), first-admin
  bootstrap via environment/one-time CLI command (no default password; never seed admin silently
  in Production), optional starter-menu seeding switch, rollback/backup note.
- **Health/observability**: `/health/live` and `/health/ready` (DB + storage checks), correlation
  IDs, log levels config, optional Prometheus/OpenTelemetry metrics endpoint; document how to
  collect logs/alerts.
- **Backup & restore drill**: scripted SQL backup + restore into a scratch DB + verification; run
  and record evidence; document RPO/RTO expectations.
- **Resilience/performance**: response compression, caching headers for static assets/catalogue,
  SQL index review for hot queries, load test (e.g. k6 or a scripted parallel client) for menu,
  order placement and kitchen polling with recorded p95; fix bottlenecks found.
- **Supply chain/security**: `dotnet list package --vulnerable --include-transitive`, `npm audit
  --omit=dev` gates in CI, Dependabot config, secret scanning; security headers/CSP verified;
  OWASP checklist (authz, injection, XSS via Angular escaping/CSP, CSRF for cookie refresh,
  file upload, rate limits, error leakage).
- **Scripts rehearsal**: update `setup.ps1`, `start.ps1`, `smoke-test.ps1` (non-interactive
  options for CI where sensible, smoke test cleanup or unique test DB), then run fresh-clone
  rehearsal from a clean copy/VM and record results. Update `README` runbook + `Documentation/
  DEPLOYMENT.md` and `OPERATIONS.md`.
- **CI/CD**: release workflow building/pushing images or publish artifacts and a documented deploy
  step; version/tag strategy.

**Acceptance criteria**
- On a clean environment, following the runbook produces a running production-mode instance with
  migrations applied, a first administrator created, HTTPS/proxy working, health endpoints green
  and Swagger disabled.
- Backup is restored and verified; load test results recorded; dependency/security gates pass;
  fresh-machine scripts rehearsal recorded.
- External items requiring user credentials/hardware clearly listed as pending sign-off (section 7).

**Docs**: new `DEPLOYMENT.md`, `OPERATIONS.md`; updates to `README.md`, `ARCHITECTURE.md`,
`TESTING.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, `DECISIONS.md`.

---

### Phase 14 — E2E expansion, visual regression & final release  `[Status: Planned]`

**Outcome**: confidence is automated end to end and the project is signed off at 10/10.

**Tasks**
- **Playwright suite** (Chromium at 360/768/1280, API against a disposable SQL Server database,
  seeded fixtures): guest browse→product (modifiers)→cart→checkout quote/promo/note→place→tracking
  live timeline; customer register/login/history/loyalty (if Phase 12 in scope); staff login,
  refresh after reload, logout, role redirects + API RBAC; POS edit→customer→create→split pay→
  receipt/bill→refund; kitchen live updates→prepare→ready→recall; admin products/images/modifiers,
  categories, orders (filter/detail/cancel/refund), discounts CRUD, customers, settings, reports
  export, audit; print route previews for 58/80mm; offline POS queue replay.
- **Accessibility automation**: axe scan per route in E2E with zero serious/critical violations;
  keyboard-only scenario tests for dialogs/steppers/navigation.
- **Visual regression**: screenshots for key screens in light/dark at three breakpoints with a
  documented update workflow.
- **Backend CI**: run SQL Server integration/concurrency tests in CI; SignalR live integration
  test; verify migrations from scratch plus migrate-existing-database path; run coverage and set
  meaningful thresholds for critical layers.
- **Docs & traceability sweep**: tick every gap in this plan; verify no `PlaceholderPage`, no
  unused `.gitkeep` reserved folders, no stale "planned" comments/docs, all commands in README
  work; run the complete manual checklist in `TESTING.md` with evidence; record known limitations
  (should be none that block real use) and external sign-offs.
- **Release**: final `dotnet build/test`, `npm ci/test/build`, `verify.ps1`, fresh-machine
  rehearsal, Chromium E2E green in CI; tag `v1.0.0`; update `CHANGELOG.md`/`PROJECT_STATUS.md`/
  `PROJECT_ROADMAP.md` to Done; write the final milestone report.

**Acceptance criteria**
- CI green on `master` with backend unit/integration/SQL tests, client unit tests, production
  build, Playwright suite, axe and visual checks.
- All 10 release gates in section 2 pass; traceability table has every gap mapped to Done or a
  user-signed external acceptance.
- Release tag exists on GitHub and the working tree is clean.

**Docs**: all docs final consistency pass; `TESTING.md` checklist all ticked with evidence;
`CHANGELOG.md` release entry; `PROJECT_STATUS.md`; `COMPLETION_PLAN.md` all phases Done.

---

## 6. Execution cadence for every phase

1. Read the phase's tasks + relevant docs; confirm no dependency is open.
2. Implement backend (domain → application → infrastructure → API) with tests; add migration if
   schema changed; apply it and check `has-pending-model-changes`.
3. Implement client features with specs; run `npm test` and `npm run build`.
4. Verify live: API + browser/API script; restore clean seeded DB afterwards; stop CLI API when
   done if the user's Visual Studio API is expected to own port 7100.
5. Update docs and this file's status; commit with a conventional message; push to
   `origin/master`; verify `git status` clean and remote equals local HEAD.

## 7. External dependencies & decision gates (need user input or hardware)

These cannot be fully completed by code alone; the plan implements everything code-side and marks
the final sign-off as pending:

| Item | Needed from user | Phase | Workaround until then |
|---|---|---|---|
| Real 58mm/80mm printer | Physical printer + driver on the POS machine | 9 | Browser print previews at both widths recorded; hardware QA item marked pending |
| Production host/domain/TLS | Target (Windows/IIS vs Linux/Docker), host access, domain/cert | 13 | Provide Docker/compose + IIS runbook and rehearse locally; deployment sign-off pending |
| Real product/brand photos | Photo files or approval of branded placeholder art | 4, 7 | Branded SVG/WebP placeholders shipped; files swappable via admin upload |
| SMTP for password-reset emails & scheduled reports | SMTP host/credentials, sender address | 2, 10 | Admin-triggered password reset + on-disk scheduled CSV reports; self-service email reset documented as requiring SMTP config |
| Customer accounts/loyalty scope | Confirm whether they are in v1 scope or post-v1 | 12 | Plan includes full implementation; if deferred, record a signed decision and close phase |
| Payment gateway | Only if online card payments are in scope (current model is pay-on-receipt + POS cash/card) | — | Not required for the documented product scope |

## 8. Progress tracker

| Phase | Status | Completed on | Evidence / notes |
|---|---|---|---|
| 1. Quality gates, unit tests & CI baseline | Done | 2027-01-01 | 62 client tests (8 spec files), 142 backend tests (API integration 93), `verify.ps1` green (109 s), `ci.yml` added (first run: frontend passed; backend EF step missing runner user-secret fixed in `e556c6f`; run `53252066983` on `e556c6f`: **both jobs green**), signed-in QA passed and QA rows removed — see `TESTING.md` |
| 2. Session & access security | Done | 2027-01-02 | Migration `20270102051352_AddRefreshTokens` (26 tables); 167 backend tests, 99 client tests (12 spec files; statements 48.52%); `verify.ps1` green in 111 s; GitHub Actions run for the Phase 2 commit checked after push (recorded in `TESTING.md`/`PROJECT_STATUS.md`); live API QA 78/78; browser QA passed (reload restore, proactive refresh, 401 retry, logout, change-password, admin reset, revoked-session toast); DB restored to baseline, user's order untouched — see `TESTING.md` "Phase 2 live API QA"/"Phase 2 browser QA" |
| 3. Data integrity, concurrency & privacy | Planned | — | — |
| 4. Catalogue & admin completeness | Planned | — | — |
| 5. Pricing, quotes, deals & order notes | Planned | — | — |
| 6. Admin Orders, Roles, Users & audit | Planned | — | — |
| 7. Storefront experience completion | Planned | — | — |
| 8. POS depth, split payments, refunds & resilience | Planned | — | — |
| 9. Kitchen efficiency & printing/billing excellence | Planned | — | — |
| 10. Reports & dashboard analytics | Planned | — | — |
| 11. Design system, dark theme, accessibility & performance | Planned | — | — |
| 12. Customer accounts, loyalty & order history | Planned | — | — |
| 13. Production deployment & operations | Planned | — | — |
| 14. E2E expansion, visual regression & final release | Planned | — | — |
