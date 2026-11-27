# VizTR — Security, Authentication & RBAC Audit (`VIZTR_SECURITY_AUDIT.md`)

**Audit Date:** 2026-11-25  
**Scope:** Authentication flows, server-side authorization guards, middleware, API endpoints, client portal access, file storage boundaries, secrets management, XSS/input validation, and RBAC matrix.

---

## 1. Critical Security Findings (Verified Against Source Code)

| Finding | Existing Files / Modules | Status | Evidence | Identified Problem | Proposed Solution | Risk | Priority |
|---|---|---|---|---|---|---|---|
| **Permissive API Auth Guard (Recovery Stub)** | `lib/api-guard.ts` (lines 12–21), `app/api-guard.ts` | `BROKEN` | `requireAuth()` and `requireSuperAdmin()` unconditionally return `{ authorized: true, user: { id: 'dev-user', role: 'super_admin' } }` without checking any session or token, and omit `error`/`userId`/`role`/`supabaseAccessToken` expected by 94 API routes. | Every admin, project, client, asset, and credential API endpoint is effectively unauthenticated in the current workspace! | Replace `lib/api-guard.ts` with real NextAuth JWT + Supabase token verification returning `{ userId, role, email, supabaseAccessToken, error }`, rejecting missing/invalid sessions with `401` and insufficient roles with `403`. | `CRITICAL` | `P0` |
| **Unverified Credentials Auth & Hardcoded Secret Fallback** | `lib/auth.ts` (lines 4–24) | `BROKEN` | `secret: process.env.NEXTAUTH_SECRET || 'viztr-dev-secret-change-in-production'`; `authorize()` returns a user for ANY email without verifying password hash. | Complete authentication bypass + predictable JWT signing secret if env var is omitted. | Verify credentials against Supabase Auth (`signInWithPassword`) or server-side `scrypt`/`bcrypt` password hashes; require `NEXTAUTH_SECRET` in production (in-memory random bytes fallback only for local dev). | `CRITICAL` | `P0` |
| **Missing Route Middleware** | `middleware.ts` (absent after 999-file import truncation) | `NOT IMPLEMENTED` | File does not exist at repo root; `__tests__/middleware.test.ts` expects it. | Protected routes (`/admin/*`, `/app/*`, `/client-dashboard/*`, `/creator/*`) have zero edge/middleware redirect or security header enforcement. | Re-implement `middleware.ts` verifying NextAuth JWT & client portal cookie on protected route prefixes, enforcing role-based redirects, and applying security headers (`X-Content-Type-Options`, `Referrer-Policy`, CSP). | `CRITICAL` | `P0` |
| **Unauthenticated Tour Export & Analytics Routes** | `app/api/tour/export/route.ts`, `app/api/tour/analytics/route.ts`, `app/api/tour/views/route.ts` | `BROKEN` | Zero auth checks on `GET /api/tour/export` and `GET /api/tour/analytics`. | Unauthenticated visitors can download internal tour ZIP packages and read private analytics. | Protect `tour/export` and `tour/analytics` with `requireAuth` + project membership verification; restrict `tour/views` to rate-limited public view increments on published slugs only. | `HIGH` | `P0` |
| **Stubbed Project & Tenant Ownership Checks** | `lib/auth/project-access.ts`, `lib/client-auth.ts`, `lib/client-directory.ts` | `MOCK IMPLEMENTATION` | Currently `makeSafeProxy` stubs due to import truncation. `verifyProjectAccess()` and `verifyExperienceAccess()` return `undefined` (which can fail open or crash!). | Cross-tenant IDOR risk: one client could inspect another client's project, deliverables, or private files if ownership checks are not enforced server-side. | Implement strict server-side `verifyProjectAccess(userId, projectId, role)` querying `projects` + `project_members` + `clients`, and enforce `client_id` scoping + PostgreSQL RLS on all client queries. | `CRITICAL` | `P0` |
| **Client Access Code Security** | `app/api/client-auth/verify/route.ts`, `app/client-access/page.tsx` | `PARTIALLY COMPLETE` | Compares plaintext `portalAccessCode` via stubbed `listClientDirectory`; `createClientPortalToken` is stubbed; rate limit (`lib/rate-limit.ts`) is currently a no-op stub. | Plaintext access codes + non-functional rate limiting allow brute-force enumeration. | Store hashed access codes (`scrypt`/HMAC-SHA256), enforce strict per-IP/project rate limiting (Upstash Redis / DB sliding window), and issue signed short-lived `HttpOnly; Secure; SameSite=Lax` (or `None; Partitioned` for embedded previews) tokens scoped to a single `projectId`. | `HIGH` | `P0` |
| **Private File Exposure Risk** | `app/api/storage/route.ts`, `app/api/storage/signed-url/route.ts`, `lib/storage.ts` | `PARTIALLY COMPLETE` | `lib/storage.ts` is stubbed; no verified server-side check ensuring private project assets (`visibility='private'`) cannot be fetched via public URLs. | Private client deliverables, CAD files, or unapproved renders could leak if stored in a public bucket. | Store private project assets in a **private Cloudflare R2 bucket** served exclusively through short-lived (e.g., 15-minute) presigned URLs issued after `verifyProjectAccess` passes; reserve public CDN prefix strictly for published public experiences and public portfolio assets. | `CRITICAL` | `P0` |
| **GA4 Private Key Storage** | `app/api/admin/ga4/credentials/route.ts`, `components/admin/GA4CredentialsTab.tsx` | `PARTIALLY COMPLETE` | `GET /api/admin/ga4/credentials` returns `privateKey` directly to the browser (rendered with "Show/Copy" button in `GA4CredentialsTab.tsx:335`). | Sending raw PEM service account private keys to the client browser exposes high-privilege cloud credentials to XSS or session theft. | Encrypt `private_key` at rest on the server (`AES-256-GCM` using server env key), never return raw `privateKey` in `GET` responses (return masked fingerprint only), and allow write-only rotation. | `HIGH` | `P1` |
| **Rate Limiting Stubbed** | `lib/rate-limit.ts` | `MOCK IMPLEMENTATION` | 2-line stub returning `null` (allows unlimited requests). | Public auth, client-access, contact, chat, and XR password-verify endpoints are unprotected against brute force and spam. | Implement sliding-window rate limiter backed by Upstash Redis (when configured) with safe in-memory fallback per route tier. | `HIGH` | `P1` |
| **Inline Script & Rich Text Sanitization** | `app/layout.tsx`, `lib/sanitize-rich-text.ts`, `components/analytics/GoogleAnalytics.tsx` | `REQUIRES VERIFICATION` | `GoogleAnalytics.tsx:23` interpolates `measurementId` into `initScript.innerHTML`. | If `measurementId` ever came from untrusted input, script injection would be possible. | Validate `measurementId` against strict `/^G-[A-Z0-9]+$/` and GTM container ID against `/^GTM-[A-Z0-9]+$/`; keep `sanitizeRichText` strict on CMS HTML fields. | `MEDIUM` | `P1` |

