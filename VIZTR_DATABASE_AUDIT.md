# VizTR — Database Architecture & Schema Audit (`VIZTR_DATABASE_AUDIT.md`)

**Audit Date:** 2026-11-25  
**Active Production Database Target:** Supabase PostgreSQL (Authoritative relational data, auth & RLS) + Cloudflare R2 (Binary asset storage)

---

## 1. Critical Database Findings Summary

| Finding | Existing Files / Evidence | Status | Identified Problem | Proposed Solution | Risk | Priority |
|---|---|---|---|---|---|---|
| **Missing Migrations & Schema DDL** | No `/supabase/migrations/` or `/prisma/schema.prisma` exists in imported workspace (truncated at 999-file import limit). | `NOT IMPLEMENTED` (in repo) | Schema cannot be version-controlled, reproduced, or audited for FKs, indexes, triggers, or RLS policies directly from repo. | Author authoritative versioned SQL migration files (`supabase/migrations/0001_baseline_schema.sql`, `0002_rls_policies.sql`, `0003_indexes_and_triggers.sql`) and reconcile with live Supabase DB. | `CRITICAL` | `P0` |
| **Duplicate PascalCase vs snake_case Tables** | Code queries `projects` (7 refs) AND `Project` (1 ref in `app/experience/p/[projectId]/page.tsx`); `activity_logs` (2) AND `AuditLog` (3); `FormSubmission` (2). Prior audit also cites `"User"` and `"Service"`. | `DUPLICATED` | Split writes/reads between Prisma-origin PascalCase tables (`"Project"`, `"User"`, `"Service"`, `"AuditLog"`) and Supabase snake_case tables (`projects`, `user_profiles`, `services`, `activity_logs`). | Standardize 100% on snake_case PostgreSQL tables; migrate any legacy rows from `"Project"`/`"AuditLog"`/`"FormSubmission"` and drop or view-alias legacy names. | `CRITICAL` | `P0` |
| **Missing Core Commercial Entities** | Static/in-memory code in `app/api/services/route.ts`, `data/portfolio.ts`, `app/api/analytics/route.ts`, `app/client-dashboard/components/{Quote,Revision}Management.tsx`. | `NOT IMPLEMENTED` | No DB tables verified in code for `services` (catalog), `portfolio_projects`, `experience_versions`, `publish_jobs`, `quotes`, `invoices`, `contracts`, `milestones`, `revisions`, `analytics_events`, `qr_codes`. | Create normalized tables in migration `0001` with explicit foreign keys, check constraints, and `updated_at` triggers. | `HIGH` | `P0` |
| **Supabase Client Recovery Fallback** | `lib/supabase.ts`, `lib/supabase-admin.ts`, `lib/services/client.ts` (proxy stub). | `BROKEN` | `lib/services/client.ts` is a `makeSafeProxy` stub; without env vars, `lib/supabase.ts` silently returns empty mock arrays. | Implement strict `lib/services/client.ts` with user-scoped JWT client (respecting RLS) and server-only admin client (`SUPABASE_SERVICE_ROLE_KEY`), failing explicitly in production when unconfigured. | `CRITICAL` | `P0` |
| **Row Level Security (RLS) Unverified** | `app/experience/p/[projectId]/page.tsx` comments rely on RLS (`CLIENT_ONLY` vs `PUBLIC` project visibility), but no RLS SQL exists in repo. | `REQUIRES VERIFICATION` | Without verified RLS policies on `projects`, `experiences`, `assets`, `deliverables`, `clients`, `feedback`, anon or cross-tenant keys could read private client records. | Enable RLS on every public-schema table and enforce tenant isolation via `project_members` / `clients.user_id` + role claims. | `CRITICAL` | `P0` |
| **Local Filesystem & In-Memory Persistence** | `.data/analytics/events.jsonl`, `.data/tour/local-tour.json`, `.data/tour/views.json`; 10 API routes using module-level arrays. | `BROKEN` | Data is lost on every serverless cold start / redeploy and never shared across instances. | Replace all 14 routes with Supabase PostgreSQL queries + Cloudflare R2 object storage. | `HIGH` | `P0` |

---

## 2. Complete Inventory of Tables Referenced in Source Code (29 Tables)

