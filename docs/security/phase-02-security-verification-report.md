# VizTR — Phase 02 Security Verification Report

**Date:** 2026-11-27  
**Phase:** Phase 02 — Security, Authentication, RBAC & Supabase RLS Hardening  
**Overall Phase Status:** **STAGE 3 & STAGE 4 CODE/SQL COMPLETE & VERIFIED — LIVE STAGING DB VERIFICATION & MIGRATION `0006` EXECUTION PENDING STAGING SECRETS & EXPLICIT APPROVAL**  
*(Per Phase 02 governance rules, Phase 02 is **NOT** declared closed until Stage 2 live staging baseline and live staging RLS verification of `0006` complete under explicit approval.)*

---

## 1. Stage-by-Stage Execution Summary

| Stage | Scope | Status | Evidence |
| --- | --- | --- | --- |
| **Stage 1** | Environment isolation verification | **STOPPED / RECORDED** | `docs/security/phase-02-staging-baseline.md` confirms zero staging or production secrets are loaded in the current workspace container (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `UPSTASH_REDIS_REST_URL` all `[UNSET]`). Zero production credentials present. |
| **Stage 2** | Read-only live staging database inspection | **PENDING STAGING SECRETS** | Repository migration baseline (`0001`–`0005` + `20261126_vr_sessions_realtime.sql`) documented in `docs/security/phase-02-staging-baseline.md` alongside 8 ready-to-run read-only SQL inspection queries. No database was queried or modified. |
| **Stage 3** | Application-layer auth, unified 7-role RBAC, project-level permissions, full 113-route API hardening, client access-code/XR-link security, Upstash distributed rate limiting, fail-fast secrets, baseline CSP | **COMPLETE & VERIFIED** | All 11 core security modules + 38 hardened API routes implemented; 113/113 API route authorization ledger complete; 11/11 runtime security checks passing; `compile_applet` (`next build`) and `lint_applet` (`next lint`) passing. |
| **Stage 4** | Author `0006_security_rls_hardening.sql` + rollback for review (**DO NOT execute**) | **COMPLETE (REVIEW-ONLY)** | `supabase/migrations/0006_security_rls_hardening.sql` and `supabase/migrations/0006_security_rls_hardening.rollback.sql` authored and statically verified. **NOT executed against staging or production.** |
| **Stage 5** | Full API authorization inventory, security test suite, build/lint verification, verification report | **COMPLETE (APP-LAYER)** | `docs/security/phase-02-api-auth-inventory.md`, `__tests__/security/phase02-security.test.ts`, runtime security suite (11/11 PASS), `compile_applet` PASS, `lint_applet` PASS. Live staging DB matrix tests remain pending staging credentials. |

---

## 2. Stakeholder Corrections Verification (A–E)

