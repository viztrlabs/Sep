# VizTR — Supabase Backend Integration & Setup Guide (Phases B1 & B2)

The VizTR frontend communicates exclusively with server-side Next.js API routes backed by Supabase Postgres, Auth, and segregated Storage buckets. When environment secrets are absent, the platform automatically stays in local preview mode; once configured, live persistence activates seamlessly with zero UI changes.

---

## 1. Required Environment Variables (Settings → Secrets or `.env.local`)

Configure these variables in your runtime environment (already declared in `.env.example`):

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public URL | Your Supabase project HTTPS URL (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Anon Key | Scoped client anon key for auth flows |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Secret | Service role key used strictly inside server-side `/app/api/*` routes |
| `NEXTAUTH_SECRET` | Server-only Secret | 32+ byte random secret signing encrypted HttpOnly session JWTs |
| `ADMIN_BOOTSTRAP_PASSCODE` | Server-only Secret | Initial Super Admin bootstrap passcode (optional if using Supabase Auth profiles) |

---

## 2. Database Migration Sequence (`supabase/migrations/`)

Apply all migrations in order via Supabase CLI (`supabase db push`) or the Supabase SQL Editor:

1. `0001_core_profiles_rbac.sql` — Profiles, 7-role RBAC helper functions, and `audit_logs`.
2. `0002_projects_services_experiences.sql` — Canonical 7-service `service_catalog`, `projects`, `project_memberships`, `experiences`, `experience_versions`, `experience_configs`, `publish_jobs`.
3. `0003_assets_storage_and_leads.sql` — `assets`, `enquiries`, `bookings`, `newsletter_subscribers`, `project_access_tokens`, `feature_flags`, `ga4_credentials`.
4. `0004_portfolio_cms_and_tours.sql` — Portfolio, CMS pages/sections, tours, scenes, hotspots, splat captures, notifications.
5. `0005_rls_policies_and_storage.sql` — Strict Row Level Security policies and base storage buckets.
6. `0006_security_rls_hardening.sql` — Additional RLS hardening policies.
7. `20261126_vr_sessions_realtime.sql` — Live VR/XR session tracking.
8. `0007_frontend_domain_alignment.sql` — Phase B1 alignment adding `project_services`, `deliverables`, `revision_approvals`, `time_logs`, `pano2vr_packages`, segregated storage buckets (`viztr-masters`, `viztr-derivatives`, `viztr-tours`), and strict RLS policies.
9. `0008_storage_and_asset_registry.sql` — Phase B2 alignment extending `public.assets` for segregated buckets, adding user preference columns on `public.profiles`, and adding project-member storage read policies for derivatives and tours.

---

## 3. Server-Side API Surface (Phases B1 & B2)

- `GET /api/backend/status` — Authenticated readiness probe returning non-sensitive boolean flags and active mode (`supabase` vs `local_preview`).
- `GET / POST /api/backend/workspace` — Tenant-isolated workspace hydration plus full server-side mutation sync for all 16 actions (`create_project`, `update_project_status`, `attach_project_service`, `update_project_service_status`, `create_experience`, `update_experience_config`, `publish_experience`, `submit_approval_decision`, `create_approval_request`, `log_hours`, `update_lead_status`, `create_meeting`, `toggle_feature_flag`, `end_vr_session`, `register_tour_package`, `update_user_profile`).
- `POST /api/backend/public-lead` — Rate-limited public lead/enquiry submission into `public.enquiries`.
- `POST /api/backend/client-access` — Anti-brute-force rate-limited SHA-256 verification of project access codes and scoped access tokens.
- `POST /api/backend/storage/sign-upload` — Staff-only server-signed uploads into `viztr-masters`, `viztr-derivatives`, and `viztr-tours` with strict filename sanitization, MIME/size limits (500 MB), and server-generated `<projectUuid>/<assetKind>/...` paths.
- `POST /api/backend/storage/sign-download` — Short-lived (120s) signed downloads with project membership verification; `viztr-masters` is strictly restricted to studio staff.
- `POST /api/auth/register` — Rate-limited live Supabase Auth account registration strictly bound to the non-privileged `client` role.

---

## 4. Verified Server-Side Security Controls

- **Zero Client-Side Secret Exposure:** `SUPABASE_SERVICE_ROLE_KEY` and `NEXTAUTH_SECRET` remain strictly server-side; zero Supabase client imports exist in browser UI components.
- **Fail-Closed Auth, RBAC & Origin Validation:** Protected backend routes enforce authenticated sessions (`requireAuth`), origin verification, rate limits, and per-action role/ownership checks.
- **Parameterized Queries & Input Sanitization:** All database operations use parameterized SDK queries, strict UUID/enum validation, and `sanitizeString`.
- **Segregated Storage & Path Confinement:** Uploaded filenames are sanitized, server paths are locked under `<projectUuid>/<assetKind>/`, traversal segments are blocked, and client roles cannot download master files.