| Table Name | `.from()` Refs | Category | Current Status | Target Disposition |
|---|---|---|---|---|
| `clients` | 1 | Core CRM | `PARTIALLY COMPLETE` | Retain & extend (`company`, `portal_enabled`, `user_id`) |
| `projects` | 7 | Core Platform | `PARTIALLY COMPLETE` | Canonical project table (`slug`, `visibility`, `client_id`, `access_code_hash`) |
| `Project` | 1 (`experience/p/[projectId]`) | Legacy Prisma | `DUPLICATED` | **Consolidate into `projects`** |
| `project_members` | 4 | Access Control | `PARTIALLY COMPLETE` | Canonical membership table (`project_id`, `user_id`, `role`) |
| `project_services` | 6 | Core Platform | `PARTIALLY COMPLETE` | Canonical Project ↔ Service junction (`project_id`, `service_id`, `status`) |
| `experiences` | 10 | Core XR Delivery | `PARTIALLY COMPLETE` | Canonical Experience entity (`project_id`, `project_service_id`, `slug`, `status`, `published_version_id`) |
| `experience_configs` | 6 | Core XR Delivery | `PARTIALLY COMPLETE` | Canonical versioned config (`experience_id`, `version`, `config_json`, `is_published`) |
| `assets` | 11 | Asset Pipeline | `PARTIALLY COMPLETE` | Canonical R2 asset registry (`project_id`, `r2_key`, `mime_type`, `size_bytes`, `visibility`) |
| `asset_references` | 4 | Asset Pipeline | `PARTIALLY COMPLETE` | Retain (prevents deleting assets referenced by live experiences) |
| `upload_sessions` | 8 | Chunked Upload | `PARTIALLY COMPLETE` | Retain & adapt for R2 multipart uploads |
| `deliverables` | 6 | Client Delivery | `PARTIALLY COMPLETE` | Retain (`project_id`, `asset_id`, `approval_status`, `version`) |
| `xr_links` | 2 | Publishing / QR | `PARTIALLY COMPLETE` | Unify with published experience URLs + password hash + expiry + QR metadata |
| `tour_packages` | 3 | Virtual Tour | `PARTIALLY COMPLETE` | Retain under Virtual Tour service experiences |
| `editor_projects`, `editor_scenes`, `editor_scene_versions`, `editor_branches` | 24 total | Creator Subsystem | `PARTIALLY COMPLETE` | Link via FK to `projects.id` and `experiences.id` (avoid isolated orphan projects) |
| `user_profiles` | 3 | Auth & RBAC | `PARTIALLY COMPLETE` | Extend with explicit `role` enum (`super_admin`, `admin`, `project_manager`, `creator`, `team_member`, `client`) |
| `activity_logs` / `AuditLog` | 2 / 3 | Observability | `DUPLICATED` | **Consolidate into `activity_logs` + `security_audit_logs`** |
| `feedback` | 2 | Client Review | `PARTIALLY COMPLETE` | Retain & link to `deliverables` / `experiences` + `revisions` |
| `admin_notifications` | 4 | Notifications | `PARTIALLY COMPLETE` | Generalize to `notifications` (`user_id`, `role_scope`, `read_at`) |
| `settings`, `ga4_credentials`, `revenue_metrics` | 5 / 6 / 3 | Platform Admin | `PARTIALLY COMPLETE` | Retain; encrypt `ga4_credentials.private_key` at rest |
| `conversations`, `messages`, `processed_updates` | 8 / 1 / 2 | Live Chat / Telegram | `PARTIALLY COMPLETE` | Retain for support & Telegram bridge |
| `FormSubmission` | 2 | Enquiries | `DUPLICATED` | **Consolidate into `enquiries`** (Contact, Quote, Discovery) |

---

## 3. Target Database Relationship Diagram (ERD)