| Correction | Requirement | Implementation & Verification | Status |
| --- | --- | --- | --- |
| **A — Permission-Aware RLS & App Access** | Never grant write/delete/publish to `client`/`viewer` or read-only project members via `is_project_member()`. | Implemented `canPerformProjectAction(globalRole, memberRole, action)` in `lib/rbac.ts`, action-aware `verifyProjectAccess(..., requiredAction)` in `lib/auth/project-access.ts`, and PostgreSQL `public.project_member_role(UUID)` + `public.has_project_permission(UUID, TEXT)` in `0006_security_rls_hardening.sql` splitting `FOR ALL` into explicit `SELECT` / `INSERT` / `UPDATE` / `DELETE` policies. Verified at runtime (Check #2 & #3 PASS). | **IMPLEMENTED (SQL Pending Live Staging Test)** |
| **B — Server-Side Supabase JWT Lifecycle** | Never expose Supabase tokens in client `session`; refresh server-side in encrypted `HttpOnly` NextAuth JWT cookie; fail closed on refresh failure. | `lib/auth.ts` persists `supabaseAccessToken`/`supabaseRefreshToken`/`supabaseExpiresAt` strictly inside encrypted `HttpOnly` JWT, refreshes via `refreshSupabaseAccessToken()`, sets `authError: 'RefreshAccessTokenError'` on failure, and defensively deletes any token properties in `session` callback. `lib/api-guard.ts` extracts tokens server-side via `getToken({ req })` and rejects `RefreshAccessTokenError`. Verified at runtime (Check #10 PASS). | **VERIFIED** |
| **C — Signed, Expiring, Revocable Client & XR Tokens** | Replace plain/base64 cookies and plaintext code checks with hashed verification + signed expiring revocable `HttpOnly` cookies + distributed rate limits. | `lib/client-auth.ts` issues HMAC-SHA256 signed, expiring, revocable `CLIENT_PORTAL_COOKIE` and per-slug `viztr-xr-link-*` cookies with DB `project_access_tokens.revoked_at` lookup when Supabase is configured. `lib/security/crypto.ts` implements `hashPasswordScrypt` (`scrypt:v1`) and constant-time `verifyPasswordHash`. `/api/client-auth/verify` and `/api/xr-links/public/[slug]/verify` enforce `enforceRateLimitAsync`. Verified at runtime (Check #5, #6, #7 PASS). | **VERIFIED** |
| **D — Strict Existing Schema Scope (No Phase 03 Drift)** | Query strictly existing `0001`–`0005` + `20261126` schema (`projects.created_by`, `projects.client_id`, `project_memberships.member_role`, `projects.access_code_hash`, `project_access_tokens`). | `lib/auth/project-access.ts` queries `projects.id, client_id, created_by` and `project_memberships.id, member_role`. Migration `0006` operates solely on existing `0001`–`0005` + `20261126` tables and `storage.objects`. Zero Phase 03 tables/columns introduced. | **VERIFIED** |
| **E — Zero Scope Creep** | Do not touch IWSDK/SparkJS, PlayCanvas/SuperSplat/Pano2VR runtimes, Cloudflare R2, `bun.lock`, package manager, or UI redesigns. | Zero modifications to `package.json`, `bun.lock`, EngineBridge, PlayCanvas, SuperSplat, Pano2VR, IWSDK, SparkJS, or dashboard UI components. | **VERIFIED** |

---

## 3. Automated Verification Results

### 3.1 Runtime & Static Security Verification Suite (11 / 11 PASS)

Executed against compiled TypeScript modules (`lib/rbac.ts`, `lib/security/crypto.ts`, `lib/security/rate-limit.ts`, `lib/client-auth.ts`, `lib/services/client.ts`, `lib/auth/project-access.ts`, `lib/auth.ts`, `middleware.ts`), `supabase/migrations/0006_security_rls_hardening.sql`, `0006_security_rls_hardening.rollback.sql`, and all 113 `app/api/**/route.ts` files:

1. **PASS** — Unified 7-role RBAC canonical roles (`super_admin`, `admin`, `editor`, `team`, `viewer`, `client`, `public`) & fail-closed normalization/route access
2. **PASS** — Permission-aware project action matrix denies `client`/`viewer`/`public` and read-only project-`viewer`/`client` staff on all `write`/`delete`/`publish` actions
3. **PASS** — `verifyProjectAccess` fails closed for non-admin mutations and unconfigured DB
4. **PASS** — Zero silent service-role fallback (`getUserClient`/`getRouteClient` return `null` without valid JWT; `getAdminServiceClient` requires non-empty `auditReason`)
5. **PASS** — Crypto salted `scrypt:v1` hashing, constant-time `verifyPasswordHash`, and fail-fast production secret validation (`NODE_ENV === 'production'`)
6. **PASS** — Client Portal & XR Link signed, expiring, revocable tokens (tamper, expiry, revocation, and slug-mismatch rejection)
7. **PASS** — Distributed Upstash Redis REST `/pipeline` rate limiting & `429` + `Retry-After` enforcement
8. **PASS** — Migration `0006` & rollback SQL static invariants (`project_member_role`, `has_project_permission`, `extract_storage_project_id`, `SET search_path = public`, `REVOKE ALL ON FUNCTION`, split `INSERT`/`UPDATE`/`DELETE` policies, `is_admin_or_above()` on `vr_sessions`, zero `(auth.jwt() ->> 'role')` in active SQL)
9. **PASS** — Full 113 / 113 API route static security invariants: **0** `isDev` / `NODE_ENV !== 'production'` auth bypasses, **0** raw `getServiceClient()` imports/calls, **0** legacy `'user'` role strings in `requireAuth()`
10. **PASS** — NextAuth runtime token isolation (`supabaseAccessToken` / `supabaseRefreshToken` never exposed on `session` or `session.user`) & demo login permanently disabled (`getDemoAuthUser` returns `null`)
11. **PASS** — Edge middleware fail-closed protection (`/admin/*`, `/app/*`, `/editor/*`, `/builder/*`, `/creator/*`, `/api/admin/*`), removal of unverified 28-char Bearer passthrough, and baseline CSP + security headers

*(Note: Full Jest suite `__tests__/security/phase02-security.test.ts` is also written and ready for CI/local Jest environments; `jest` / `jest-environment-jsdom` are not installed in this container's `node_modules` and `package.json` was intentionally left untouched per scope lock.)*

### 3.2 Build, Lint & Scoped TypeScript Verification

- **`compile_applet` (`next build`):** **PASS** — `Build succeeded - the applet is compiled`
- **`lint_applet` (`next lint`):** **PASS** — `Linting completed successfully`
- **Scoped `tsc --noEmit` on Phase 02 core modules:** **0 errors** across all 11 core security files (`lib/rbac.ts`, `lib/auth.ts`, `lib/api-guard.ts`, `lib/client-auth.ts`, `lib/xr-links-store.ts`, `lib/security/crypto.ts`, `lib/security/rate-limit.ts`, `lib/services/client.ts`, `lib/auth/project-access.ts`, `middleware.ts`) and all newly fixed route defects (`app/api/activity/route.ts`, `app/api/xr-links/route.ts`, `app/api/projects/client/route.ts`).

---

## 4. Mandatory Exit Gates Status (9 / 9 Tracked)

| Gate | Description | App / Repo Layer | Live Staging DB Layer |
| --- | --- | --- | --- |
| **Gate 1** | Staging baseline documented & environment isolated from production | **PASS** (zero prod secrets; isolation documented) | **PENDING** (awaiting staging env secrets) |
| **Gate 2** | Permission-aware RLS (`has_project_permission`) denies client/viewer/non-member mutations | **PASS** (app matrix + `0006` SQL verified) | **PENDING** (awaiting staging approval & live SQL test) |
| **Gate 3** | Zero silent service-role fallback (`getUserClient`/`getRouteClient` strict JWT RLS) | **PASS** (0 raw `getServiceClient()` across 113 routes) | **PENDING** (awaiting live Supabase JWT session test) |
| **Gate 4** | `vr_sessions` RLS fixed (`is_admin_or_above()`) & storage bucket policies path-scoped | **PASS** (`0006` SQL authored & statically verified) | **PENDING** (awaiting staging migration `0006` execution) |
| **Gate 5** | Full 113-route API authorization inventory & negative authz coverage | **PASS** (113/113 routes inventoried & hardened) | **PENDING** (live staging e2e smoke checks) |
| **Gate 6** | Client portal & XR link tokens hashed, signed, expiring, revocable, rate-limited | **PASS** (runtime verified) | **PENDING** (live DB `project_access_tokens` revocation check) |
| **Gate 7** | Distributed Upstash Redis rate limiting & fail-fast production secrets | **PASS** (runtime verified with mocked Upstash pipeline + prod throw test) | **PENDING** (staging Upstash env verification) |
| **Gate 8** | Edge middleware fail-closed + baseline CSP preserving PlayCanvas/Pano2VR/Supabase | **PASS** (verified + `next build` passes) | **PENDING** (staging browser header smoke check) |
| **Gate 9** | Zero scope creep & clean build/lint | **PASS** (`compile_applet` + `lint_applet` PASS; zero untouched systems modified) | **N/A** |

---

## 5. Required Next Steps to Close Phase 02 on Staging

1. **Inject dedicated staging environment secrets** (never production): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (or `DIRECT_URL`), `NEXTAUTH_SECRET`, `CLIENT_PORTAL_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
2. **Run Stage 2 read-only inspection queries** from `docs/security/phase-02-staging-baseline.md` against staging and verify actual schema/policies/storage paths match `0001`–`0005` + `20261126`.
3. **Review and explicitly approve** `supabase/migrations/0006_security_rls_hardening.sql` (with `0006_security_rls_hardening.rollback.sql` on standby) for staging execution.
4. **Execute live staging RLS role-matrix verification** (all 7 global roles × project member roles × `SELECT`/`INSERT`/`UPDATE`/`DELETE` on core tables, `vr_sessions`, and `storage.objects`) and close Gates 1–8.
