# VizTR — Phase 02 Staging Environment Verification & Read-Only Database Baseline

**Document Role:** Stage 1 & Stage 2 Verification Ledger (`docs/security/phase-02-staging-baseline.md`)  
**Execution Timestamp:** 2026-11-27  
**Overall Stage 1 Status:** **STOPPED / BLOCKED — NO STAGING SUPABASE CREDENTIALS LOADED IN RUNTIME**  
**Overall Stage 2 Status:** **BLOCKED PENDING STAGE 1** *(Repository-side expected baseline & read-only SQL inspection suite prepared below; zero database mutations performed)*  
**Production Access:** **NOT AUTHORIZED — VERIFIED ZERO PRODUCTION CREDENTIALS LOADED**

---

## 1. Stage 1 — Environment Isolation Verification Report

Per Phase 02 Stage 1 instructions (*"STOP if staging cannot be positively distinguished from production"*), a strictly read-only inspection of the container environment and workspace directory was executed without printing any secret values.

### 1.1 Active Environment Identity

| Check | Result | Verified Evidence |
|---|---|---|
| Active Supabase URL (`NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL`) | **UNSET** | Neither variable exists in `process.env` or any local `.env*` file. |
| Active Supabase Project Ref | **UNVERIFIED (NONE LOADED)** | Cannot extract or verify a staging project ref while URL is unset. |
| Active Database Connection (`DATABASE_URL` / `DIRECT_URL`) | **UNSET** | No PostgreSQL connection URI is loaded. |
| Workspace `.env*` Files Found | **Only `.env.example`** | Scanned workspace root and subdirectories (depth ≤ 3): zero `.env`, `.env.local`, `.env.development`, `.env.staging`, or `.env.production` files exist. |
| Production Credentials Check | **PASS (NONE LOADED)** | Verified zero production Supabase, Postgres, Upstash, or R2 credentials exist in `process.env` or on disk. |
| `NODE_ENV` | `development` | Verified from `process.env.NODE_ENV`. |
| Migration / DB Inspection Privileges | **UNVERIFIED (BLOCKED)** | Cannot verify PostgreSQL / Supabase inspection privileges until staging credentials are injected. |
| **Stage 1 Gate Verdict** | **STOPPED** | Staging Supabase cannot be positively identified or connected yet. Execution halted prior to Stage 2 live queries and Stage 3–4 changes per Stage 1 safety rule. |

### 1.2 Environment Variable Availability Matrix (Values Never Printed)

Cross-checked against `.env.example` and Phase 02 security requirements:

