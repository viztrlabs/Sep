# VizTR — Current Architecture Audit (`VIZTR_CURRENT_ARCHITECTURE.md`)

**Audit Date:** 2026-11-25  
**Scope:** Full source-code verification of the imported VizTR Next.js 15 / React 19 / Tailwind CSS v4 codebase  
**Status Taxonomy:** `COMPLETE` | `PARTIALLY COMPLETE` | `BROKEN` | `MOCK IMPLEMENTATION` | `NOT IMPLEMENTED` | `DUPLICATED` | `DEPRECATED` | `REQUIRES VERIFICATION`

---

## 1. Critical Baseline Discovery: 999-File Import Truncation

Before interpreting any subsystem, one foundational workspace condition must be documented with factual precision:

| Module / Directory | Status | Evidence | Impact |
|---|---|---|---|
| Workspace import boundary | `PARTIALLY COMPLETE` | Original GitHub import truncated alphabetically after `lib/3d/bridge/adapters/ThreeEngineAdapter.ts`. | Missing original `/public/*`, `/supabase/*` (SQL migrations & RLS), `/prisma/*`, `/scripts/*`, `/types/*`, `middleware.ts`, and ~110 original `lib/*` modules. |
| `lib/3d/ar/*` & `lib/3d/bridge/adapters/*` | `COMPLETE` (Original) | 6 original files intact: `enhanced-ar-session-manager.ts` (487L), `IWSDKEngineAdapter.ts` (943L), `PlayCanvasEngineAdapter.ts` (880L), `ThreeEngineAdapter.ts` (716L), `MarzipanoEngineAdapter.ts` (394L), `SplatEngineAdapter.ts` (235L). | Core 3D/XR runtime adapters survived intact. |
| `lib/*` (reconstructed core stores) | `PARTIALLY COMPLETE` | 44 files reconstructed for app boot (`lib/store.ts`, `lib/site-content*.ts`, `lib/projects-data.ts`, `lib/super-admin-store.ts`, `lib/theme-provider.tsx`, `lib/supabase.ts`, `lib/auth.ts`, `lib/api-guard.ts`, `lib/rbac.ts`, etc.). | App compiles and renders cleanly, but auth guards, repositories, and some stores operate in recovery/dev mode until wired to live Supabase. |
| `lib/*` (proxy-stubbed modules) | `MOCK IMPLEMENTATION` | 65 files containing `makeSafeProxy` (`lib/storage.ts`, `lib/client-auth.ts`, `lib/projectsStore.ts`, `lib/toursRepo.ts`, `lib/xr-links-store.ts`, `lib/services/client.ts`, `lib/services/projectServices.ts`, `lib/marzipano/importer|exporter|tiling|tour-config-serializer.ts`, `lib/splat/*`, `lib/chat/*`, `lib/telegram/*`, `lib/services/GoogleAnalyticsDataService.ts`, etc.). | API routes referencing these modules compile cleanly but return empty/stub results until real implementations are restored. |
| `app/**` (123 pages, 108 API routes), `components/**` (279 files), `data/**` | `COMPLETE` (Original) | Fully intact original source code. | Primary source of truth for actual routes, UI, API contracts, and DB queries. |

---

