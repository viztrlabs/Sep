# VizTR Phase 02 — Complete API Authorization Inventory (113 / 113 Routes)

**Generated:** 2026-11-27  
**Phase:** Phase 02 — Security, Authentication, RBAC & Supabase RLS Hardening  
**Coverage:** 113 / 113 Next.js App Router API routes (`app/api/**/route.ts`)

## Summary Metrics

| Metric | Count | Status |
| --- | ---: | --- |
| Total API route files (`app/api/**/route.ts`) | 113 | 100% Inventoried |
| Authenticated / Secret / Token-Guarded Routes | 105 | Enforced |
| Explicitly Public Anonymous Endpoints (chat widget, forms, GTM config, tour view counter, public deliverables) | 8 | Rate-limited / Scoped |
| Project / Resource-Level Permission Checks (`verify*Access`) | 20 | Action-aware (`read`/`write`/`delete`/`publish`) |
| Routes Using User-JWT RLS Client (`getRouteClient`/`getUserClient`) | 10 | Zero silent service-role fallback |
| Routes Using Audited `getAdminServiceClient(reason)` | 2 | Explicit audit reason logged |
| Routes Using Raw Unaudited `getServiceClient()` | 0 | PASS (0 remaining) |
| Routes With `isDev` / `NODE_ENV !== "production"` Auth Bypasses | 0 | PASS (0 remaining) |
| Routes Using Legacy Non-Canonical `"user"` Role Strings in Guards | 0 | PASS (0 remaining) |

## Audited Service-Role Justification Register

The following endpoints intentionally use server-side elevated database access (`getAdminServiceClient` or `getSupabaseAdmin`), with explicit scope controls:

1. **`/api/experiences/public/[slug]`** (`getAdminServiceClient("experiences:public-read")`): Reads strictly published (`status = "published"`, `is_public = true`) experience records; if `xr_links` password protection is configured, requires a verified signed `HttpOnly` XR link session cookie (`verifyXRLinkSessionToken`). Never returns draft experiences or password hashes.
2. **`/api/deliverables/public/[id]`** (`getAdminServiceClient("deliverables:public-read")`): Reads strictly deliverables explicitly marked `metadata.public === true` (returns `404` for private/internal deliverables); rate-limited via `enforceRateLimitAsync`.
3. **`/api/chat/session`, `/api/chat/handoff`, `/api/chat/lead`, `/api/chat` (visitor flow)**: Public marketing visitor chat endpoints rate-limited via `applyRateLimit`, scoped strictly to validated opaque `sessionId` tokens (`isValidSessionId`).
4. **Admin / Super-Admin Management Routes (`requireAdmin` / `requireSuperAdmin`)**: Endpoints such as `/api/admin/*`, `/api/users`, `/api/clients`, `/api/user/approve`, `/api/user/register`, `/api/settings` enforce verified database role checks (`profiles.role` + `profiles.status === "active"`) in `lib/api-guard.ts` before invoking server-side Supabase operations.
5. **Client Portal & XR Link Verification (`/api/client-auth/verify`, `/api/xr-links/public/[slug]/verify`)**: Verify salted password/access-code hashes server-side (`verifyPasswordHash`) under distributed rate limiting (`enforceRateLimitAsync`), then issue signed, expiring, revocable `HttpOnly` cookies (`SameSite=Lax`, `Secure` in production).

## Complete 113-Route Authorization Ledger