| Variable Name | Required For | Current Status | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Stage 1–2 & Runtime | `[UNSET]` | Must point strictly to **staging** Supabase project (`https://<staging-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Stage 2 & User-Scoped RLS Clients | `[UNSET]` | Required to verify user-scoped RLS enforcement (`getRouteClient`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Stage 2 Read-Only Inspection & Audited Admin Helpers | `[UNSET]` | Must belong strictly to the **staging** project ref (JWT `ref` claim must match `NEXT_PUBLIC_SUPABASE_URL`). |
| `DATABASE_URL` | Stage 2 Read-Only `information_schema` / `pg_policies` / `pg_proc` Inspection | `[UNSET]` | Staging Postgres URI (read-only role preferred for Stage 2; migration-capable staging role only after Stage 4 approval). |
| `NEXTAUTH_SECRET` | Phase 02 Encrypted HttpOnly JWT Cookies | `[UNSET]` | Required for fail-fast `lib/security/crypto.ts` validation. |
| `NEXTAUTH_URL` | Phase 02 Auth Callback & Cookie Binding | `[UNSET]` | Staging / dev preview URL. |
| `CREDENTIALS_ENCRYPTION_KEY` | Phase 02 Fail-Fast Crypto Validation | `[UNSET]` | Minimum 32-byte key required in non-dev environments. |
| `CLIENT_PORTAL_SECRET` | Phase 02 Signed Client Access & XR-Link Sessions | `[UNSET]` | Used for HMAC/JWT signing of revocable client portal cookies. |
| `UPSTASH_REDIS_REST_URL` | Phase 02 Distributed Rate Limiting | `[UNSET]` | Required to test distributed production rate limiter. |
| `UPSTASH_REDIS_REST_TOKEN` | Phase 02 Distributed Rate Limiting | `[UNSET]` | Paired with `UPSTASH_REDIS_REST_URL`. |
| `ADMIN_BOOTSTRAP_PASSCODE` | Staging Admin Seed / Verification | `[UNSET]` | Optional staging-only test setup. |
| `TELEGRAM_WEBHOOK_SECRET` | Phase 02 Webhook Header Validation | `[UNSET]` | Used to secure `/api/telegram/webhook` & `/api/messaging/telegram`. |

### 1.3 How to Unblock Stage 1 & Stage 2 Safely
Configure **staging-only** environment secrets in the runtime environment (never hardcode in code or commit `.env.local`) and confirm the **expected staging Supabase project ref** (e.g., `xyzstagingref`) so Stage 1 can positively assert:
1. `NEXT_PUBLIC_SUPABASE_URL` hostname matches the confirmed staging project ref.
2. The `ref` claim inside both `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` matches that exact staging project ref (and does **not** match any production ref).
3. `DATABASE_URL` host matches the same staging project ref.

---

## 2. Stage 2 — Repository-Side Expected Database Baseline (Ready for Staging Diff)

Because live staging credentials are not yet present in this runtime, **no live SQL queries have been run**. Below is the complete **expected database baseline** verified directly from `supabase/migrations/` (`0001`–`0005` + `20261126_vr_sessions_realtime.sql`), ready to compare 1-to-1 against the live staging database the moment Stage 1 clears.

### 2.1 Expected Migrations on Disk (6 Files)

| # | Migration File | Purpose |
|---|---|---|
| 1 | `0001_core_profiles_rbac.sql` | `profiles`, `audit_logs`, `set_updated_at()`, 4 RBAC `SECURITY DEFINER` helpers |
| 2 | `0002_projects_services_experiences.sql` | `service_catalog` (7 seeded rows), `projects`, `project_memberships`, `is_project_member()`, `experiences`, `experience_versions`, `experience_configs`, `publish_jobs` |
| 3 | `0003_assets_storage_and_leads.sql` | `assets`, `enquiries`, `bookings`, `newsletter_subscribers`, `project_access_tokens`, `feature_flags`, `ga4_credentials` |
| 4 | `0004_portfolio_cms_and_tours.sql` | `portfolio_items`, `cms_pages`, `cms_sections`, `tours`, `tour_scenes`, `tour_hotspots`, `splat_captures`, `notifications` |
| 5 | `0005_rls_policies_and_storage.sql` | Enables RLS on 24 tables, creates 33 table policies, provisions `viztr-public` & `viztr-private` buckets + 3 `storage.objects` policies |
| 6 | `20261126_vr_sessions_realtime.sql` | `vr_sessions`, enables RLS, creates 3 policies, adds to `supabase_realtime` publication |

### 2.2 Expected Tables, Key Security Columns & `CHECK` Constraints (25 Tables)

| Table | Migration | Key Ownership / Tenant / Security Columns | Expected Role / Status Constraints |
|---|---|---|---|
| `public.profiles` | `0001` | `id (auth.users)`, `role`, `status` | `role IN ('super_admin','admin','editor','team','viewer','client','public')`; `status IN ('active','invited','suspended','archived')` |
| `public.audit_logs` | `0001` | `actor_id`, `actor_role`, `action`, `resource_type`, `resource_id` | Immutable log (Super Admin select; staff insert) |
| `public.service_catalog` | `0002` | `id`, `slug`, `category`, `is_active` | `category IN ('studio','xr-world')`; 7 seeded rows (zero Pixel Streaming) |
| `public.projects` | `0002` | `id`, `client_id`, `created_by`, `access_code_hash`, `status` | `status IN ('draft','in_progress','client_review','approved','published','archived')` |
| `public.project_memberships` | `0002` | `project_id`, `user_id`, `member_role`, `granted_by` | `member_role IN ('owner','lead','editor','team','client','viewer')`; `UNIQUE (project_id, user_id)` |
| `public.experiences` | `0002` | `id`, `project_id`, `slug`, `service_type`, `status`, `visibility`, `created_by` | `status IN ('draft','preview','published','archived')`; `visibility IN ('private','unlisted','public')` |
| `public.experience_versions` | `0002` | `id`, `experience_id`, `version_number`, `published_by` | `UNIQUE (experience_id, version_number)` |
| `public.experience_configs` | `0002` | `id`, `experience_id`, `scene_config`, `updated_by` | `UNIQUE (experience_id)` |
| `public.publish_jobs` | `0002` | `id`, `experience_id`, `version_id`, `status`, `triggered_by` | `status IN ('queued','running','succeeded','failed')` |
| `public.assets` | `0003` | `id`, `project_id`, `experience_id`, `bucket_id`, `storage_path`, `visibility`, `uploaded_by` | `bucket_id IN ('viztr-private','viztr-public')`; `visibility IN ('private','public')` |
| `public.enquiries` | `0003` | `id`, `assigned_to`, `status` | Public insert; admin manage |
| `public.bookings` | `0003` | `id`, `scheduled_for`, `assigned_to`, `status` | Public insert; admin manage |
| `public.newsletter_subscribers` | `0003` | `id`, `email`, `status` | Public insert; admin manage |
| `public.project_access_tokens` | `0003` | `id`, `project_id`, `token_hash`, `scopes`, `expires_at`, `revoked_at` | SHA-256 hash only; admin manage |
| `public.feature_flags` | `0003` | `key`, `enabled`, `environment` | Staff select; Super Admin manage |
| `public.ga4_credentials` | `0003` | `id`, `encrypted_private_key`, `is_active` | Super Admin only |
| `public.portfolio_items` | `0004` | `id`, `slug`, `service_id`, `status` | Published public read; staff write |
| `public.cms_pages` | `0004` | `id`, `slug`, `status`, `updated_by` | Published public read; admin write |
| `public.cms_sections` | `0004` | `id`, `page_id`, `visible` | Visible public read; admin write |
| `public.tours` | `0004` | `id`, `project_id`, `experience_id`, `status` | Published/member read; **unscoped staff write (BUG)** |
| `public.tour_scenes` | `0004` | `id`, `tour_id`, `panorama_asset_id` | Published/member read; **unscoped staff write (BUG)** |
| `public.tour_hotspots` | `0004` | `id`, `scene_id`, `target_scene_id` | Published/member read; **unscoped staff write (BUG)** |
| `public.splat_captures` | `0004` | `id`, `project_id`, `experience_id`, `status` | Published/member read; **unscoped staff write (BUG)** |
| `public.notifications` | `0004` | `id`, `recipient_id`, `read_at` | Owner/admin select; owner update |
| `public.vr_sessions` | `20261126` | `id`, `user_id (TEXT)`, `status`, `experience_id` | **Broken `(auth.jwt() ->> 'role')` admin check (BUG)** |

### 2.3 Expected `SECURITY DEFINER` Functions & Verified Risks

| Function | Migration | Current Definition Summary | Verified Security Risk / Review Note |
|---|---|---|---|
| `public.current_user_role()` | `0001` | Reads `profiles.role` where `id = auth.uid() AND status = 'active'`, defaults `'public'`. `SET search_path = public`. | Safe baseline; verify `EXECUTE` grants on staging (`REVOKE ALL FROM PUBLIC; GRANT EXECUTE TO authenticated, anon` as needed). |
| `public.is_super_admin()` | `0001` | `current_user_role() = 'super_admin'`. | Safe baseline. |
| `public.is_admin_or_above()` | `0001` | `current_user_role() IN ('super_admin','admin')`. | Safe baseline; must replace broken `auth.jwt() ->> 'role'` in `vr_sessions`. |
| `public.is_staff()` | `0001` | `current_user_role() IN ('super_admin','admin','editor','team')`. | Safe as global-role check, **UNSAFE as sole write predicate** on project tables because it ignores project membership & project role. |
| `public.is_project_member(UUID)` | `0002` | `TRUE` if `projects.client_id = auth.uid()` OR `EXISTS` in `project_memberships`. | **CRITICAL FOR WRITE POLICIES:** Returns `TRUE` for `client` and `viewer`! Safe for `SELECT` read policies only; **MUST NOT** be used alone (or even combined only with `is_staff()`) to authorize writes/deletes/publishes because a staff user can hold `member_role = 'viewer'` on a specific project. |

### 2.4 Pre-Identified Policy Defects in `0005` & `20261126` (To Confirm Against Live Staging)

1. **Unscoped Staff Write Policies (Cross-Project Exposure):** `experience_configs_staff_write`, `experience_versions_write`, `publish_jobs_staff`, `assets_staff_write`, `tours_staff_write`, `tour_scenes_staff_write`, `tour_hotspots_staff_write`, and `splat_captures_staff_write` check only `public.is_staff()` with zero project membership or project permission check.
2. **Unscoped Staff Read Policy:** `experience_versions_read` allows any global staff member to read version snapshots across all projects regardless of membership.
3. **Project-Viewer Write Leak on `experiences`:** `experiences_staff_write` checks `is_staff() AND is_project_member(project_id)`, which permits writes even if that staff user was granted `member_role = 'viewer'` on the project.
4. **Unscoped Storage Policies (`storage.objects`):** `storage_private_staff_admin` grants every global staff user `FOR ALL` across the entire `viztr-private` bucket without path/project validation; `storage_public_staff_write` grants every staff user `FOR ALL` across the entire `viztr-public` bucket; `viztr-private` lacks a scoped `SELECT` policy for authorized project members using user-scoped JWTs.
5. **Broken `vr_sessions` Admin Policies:** `vr_sessions_select_own_or_admin` and `vr_sessions_update_own_or_admin` check `(auth.jwt() ->> 'role') IN ('super_admin','admin','service_role')`, which never matches real Supabase user JWTs (top-level JWT `role` is `'authenticated'`).

### 2.5 Code-vs-Schema Drift Reference (Deferred to Phase 03 — Do NOT Fix via Schema Redesign in Phase 02)
- **Tables queried by live code absent from `0001`–`0005`:** `"Project"`, `project_services`, `deliverables`, `asset_references`, `tour_packages`, `editor_scenes`, `editor_scene_versions`, `xr_links`, `project_comments`, `testimonials`, `blog_posts`.
- **Mismatched columns queried by live code:** `projects.lead_owner_id`/`due_date`/`budget_amount`/`progress`/`service_slug`/`cover_image_url`/`metadata`, `assets.bucket`/`asset_type`/`type`/`url`/`size`/`hash_sha256`/`asset_role`/`parent_asset_id`/`service_id`/`deliverable_id`/`version`/`thumbnail_url`, `experience_configs.config`, `notifications.user_id`, `bookings.scheduled_at`.
- **Phase 02 Rule (Correction D):** Live staging inspection will confirm whether any of those tables/columns already exist manually in staging (drift from migrations!). Phase 02 will fix authorization lookups strictly against verified existing columns without introducing a Phase 03 domain schema redesign.

---

## 3. Ready-to-Run Read-Only Stage 2 Inspection Queries (For Staging Execution Once Connected)

Once staging credentials are loaded and Stage 1 confirms staging identity, execute these **strictly read-only** SQL queries against staging and append the exact outputs to Section 4 of this document:

```sql
-- 1. Database identity & current role privileges (read-only)
SELECT current_database(), current_user, session_user, version();

-- 2. Applied Supabase migrations history
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

-- 3. All public tables, RLS status, and force-RLS status
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.relname;

-- 4. Public columns inventory (detect staging drift vs 0001-0005)
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 5. Existing RLS policies on public & storage schemas
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

-- 6. Database functions & SECURITY DEFINER / search_path / grants audit
SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer, p.proconfig AS config,
       pg_get_function_result(p.oid) AS returns
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;

-- 7. Distinct role values in profiles & project_memberships (aggregate counts only, no PII)
SELECT role, status, COUNT(*) FROM public.profiles GROUP BY role, status ORDER BY role, status;
SELECT member_role, COUNT(*) FROM public.project_memberships GROUP BY member_role ORDER BY member_role;

-- 8. Storage buckets & top-level object path prefix patterns (no sensitive content)
SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY id;
SELECT bucket_id,
       split_part(name, '/', 1) AS prefix_1,
       split_part(name, '/', 2) ~ '^[0-9a-fA-F-]{36}$' AS prefix_2_is_uuid,
       COUNT(*) AS object_count
FROM storage.objects
GROUP BY bucket_id, prefix_1, prefix_2_is_uuid
ORDER BY bucket_id, prefix_1;
```

---

## 4. Live Staging Inspection Results

*Pending Stage 1 unblock. This section will be populated with verified read-only outputs immediately after staging environment secrets are configured and staging identity is positively confirmed.*