```
┌─────────────────┐       ┌──────────────────────┐       ┌────────────────────────┐
│  user_profiles  │1    * │   project_members    │ *   1 │        projects        │
│─────────────────│───────│──────────────────────│───────│────────────────────────│
│ id (PK, auth)   │       │ id (PK)              │       │ id (PK, uuid)          │
│ email (UNIQUE)  │       │ project_id (FK)      │       │ slug (UNIQUE)          │
│ full_name       │       │ user_id (FK)         │       │ client_id (FK)         │
│ role (ENUM)     │       │ member_role (ENUM)   │       │ name, description      │
│ status          │       │ created_at           │       │ status, visibility     │
└────────┬────────┘       └──────────────────────┘       │ access_code_hash       │
         │ 1                                             │ cover_asset_id (FK)    │
         │                                               │ progress, budget       │
         │ *                                             └──┬──┬──┬──┬──┬──┬──────┘
┌────────▼────────┐                                         │  │  │  │  │  │
│     clients     │1────────────────────────────────────────┘  │  │  │  │  │
│─────────────────│ * (projects.client_id)                     │  │  │  │  │
│ id (PK)         │                                            │  │  │  │  │
│ user_id (FK)    │                                            │  │  │  │  │
│ company_name    │    ┌──────────────────────┐                │  │  │  │  │
│ contact_email   │    │  services (catalog)  │                │  │  │  │  │
└─────────────────┘    │──────────────────────│                │  │  │  │  │
                       │ id (PK)              │                │  │  │  │  │
                       │ slug (UNIQUE)        │                │  │  │  │  │
                       │ division (studio|xr) │                │  │  │  │  │
                       │ name, active         │                │  │  │  │  │
                       └──────────┬───────────┘                │  │  │  │  │
                                  │ 1                          │  │  │  │  │
                                  │ *                          │  │  │  │  │
                       ┌──────────▼───────────┐ 1              │  │  │  │  │
                       │   project_services   │◄───────────────┘  │  │  │  │
                       │──────────────────────│ *                 │  │  │  │
                       │ id (PK)              │                   │  │  │  │
                       │ project_id (FK)      │                   │  │  │  │
                       │ service_id (FK)      │                   │  │  │  │
                       │ status               │                   │  │  │  │
                       └──────────┬───────────┘                   │  │  │  │
                                  │ 1                             │  │  │  │
                                  │ *                             │  │  │  │
                       ┌──────────▼───────────┐                   │  │  │  │
                       │     experiences      │◄──────────────────┘  │  │  │
                       │──────────────────────│ *                    │  │  │
                       │ id (PK)              │                      │  │  │
                       │ project_id (FK)      │                      │  │  │
                       │ project_service_id   │                      │  │  │
                       │ slug (UNIQUE)        │                      │  │  │
                       │ title, status        │                      │  │  │
                       │ visibility           │                      │  │  │
                       │ published_version_id │                      │  │  │
                       └──┬───────┬───────┬───┘                      │  │  │
                          │ 1     │ 1     │ 1                        │  │  │
                          │ *     │ *     │ *                        │  │  │
        ┌─────────────────▼─┐ ┌───▼──────────────┐ ┌────────────────▼┐ │  │
        │experience_configs │ │  publish_jobs &  │ │    xr_links /   │ │  │
        │  & versions       │ │ preview_sessions │ │    qr_codes     │ │  │
        │───────────────────│ │──────────────────│ │─────────────────│ │  │
        │ id (PK)           │ │ id (PK)          │ │ id (PK)         │ │  │
        │ experience_id(FK) │ │ experience_id(FK)│ │ experience_id   │ │  │
        │ version_num       │ │ status, log      │ │ short_slug      │ │  │
        │ config_json       │ │ published_by     │ │ password_hash   │ │  │
        │ is_published      │ │ published_at     │ │ expires_at      │ │  │
        └───────────────────┘ └──────────────────┘ └─────────────────┘ │  │
                                                                       │  │
  ┌────────────────────────┐   ┌────────────────────────┐   ┌──────────▼──▼─────────┐
  │ assets & upload_sess.  │   │ deliverables, feedback │   │ Commercial & Ops      │
  │────────────────────────│◄──│ milestones, revisions  │◄──│───────────────────────│
  │ id (PK), project_id(FK)│   │────────────────────────│   │ quotes, invoices,     │
  │ r2_bucket, r2_key      │   │ id (PK), project_id(FK)│   │ contracts, enquiries, │
  │ mime_type, size_bytes  │   │ asset_id (FK)          │   │ portfolio_projects,   │
  │ visibility (priv|pub)  │   │ approval_status        │   │ cms_sections,         │
  │ asset_references (M:N) │   │ revision_notes         │   │ analytics_events,     │
  └────────────────────────┘   └────────────────────────┘   │ activity_logs         │
                                                            └───────────────────────┘
```

---

## 4. Required Database Migration Plan

1. **Migration 0001 — Core Schema Unification:** Create/reconcile `user_profiles`, `clients`, `services` (seeded with 4 Studio + 5 XR World services — **excluding Pixel Streaming**), `projects`, `project_members`, `project_services`, `experiences`, `experience_configs`, `experience_versions`, `publish_jobs`, `xr_links`.
2. **Migration 0002 — Assets, Deliverables & Client Operations:** Create/reconcile `assets`, `asset_references`, `upload_sessions`, `deliverables`, `milestones`, `feedback`, `revisions`, `quotes`, `invoices`, `contracts`, `enquiries`.
3. **Migration 0003 — CMS, Portfolio & Analytics:** Create `portfolio_projects`, `cms_sections`, `cms_revisions`, `blog_posts`, `testimonials`, `analytics_events`, `activity_logs`, `security_audit_logs`, `notifications`, `settings`, `ga4_credentials`.
4. **Migration 0004 — Indexes & Constraints:** Composite indexes on `(project_id, status)`, `(experience_id, version_num)`, unique indexes on `projects.slug`, `experiences.slug`, `portfolio_projects.slug`, `services.slug`, and foreign keys with `ON DELETE RESTRICT` for referenced assets.
5. **Migration 0005 — Row Level Security (RLS):** Enforce strict policies so:
   - Public `anon` can ONLY read `portfolio_projects` (`visibility='public'`), `cms_sections` (`published`), and `experiences` / `experience_configs` where `status='published'` AND `visibility='public'`.
   - `client` role can ONLY read/comment on rows linked to their `client_id` / `project_members` membership.
   - `team_member` / `creator` / `project_manager` can access assigned projects.
   - `admin` / `super_admin` have controlled administrative access audited to `security_audit_logs`.