| # | Route Path | HTTP Methods | Auth Guard | Allowed Global Roles | Project / Resource Check | DB / Service-Role Usage | Rate Limiting |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | `/api/activity` | GET, POST | requireAdmin, requireStaff, requireAuth | super_admin, admin / super_admin, admin, editor, team / authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 2 | `/api/admin/analytics/acquisition` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 3 | `/api/admin/analytics/audience` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 4 | `/api/admin/analytics/conversions` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 5 | `/api/admin/analytics/overview` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 6 | `/api/admin/analytics/pages` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 7 | `/api/admin/analytics/traffic` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 8 | `/api/admin/bookings/[id]/approve` | POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 9 | `/api/admin/bookings/[id]/reject` | POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 10 | `/api/admin/bookings/[id]` | GET, PATCH, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 11 | `/api/admin/bookings` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 12 | `/api/admin/features/[key]` | GET, PATCH, POST, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 13 | `/api/admin/features` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 14 | `/api/admin/ga4/credentials` | GET, POST, PUT, DELETE | requireSuperAdmin | super_admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimit |
| 15 | `/api/admin/ga4/credentials/set-active` | POST | requireSuperAdmin | super_admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 16 | `/api/admin/gtm/settings` | GET, POST | requireSuperAdmin | super_admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 17 | `/api/admin/live-chat/settings` | GET, POST | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 18 | `/api/admin/logs` | GET, POST, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 19 | `/api/admin/notifications` | GET, POST, DELETE | requireSuperAdmin, requireAuth | super_admin / authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 20 | `/api/admin/projects/[id]` | GET, PATCH, DELETE, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 21 | `/api/admin/projects` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 22 | `/api/admin/revenue` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 23 | `/api/admin/stats` | GET | requireAdmin | super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 24 | `/api/admin/telegram/status` | GET | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 25 | `/api/admin/telegram/test-topic` | POST | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 26 | `/api/admin/telegram/webhook` | POST | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 27 | `/api/admin/tours/[id]` | GET, PATCH, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 28 | `/api/admin/tours` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 29 | `/api/admin/users/[id]` | GET, PATCH, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 30 | `/api/admin/users` | GET | requireSuperAdmin | super_admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 31 | `/api/admin/vr-sessions` | GET, PATCH | requireSuperAdmin | super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 32 | `/api/admin/xr-links` | GET, POST | requireAdmin | super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 33 | `/api/ai` | GET, POST | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 34 | `/api/analytics/performance` | POST, GET | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 35 | `/api/analytics` | POST, GET | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 36 | `/api/assets/[id]/derivatives` | GET | requireAuth | authenticated (canonical non-public roles, scoped) | verifyResourceAccess | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 37 | `/api/assets/[id]/references` | GET, POST, DELETE | requireAuth | authenticated (canonical non-public roles, scoped) | verifyResourceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 38 | `/api/assets` | GET, POST, PUT, DELETE | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess, verifyResourceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 39 | `/api/auth/[...nextauth]` | Handler | NextAuth Handler | NextAuth auth flow | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 40 | `/api/blog` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 41 | `/api/chat/config` | GET | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 42 | `/api/chat/handoff` | POST | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 43 | `/api/chat/lead` | POST | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 44 | `/api/chat` | POST, GET | NextAuth Handler, requireAuth | NextAuth auth flow | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 45 | `/api/chat/session` | POST | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 46 | `/api/client-auth/verify` | POST | Client Portal Signed Cookie | client portal token | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimitAsync |
| 47 | `/api/clients` | GET, POST, PUT, DELETE | NextAuth Handler, requireStaff, requireAuth | NextAuth auth flow | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 48 | `/api/cms/config` | GET, PUT | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | applyRateLimit |
| 49 | `/api/collab` | GET | requireAuth | authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 50 | `/api/contact/[id]/respond` | POST | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 51 | `/api/contact/[id]` | PATCH, DELETE | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 52 | `/api/contact` | POST, GET | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 53 | `/api/deliverables/public/[id]` | GET | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | Audited `getAdminServiceClient(deliverables:public-read)` | enforceRateLimitAsync |
| 54 | `/api/deliverables` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin | verifyProjectAccess, verifyResourceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 55 | `/api/discovery` | GET, POST | requireAuth | super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 56 | `/api/editor-projects/[id]` | GET, PUT, DELETE | requireStaff, requireAuth | super_admin, admin, editor, team / super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 57 | `/api/editor-projects/[id]/scenes` | GET | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 58 | `/api/editor-projects` | GET, POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 59 | `/api/editor-setup` | POST | NextAuth Handler | NextAuth auth flow | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 60 | `/api/editor/launch-token` | POST, GET | requireStaff | super_admin, admin, editor, team | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 61 | `/api/editor/publish` | POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 62 | `/api/editor/sync` | GET, POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 63 | `/api/editor/versions` | GET, POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 64 | `/api/enterprise` | GET, POST | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 65 | `/api/experience-configs` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin | verifyExperienceAccess, verifyConfigAccess, verifyProjectAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 66 | `/api/experiences/[id]/status` | PATCH | requireAuth | super_admin,admin,editor,team | verifyExperienceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 67 | `/api/experiences/public/[slug]` | GET | XR Link Signed Cookie | public / XR link cookie | Global role / owner-scoped | Audited `getAdminServiceClient(experiences:public-read)` | enforceRateLimitAsync |
| 68 | `/api/experiences` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin | verifyProjectAccess, verifyExperienceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 69 | `/api/feedback` | GET, POST | requireAuth | authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 70 | `/api/forms/[type]` | POST | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimit |
| 71 | `/api/gtm/config` | GET | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 72 | `/api/hermes` | POST, GET | requireAdmin, requireAuth | super_admin, admin / authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 73 | `/api/media` | GET, POST, DELETE | requireStaff, requireAuth | super_admin, admin, editor, team / super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 74 | `/api/messaging/telegram` | POST | Telegram Webhook Secret | Telegram webhook secret | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 75 | `/api/pages` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin,editor / super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 76 | `/api/playcanvas/project` | GET | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 77 | `/api/portfolio/[slug]` | GET, PATCH, DELETE | requireAuth | super_admin,admin,editor / super_admin,admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 78 | `/api/portfolio` | GET, POST | requireAuth | super_admin,admin,editor | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 79 | `/api/project-members` | GET, POST, PUT, DELETE | requireAdmin, requireAuth | super_admin, admin / authenticated (canonical non-public roles, scoped) | verifyProjectAccess, verifyResourceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 80 | `/api/project-services/[id]` | PATCH | requireAuth | super_admin,admin,editor,team | verifyProjectAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 81 | `/api/project-services` | GET, POST | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 82 | `/api/projects/[id]/comments` | POST, GET, PATCH, DELETE | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 83 | `/api/projects/client` | GET | requireAuth | authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 84 | `/api/projects` | GET, POST, PUT, DELETE | requireStaff, requireAuth | super_admin, admin, editor, team / super_admin,admin | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 85 | `/api/services` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin / super_admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 86 | `/api/settings` | GET, POST, DELETE | requireSuperAdmin, requireAdmin | super_admin / super_admin, admin | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | Edge middleware rate limit |
| 87 | `/api/storage/[id]/signed-url` | GET | requireAuth | authenticated (canonical non-public roles, scoped) | verifyResourceAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 88 | `/api/storage` | POST, GET, DELETE | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimitAsync |
| 89 | `/api/storage/signed-url` | GET, POST | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 90 | `/api/telegram/webhook` | POST, GET | Telegram Webhook Secret | Telegram webhook secret | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | applyRateLimit |
| 91 | `/api/testimonials` | GET, POST, PUT, DELETE | requireAuth | super_admin,admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 92 | `/api/tour-packages` | GET, POST | requireAuth | super_admin,admin,editor,team | verifyExperienceAccess (action-aware) | User JWT RLS (`getRouteClient`/`getUserClient`) | Edge middleware rate limit |
| 93 | `/api/tour/ai` | POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 94 | `/api/tour/analytics` | GET | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 95 | `/api/tour/collab` | GET, POST, PATCH | requireAdmin, requireStaff | super_admin, admin / super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 96 | `/api/tour/export` | GET | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 97 | `/api/tour/floorplans` | GET, POST, PUT, DELETE | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 98 | `/api/tour/media` | GET, DELETE | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 99 | `/api/tour` | GET, PUT | requireStaff, requireAuth | super_admin, admin, editor, team / authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 100 | `/api/tour/settings` | GET, PUT | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 101 | `/api/tour/upload` | POST | requireStaff | super_admin, admin, editor, team | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimitAsync |
| 102 | `/api/tour/views` | GET, POST | Public (unauthenticated) | public (anonymous) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 103 | `/api/tours` | GET, POST, DELETE, PATCH | requireAdmin, requireStaff | super_admin, admin / super_admin, admin, editor, team | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 104 | `/api/user/approve` | POST | requireSuperAdmin, requireAuth | super_admin / authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 105 | `/api/user/enquiries` | GET, POST | requireSuperAdmin, requireAuth | super_admin / authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 106 | `/api/user/profile` | GET, PUT | requireAuth | authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 107 | `/api/user/register` | POST, GET | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 108 | `/api/users` | GET, POST, PUT, DELETE | requireAdmin | super_admin, admin | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |
| 109 | `/api/workspace/projects/[id]` | GET, POST | requireAuth | authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimitAsync |
| 110 | `/api/workspace` | GET | requireAuth | authenticated (canonical non-public roles, scoped) | Global role / owner-scoped | `getSupabaseAdmin` (explicit server-side/public/admin ops) | enforceRateLimit |
| 111 | `/api/xr-links/public/[slug]` | GET | XR Link Signed Cookie | public / XR link cookie | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 112 | `/api/xr-links/public/[slug]/verify` | POST | XR Link Signed Cookie | public / XR link cookie | Global role / owner-scoped | None (JSON/memory/proxy/NextAuth) | enforceRateLimitAsync |
| 113 | `/api/xr-links` | GET, POST, PATCH, DELETE | requireStaff, requireAuth | super_admin, admin, editor, team / authenticated (canonical non-public roles, scoped) | verifyProjectAccess (action-aware) | None (JSON/memory/proxy/NextAuth) | Edge middleware rate limit |

## Verification Notes

- Automated static invariants in `__tests__/security/phase02-security.test.ts` assert across all 113 `app/api/**/route.ts` files that zero `isDev` / `NODE_ENV !== "production"` auth bypasses, zero raw `getServiceClient()` imports/calls, and zero legacy `"user"` role checks remain.
- Runtime negative authorization tests (unauthenticated `401`, wrong role `403`, cross-project IDOR `403`, read-only client/viewer mutation denial `403`, rate-limit `429`) are verified in `__tests__/security/phase02-security.test.ts`.