---

## 2. Target User Role & Permission Matrix (RBAC)

Roles supported across unified NextAuth + Supabase Auth + PostgreSQL RLS:
- **SA** = Super Admin (`super_admin`)
- **AD** = Admin (`admin`)
- **PM** = Project Manager (`project_manager`)
- **CR** = Designer / Creator (`creator`)
- **TM** = Team Member (`team_member`)
- **CL** = Client (`client`)
- **PV** = Public Visitor (`public`)

Legend: `CRUD` = Full Create/Read/Update/Delete | `R(A)` = Read Assigned Only | `R(O)` = Read Own/Tenant Only | `R(P)` = Read Published/Public Only | `W(A)` = Write Assigned Only | `W(O)` = Write Own Only | `—` = Denied (`403`)

| Domain / Resource | SA | AD | PM | CR | TM | CL | PV |
|---|---|---|---|---|---|---|---|
| **Public Website & Portfolio (Published)** | CRUD | CRUD | R | R | R | R(P) | R(P) |
| **CMS Content & Site Config** | CRUD + Publish | CRUD + Publish | R | R | — | — | R(P) |
| **Users & Role Assignments** | CRUD (All) | R / Manage ≤PM | — | — | — | Self Profile | — |
| **Clients (CRM)** | CRUD | CRUD | R(A) | R(A) | — | R(O) | — |
| **Projects** | CRUD | CRUD | CRUD(A) | R(A) | R(A) | R(O) | — |
| **Project Services (4 Studio + 5 XR)** | CRUD | CRUD | CRUD(A) | R(A) | R(A) | R(O) | — |
| **Experiences & Configurations** | CRUD | CRUD | CRUD(A) | CRUD(A) | R(A) | R(O, Preview) | R(P) |
| **Creator / Editor Tools (PlayCanvas/Tour/Splat)** | Full | Full | Edit(A) | Edit(A) | View(A) | — | — |
| **Experience Publishing & QR Codes** | Publish/Revoke | Publish/Revoke | Publish(A) | Preview(A) | — | View/Share(O) | View(P) |
| **Assets & R2 Storage** | CRUD + Quotas | CRUD | CRUD(A) | Upload/Edit(A) | R(A) | Download Authorized(O) | Public Published Only |
| **Deliverables, Milestones & Approvals** | CRUD | CRUD | CRUD(A) | Upload(A) | R(A) | View + Approve/Request Revision(O) | — |
| **Comments & Feedback** | CRUD | CRUD | CRUD(A) | CRUD(A) | CRUD(A) | Create/Read(O) | — |
| **Enquiries, Quotes, Invoices, Contracts** | CRUD | CRUD | R(A) | — | — | View/Accept Own(O) | Submit Enquiry/Quote |
| **Platform Analytics & GA4 Credentials** | CRUD + Creds | Read | Read(A) | — | — | Own Experience Views(O) | — |
| **Security Logs, API Monitoring, System Settings** | Full | Read-Only Logs | — | — | — | — | — |

---

## 3. Mandatory Security Safeguards for Implementation

1. **Zero Frontend-Only Security:** Every API route and Server Action enforces `requirePermission(req, permission, resourceContext)` on the server AND passes the user's scoped JWT to Supabase so PostgreSQL RLS acts as defense-in-depth.
2. **Tenant Isolation Guarantee:** Client APIs (`/api/projects/client`, `/api/deliverables`, `/api/feedback`, `/api/storage/signed-url`) always derive the caller's `clientId` / `projectIds` from the verified server session — never trusting a client-supplied `clientId` query parameter.
3. **Secret Hygiene:** Zero secrets in client bundles (`NEXT_PUBLIC_*` strictly for public URLs/flags); GA4 private keys encrypted at rest and write-only in UI; `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXTAUTH_SECRET`, `CLIENT_PORTAL_SECRET` strictly server-side.
4. **Immutable Audit Trail:** All role changes, credential updates, project publishes, link revocations, client access-code verifications, and failed logins write to `security_audit_logs`.