## 2. Existing Architecture Diagram (As-Built)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                           CLIENT BROWSER (Next.js 15 / React 19)                       │
│  ┌──────────────────┐  ┌──────────────────────────┐  ┌──────────────────────────────┐  │
│  │ Public Website   │  │ Fragmented Dashboards    │  │ Fragmented Viewers & Editors │  │
│  │ / , /v2 (dup)    │  │ /admin/dashboard (real)  │  │ /experience/[slug]           │  │
│  │ /studio/* (4)    │  │ /app/admin/* (15 stubs!) │  │ /experience/p/[id] (flagged) │  │
│  │ /xr-world/* (16) │  │ /client-dashboard (real) │  │ /xr-world/view/[slug] (bug)  │  │
│  │ /portfolio/*     │  │ /app/client/* (20 stubs!)│  │ /virtual-tour/[tourId]       │  │
│  │ /solutions/* (6) │  │ /app/user/* (13 stubs!)  │  │ /editor/[id], /creator/*     │  │
│  │ /privacy + dup   │  │ /app/dashboard           │  │ /xr-world/virtual-tour/editor│  │
│  │ /terms + dup     │  │ /client-access           │  │ /xr-world/vizsplat/editor    │  │
│  └────────┬─────────┘  └────────────┬─────────────┘  └──────────────┬───────────────┘  │
│           │                         │                               │                  │
│  ┌────────▼─────────────────────────▼───────────────────────────────▼───────────────┐  │
│  │ Client State (11+ Zustand Stores + LocalStorage) + 5 3D/XR Engine Adapters       │  │
│  │ useAppStore | useSuperAdminStore | useSiteContentStore | useEditorStore | etc.   │  │
│  │ PlayCanvas | Marzipano | Three.js | IWSDK | GaussianSplat (@mkkellogg + @spark)  │  │
│  └──────────────────────────────────┬───────────────────────────────────────────────┘  │
└─────────────────────────────────────┼──────────────────────────────────────────────────┘
                                      │ HTTP / JSON (No middleware.ts gate!)
┌─────────────────────────────────────▼──────────────────────────────────────────────────┐
│                     NEXT.JS APP ROUTER SERVER (108 API Routes)                         │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │ Auth & Guard Layer (CURRENTLY DEGRADED DUE TO IMPORT TRUNCATION)                 │  │
│  │  • NextAuth (/api/auth/[...nextauth]) -> lib/auth.ts (dev credentials stub)      │  │
│  │  • lib/api-guard.ts -> requireAuth/requireSuperAdmin (currently permissive stub) │  │
│  │  • Client Access Code (/api/client-auth/verify) -> lib/client-auth.ts (stub)     │  │
│  │  • 6 BROKEN literal routes: /api/admin/{bookings,gpu,projects,tours,users}/id    │  │
│  │    and /api/admin/features/key (missing [] dynamic brackets)                     │  │
│  └──────────────────────────────────┬───────────────────────────────────────────────┘  │
│                                     │                                                  │
│  ┌──────────────┐  ┌────────────────▼───────────────┐  ┌────────────────────────────┐  │
│  │ In-Memory    │  │ Supabase-Referencing Routes    │  │ Local Filesystem Routes    │  │
│  │ (10 routes)  │  │ (51 routes -> 29 tables)       │  │ (4 routes -> .data/*)      │  │
│  │ features,gpu │  │ Mixed snake_case + PascalCase  │  │ .data/analytics/events.jsonl│ │
│  │ projects,blog│  │ (projects vs Project, AuditLog)│  │ .data/tour/local-tour.json │  │
│  │ services,etc.│  │ Calls stubbed lib/services/*   │  │ .data/tour/views.json      │  │
│  └──────────────┘  └────────────────┬───────────────┘  └────────────────────────────┘  │
└─────────────────────────────────────┼──────────────────────────────────────────────────┘
                                      │
┌─────────────────────────────────────▼──────────────────────────────────────────────────┐
│                     EXTERNAL INFRASTRUCTURE & STORAGE                                  │
│  • Supabase PostgreSQL + Auth + Storage (`viztr-assets` bucket in /api/storage)        │
│    (Unconfigured in local env -> falls back to mock proxy; NO migrations in repo)      │
│  • Cloudflare R2 (Declared in .env.example ONLY — NO @aws-sdk/client-s3 installed)      │
│  • Pixel Streaming / GPU Fleet (DEPRECATED — still in /api/admin/gpu & SuperAdminPanel)│
│  • Google Analytics 4 / GTM / Telegram Bot / Upstash Redis (env-gated, libs stubbed)   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Core Subsystem Architecture Findings

| Subsystem | Existing Files / Modules | Status | Evidence | Identified Problem | Proposed Solution | Dependencies | Risk | Priority |
|---|---|---|---|---|---|---|---|---|
| **Runtime & Build** | `package.json`, `next.config.mjs`, `tsconfig.json`, `postcss.config.mjs` | `COMPLETE` | Next.js 15.5.29, React 19, Tailwind v4, Turbopack dev (`.next-dev`) isolated from `.next` build. | `typescript.ignoreBuildErrors: true` masks ~800 TS errors (per `AGENTS.md`). | Gradually eliminate TS errors per module as we refactor; enforce `tsc --noEmit` on newly touched paths. | None | `MEDIUM` | `P1` |
| **Root Layout & Providers** | `app/layout.tsx`, `components/layout/LayoutShell.tsx`, `components/layout/GlobalViewers.tsx`, `lib/theme-provider.tsx` | `PARTIALLY COMPLETE` | Loads `NextAuthProvider`, `ThemeProvider`, `LayoutShell`, `GlobalViewers` (dynamic), `GoogleTagManager`, JSON-LD. | Hardcoded dark-hex overrides conflict with light theme tokens; `LayoutShell` route checks manually list 8 prefixes. | Centralize route shell groups using Next.js route groups `(public)`, `(dashboard)`, `(experience)` and unified design tokens. | Design System (Phase 2) | `MEDIUM` | `P1` |
| **3D / XR Engine Abstraction** | `lib/3d/bridge/adapters/*` (5 adapters), `components/xr/ExperienceViewer.tsx`, `components/xr/PlayCanvasPublicViewer.tsx`, `components/xr/TourViewer.tsx`, `components/xr/GaussianSplatViewer.tsx` | `PARTIALLY COMPLETE` | 5 adapters exist (`PlayCanvas`, `Marzipano`, `Splat`, `Three`, `IWSDK`), plus `Pano2VrPlayer`. `ExperienceViewer.tsx` calls stubbed `lib/xr/service-viewers.ts`. | Overlapping 3D runtimes (PlayCanvas + Three.js + IWSDK + Spark + GaussianSplats3D) bloat bundles and split maintenance. `service-viewers.ts` is stubbed. | Standardize on PlayCanvas (WebXR/WebAR/VR), Marzipano (Virtual Tour), and SuperSplat viewer/editor split (Viz Splat); restore `lib/xr/service-viewers.ts`. | Asset storage, experience configs | `HIGH` | `P1` |
| **Experience Delivery Chain** | `app/experience/[slug]/page.tsx`, `app/experience/p/[projectId]/page.tsx`, `app/xr-world/view/[slug]/page.tsx`, `components/experience/ProjectExperienceHub.tsx` | `PARTIALLY COMPLETE` | `ProjectExperienceHub` implements multi-service project hub, but `/experience/p/[projectId]` is disabled by default (`NEXT_PUBLIC_FLAG_EXPERIENCE_HUB`) and queries PascalCase `Project`. `/xr-world/view/[slug]` has a dead ternary on line 40. | 5 competing public viewer entrypoints confuse publishing and break canonical URLs (`viztr.vercel.app/experience/[slug]`). | Consolidate canonical public delivery under `/experience/[slug]` (project hub & direct experience switching) with redirects from legacy routes. | DB schema unification, publishing API | `HIGH` | `P0` |
| **Dashboard Architecture** | `app/admin/dashboard/*`, `app/client-dashboard/*`, `app/app/{admin,client,user}/*` | `DUPLICATED` | `/admin/dashboard` + `/client-dashboard` hold real UI, whereas 47 routes under `/app/admin/*`, `/app/client/*`, `/app/user/*` are 27-line `"This feature is being built"` shells (`fetch: 0`). | Split URL namespaces, duplicate auth pages (`/login` vs `/app/login`), and dead stub routes break role routing (`lib/rbac.ts` points to `/app/*`). | Unify all four role workspaces (Super Admin, Admin, Team/User, Client) under one RBAC-governed dashboard shell backed by real APIs; deprecate/replace 27-line stubs. | Auth/RBAC, API unification | `HIGH` | `P0` |
| **Pixel Streaming Subsystem** | `app/xr-world/pixel-streaming/config/tabs/*` (7 files), `app/api/admin/gpu/*`, `components/admin/SuperAdminPanel.tsx`, `lib/super-admin-store.ts`, `.env.example` | `DEPRECATED` | 7 dedicated tab files, 2 GPU API routes, 32 refs in `SuperAdminPanel.tsx`, 5 env vars, plus scattered marketing/form copy. | Discontinued commercial service still clutters Super Admin, forms, marketing data, and APIs. | Perform surgical removal of dedicated files and marketing/admin references while preserving WebGL/WebGPU checks in Splat/PlayCanvas engines. | Dependency audit complete | `LOW` | `P1` |
| **Storage Layer** | `app/api/storage/route.ts`, `app/api/storage/signed-url/route.ts`, `app/api/tour/upload/route.ts`, `lib/storage.ts` | `BROKEN` | `app/api/storage/route.ts` uses Supabase Storage (`viztr-assets` bucket), `lib/storage.ts` is a proxy stub, `app/api/tour/upload` writes locally, and Cloudflare R2 has env vars only (no S3 SDK). | Intended Supabase (metadata/auth) + Cloudflare R2 (large media/3D/splat) architecture is not implemented; local FS fails on serverless. | Implement unified R2 presigned upload/download service (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`) with Supabase `assets` + `upload_sessions` metadata and private signed URLs. | R2 credentials, `assets` table | `CRITICAL` | `P0` |
| **Authentication & Middleware** | `lib/auth.ts`, `lib/api-guard.ts`, `lib/rbac.ts`, `lib/client-auth.ts`, missing `middleware.ts` | `BROKEN` | `lib/api-guard.ts` currently returns `authorized: true` with `super_admin` unconditionally; `lib/auth.ts` accepts any email without password verification; `middleware.ts` is missing. | Zero real server-side auth enforcement in current workspace recovery state; return shape mismatch (`guard.error` / `guard.userId` undefined). | Restore real NextAuth + Supabase Auth bridge, strict server-side `requireAuth`/`requirePermission`, signed HttpOnly client portal tokens, and `middleware.ts`. | Supabase Auth, `user_profiles` | `CRITICAL` | `P0` |

---

## 4. What Should Be Preserved vs. Replaced

- **PRESERVE:**
  - `components/xr/*` (51 files — `ExperienceViewer`, `PlayCanvasPublicViewer`, `TourViewer`, `GaussianSplatViewer`, `SharedExperienceContext`)
  - `components/tour-builder/*` (23 files) & `components/tour-viewer/*` (10 files) — mature Marzipano tour authoring & viewing system
  - `components/editor/*` (59 files) — spatial scene editor shell, viewport, alignment, and splat panels
  - `components/experience/ProjectExperienceHub.tsx` — aligns closely with the target multi-experience project landing hub
  - `lib/3d/bridge/adapters/PlayCanvasEngineAdapter.ts`, `MarzipanoEngineAdapter.ts`, `SplatEngineAdapter.ts`, `lib/3d/ar/enhanced-ar-session-manager.ts`
  - Core relational API design in `app/api/projects`, `app/api/project-services`, `app/api/experiences`, `app/api/experience-configs`, `app/api/assets`, `app/api/deliverables`, `app/api/clients`, `app/api/activity`, `app/api/feedback`
  - `lib/site-content.ts` & `lib/site-content-store.ts` CMS schema + `components/admin/live-editor/*`
- **REPLACE / CONSOLIDATE:**
  - 65 `makeSafeProxy` stubbed `lib/*` modules → real domain services connected to Supabase & R2
  - 47 empty 27-line placeholder pages in `app/app/{admin,client,user}/*` → unified role-scoped dashboard modules
  - 6 broken literal API folders (`id/`, `key/`) → proper `[id]/` and `[key]/` dynamic route segments
  - 10 in-memory & 4 filesystem-backed API routes → Supabase PostgreSQL + Cloudflare R2
  - Permissive recovery stubs in `lib/auth.ts` and `lib/api-guard.ts` + missing `middleware.ts` → hardened RBAC & session enforcement
- **REMOVE (DECOMMISSION):**
  - Unreal Engine Pixel Streaming (`app/xr-world/pixel-streaming/*`, `app/api/admin/gpu/*`, SuperAdmin GPU tab, marketing/form/schema references, `PS_*` env vars)
  - Duplicate routes (`/v2`, `/privacy-policy`, `/terms-conditions`, `/xr-world/super-splat`, `/xr-world/supersplat`, `/vizsplat` → 301/redirect to canonical paths)
