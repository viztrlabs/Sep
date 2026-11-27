# VizTR — Complete Repository Audit & Route Inventory (`VIZTR_REPOSITORY_AUDIT.md`)

**Audit Date:** 2026-11-25  
**Repository Totals Verified:** 123 Page/Layout Routes (`app/**`) | 108 API Routes (`app/api/**`) | 279 Components (`components/**`) | 115 Library Modules (`lib/**`, 50 implemented/original + 65 proxy stubs)

---

## 1. Directory-by-Directory Status Assessment

| Directory / Module | File Count | Status | Evidence | Identified Problem | Proposed Solution | Dependencies | Risk | Priority |
|---|---|---|---|---|---|---|---|---|
| `app/(public pages)` | 35 pages | `PARTIALLY COMPLETE` | Static data in `data/homepage.ts`, `data/portfolio.ts`, `data/pages.ts`; duplicates (`/v2`, `/privacy-policy`, `/terms-conditions`, 4 VizSplat URLs). | Missing `/studio/animation`, `/technology`, `/process`, `/faq`, `/quote`; portfolio is static; Pixel Streaming mentions remain. | Consolidate duplicates with redirects; create 5 missing public pages; connect Portfolio & CMS to Supabase. | CMS API, Portfolio DB | `MEDIUM` | `P1` |
| `app/admin/**` | 7 files | `PARTIALLY COMPLETE` | `app/admin/dashboard/layout.tsx`, `page.tsx`, `projects/[projectId]/editor-dashboard/*`, `security`, `tours`. | Mixes real Supabase queries with mock Zustand stores (`useSuperAdminStore`, `INITIAL_MANAGED_PROJECTS`); exposes deprecated GPU/Pixel Streaming tab. | Wire every Super Admin & Admin tab to real APIs; remove Pixel Streaming GPU tab; enforce strict RBAC. | Auth/RBAC, Admin APIs | `HIGH` | `P0` |
| `app/app/**` | 49 files | `MOCK IMPLEMENTATION` | 47 subpages are 27-line placeholder shells rendering `"This Admin/Client/User feature is being built."` with `fetch: 0`. | Creates 3 broken/empty parallel dashboard trees (`/app/admin`, `/app/client`, `/app/user`) duplicating `/admin/dashboard` and `/client-dashboard`. | Consolidate into one canonical unified dashboard system with real role-scoped modules and redirect legacy paths. | Unified Dashboard (Phase 5) | `HIGH` | `P0` |
| `app/client-dashboard/**` & `app/client-*` | 6 files | `PARTIALLY COMPLETE` | `client-dashboard/page.tsx`, `projects/[projectId]`, `experiences/[experienceId]`, `client-access`, `client-view/[accessCode]`. | Relies on stubbed `lib/client-auth.ts`, `lib/client-directory.ts`, `lib/hooks/useClientProjects.ts`; mixes real and fallback mock data. | Restore signed client portal auth, project-scoped authorization, deliverables/revisions/approvals CRUD. | Auth, Deliverables API | `HIGH` | `P0` |
| `app/experience/**`, `app/explore`, `app/xr-world/view/[slug]` | 7 files | `PARTIALLY COMPLETE` | `/experience/[slug]` fetches `/api/experiences/public/[slug]`; `/experience/p/[projectId]` is gated off by env flag and queries legacy `Project`; `/xr-world/view/[slug]` has dead mode ternary. | 5 overlapping public viewer URLs; no unified branded project hub enabled by default with QR, device fallback, and service switcher. | Make `/experience/[slug]` the single canonical branded public experience hub & viewer; redirect legacy viewer slugs. | Experiences DB, Publishing | `HIGH` | `P0` |
| `app/creator/**`, `app/editor/**`, `app/editor-projects` | 9 files | `PARTIALLY COMPLETE` | Multiple editor entry points (`/creator/*`, `/editor/[projectId]`, `/admin/projects/[id]/editor-dashboard/[service]`, `/xr-world/virtual-tour/editor`, `/xr-world/vizsplat/editor`). | Creator/editor workflows are duplicated across 4 route trees and partially rely on stubbed `lib/editor/*` and `lib/marzipano/*`. | Standardize creator launch under `/admin/projects/[projectId]/editor-dashboard/[service]` (internal creators only), keeping viewer strictly separate. | Editor APIs, R2 Storage | `MEDIUM` | `P2` |
| `app/xr-world/pixel-streaming/**` | 7 files | `DEPRECATED` | `config/tabs/{GPUTab,OverviewTab,QualityTab,SessionTab,SignalingTab,StreamTab,UnrealTab}.tsx`. | Discontinued Unreal Engine Pixel Streaming commercial service. | Safely decommission and remove all 7 files + GPU routes after verifying zero unrelated imports. | Dependency check | `LOW` | `P1` |
| `components/**` | 279 files | `PARTIALLY COMPLETE` | `editor/` (59), `xr/` (51), `admin/` (49), `tour-builder/` (23), `sections/` (20), `viewers/` (13), `tour-viewer/` (10), etc. | Hardcoded dark-mode hex colors (`#131314`, `#201f20`), duplicate modal/viewer shells, some components call mock stores. | Introduce shared design-system primitives (`components/ui/*`), remove hardcoded colors, wire forms/tables to live APIs. | Design Tokens (Phase 2) | `MEDIUM` | `P1` |
| `lib/**` | 115 files | `BROKEN` (65 stubs) | 50 original/implemented files vs 65 `makeSafeProxy` recovery stubs created after 999-file GitHub import truncation. | Core services (`storage.ts`, `client-auth.ts`, `projectsStore.ts`, `toursRepo.ts`, `xr-links-store.ts`, `services/client.ts`, `chat/*`, `telegram/*`) are non-persistent stubs. | Systematically implement real Supabase/R2-backed services in Stage 2 & Stage 4, removing all `makeSafeProxy` files. | Supabase, R2, Auth | `CRITICAL` | `P0` |
| `data/**` & `.data/**` | 8 files | `MOCK IMPLEMENTATION` | `data/homepage.ts`, `data/portfolio.ts`, `data/pages.ts`, `.data/analytics/events.jsonl`, `.data/tour/*.json`. | Portfolio, blog, and services are hardcoded in TS files; analytics & tour saves write to `.data/` local filesystem. | Migrate portfolio, CMS, analytics events, and tour persistence into Supabase PostgreSQL + R2; keep `data/*` only as initial seed/fallback defaults. | DB Migrations | `HIGH` | `P1` |

---

## 2. Complete Route Inventory (All 123 Page & Layout Routes)

### A. Public Website Routes (35 Routes)

| Route | File | Status | Action |
|---|---|---|---|
| `/` | `app/page.tsx` | `PARTIALLY COMPLETE` | Redesign with unified Obsidian Spatial design system & live CMS |
| `/v2` | `app/v2/page.tsx` | `DUPLICATED` | Consolidate into `/` and remove/redirect |
| `/about` | `app/about/page.tsx` | `PARTIALLY COMPLETE` | Redesign + remove Pixel Streaming references (2 refs) |
| `/studio` | `app/studio/page.tsx` | `PARTIALLY COMPLETE` | Redesign as VizTR Studio division hub (4 services) |
| `/studio/interior` | `app/studio/interior/page.tsx` | `PARTIALLY COMPLETE` | Redesign + dynamic portfolio showcase filter |
| `/studio/exterior` | `app/studio/exterior/page.tsx` | `PARTIALLY COMPLETE` | Redesign + dynamic portfolio showcase filter |
| `/studio/walkthrough` | `app/studio/walkthrough/page.tsx` | `PARTIALLY COMPLETE` | Redesign + remove Pixel Streaming ref; separate Animation |
| `/studio/animation` | *(Missing)* | `NOT IMPLEMENTED` | Create dedicated Architectural Animation service page |
| `/xr-world` | `app/xr-world/page.tsx` | `PARTIALLY COMPLETE` | Redesign around exact 5 official XR services (no Pixel Streaming) |
| `/xr-world/webxr` | `app/xr-world/webxr/page.tsx` | `PARTIALLY COMPLETE` | Redesign + live PlayCanvas interactive preview |
| `/xr-world/webar` | `app/xr-world/webar/page.tsx` | `PARTIALLY COMPLETE` | Redesign + honest device compatibility & fallback preview |
| `/xr-world/virtual-reality` | `app/xr-world/virtual-reality/page.tsx` | `PARTIALLY COMPLETE` | Redesign + headset compatibility + fallback preview |
| `/xr-world/virtual-tour` | `app/xr-world/virtual-tour/page.tsx` | `PARTIALLY COMPLETE` | Redesign + Marzipano live tour preview |
| `/xr-world/vizsplat` | `app/xr-world/vizsplat/page.tsx` | `PARTIALLY COMPLETE` | Canonical Viz Splat page; preserve WebGPU checks |
| `/vizsplat`, `/xr-world/super-splat`, `/xr-world/supersplat` | 3 duplicate pages | `DUPLICATED` | 301 redirect to canonical `/xr-world/vizsplat` |
| `/xr-world/showcase`, `/xr-world/splat-showcase`, `/xr-world/virtual-tour/showcase` | 3 showcase pages | `DUPLICATED` | Consolidate into `/portfolio?division=xr-world` & service pages |
| `/xr-world/virtual-tour/hosting`, `/xr-world/virtual-tour/dashboard` | 2 niche pages | `DUPLICATED` | Fold hosting info into `/xr-world/virtual-tour` & dashboard into platform |
| `/xr-world/link-generator` | `app/xr-world/link-generator/page.tsx` | `PARTIALLY COMPLETE` | Move behind authenticated Creator/Admin platform; strip Pixel Streaming |
| `/portfolio` | `app/portfolio/page.tsx` | `MOCK IMPLEMENTATION` | Connect to Supabase `portfolio_projects` API (currently static `data/portfolio.ts`) |
| `/portfolio/[id]` | `app/portfolio/[id]/page.tsx` | `MOCK IMPLEMENTATION` | Connect to DB slug/id with gallery, 3D preview, experience CTA, SEO |
| `/solutions` & 5 subpages (`/agencies`, `/architects`, `/developers`, `/interior-designers`, `/real-estate`) | `app/solutions/**` | `PARTIALLY COMPLETE` | Retain & align with new design system + SEO |
| `/technology` | *(Missing)* | `NOT IMPLEMENTED` | Create Technology & Capabilities page (PlayCanvas, Marzipano, SuperSplat, R2) |
| `/process` | *(Missing)* | `NOT IMPLEMENTED` | Create Process / How We Work page |
| `/faq` | *(Missing)* | `NOT IMPLEMENTED` | Create dedicated FAQ page backed by CMS |
| `/contact` | `app/contact/page.tsx` | `PARTIALLY COMPLETE` | Verify end-to-end persistence to Supabase `enquiries` / `/api/contact` |
| `/book-consultation`, `/discovery`, `/pricing` | 3 lead pages | `PARTIALLY COMPLETE` | Consolidate/link cleanly with dedicated `/request-quote` workflow |
| `/request-quote` | *(Missing)* | `NOT IMPLEMENTED` | Create dedicated Request a Quote page persisting to `quotes`/`enquiries` |
| `/blog`, `/blog/[slug]` | `app/blog/**` | `MOCK IMPLEMENTATION` | Connect `/api/blog` to Supabase instead of in-memory array |
| `/track-project` | `app/track-project/page.tsx` | `PARTIALLY COMPLETE` | Connect to secure client project status / access verification |
| `/privacy`, `/privacy-policy` | 2 duplicate pages | `DUPLICATED` | Keep `/privacy-policy` canonical; redirect `/privacy` |
| `/terms`, `/terms-conditions` | 2 duplicate pages | `DUPLICATED` | Keep `/terms-conditions` canonical; redirect `/terms` |

### B. Authentication Routes (7 Routes — Currently Fragmented)

| Route | File | Status | Action |
|---|---|---|---|
| `/login`, `/app/login` | `app/login/page.tsx`, `app/app/login/page.tsx` | `DUPLICATED` | Consolidate to single `/login` connected to real NextAuth + Supabase Auth |
| `/signup`, `/app/register` | `app/signup/page.tsx`, `app/app/register/page.tsx` | `DUPLICATED` | Consolidate to `/signup` with server-side validation |
| `/app/forgot-password`, `/app/invite` | `app/app/{forgot-password,invite}/page.tsx` | `MOCK IMPLEMENTATION` | Wire to real Supabase Auth password reset & invite acceptance |
| `/client-access` | `app/client-access/page.tsx` | `PARTIALLY COMPLETE` | Secure Project ID + Access Code login backed by signed HttpOnly session |

### C. Dashboards & Internal Platform Routes (63 Routes)

| Route Group | Count | Status | Action |
|---|---|---|---|
| `/admin/dashboard` (`layout.tsx`, `page.tsx`) | 2 | `PARTIALLY COMPLETE` | Primary Super Admin / Admin workspace; replace mock stores with live APIs |
| `/admin/projects/[projectId]/editor-dashboard` & `/[service]` | 2 | `PARTIALLY COMPLETE` | Preserve as canonical internal service editor launcher (5 services only) |
| `/admin/security`, `/admin/tours` | 2 | `PARTIALLY COMPLETE` | Fold into unified Super Admin & Admin navigation |
| `/client-dashboard`, `/client-dashboard/projects/[projectId]`, `/viewer`, `/experiences/[experienceId]`, `/client-view/[accessCode]` | 5 | `PARTIALLY COMPLETE` | Preserve & harden as canonical Client Dashboard with strict tenant isolation |
| `/app/admin/*` (15 pages) | 15 | `MOCK IMPLEMENTATION` | 14 are 27-line placeholders (`fetch: 0`) — merge into unified Admin dashboard |
| `/app/client/*` (20 pages) | 20 | `MOCK IMPLEMENTATION` | 19 are 27-line placeholders (`fetch: 0`) — merge into canonical Client dashboard |
| `/app/user/*` (14 pages) + `/app/dashboard` + `/app/super-admin/analytics` + `/app/layout.tsx` | 17 | `MOCK IMPLEMENTATION` | Convert `/app/user` into real Team/User workspace; remove dead stubs |

### D. Public Experience Viewers & Creator Tools (18 Routes)

| Route | File | Status | Action |
|---|---|---|---|
| `/experience/[slug]` | `app/experience/[slug]/page.tsx` | `PARTIALLY COMPLETE` | Elevate to canonical branded Public Experience Landing & Viewer |
| `/experience/p/[projectId]` | `app/experience/p/[projectId]/page.tsx` | `PARTIALLY COMPLETE` | Merge Project Hub UI into `/experience/[slug]`; fix `Project` table query & remove hidden flag |
| `/experience`, `/experience-live/[projectId]`, `/explore`, `/xr-world/view/[slug]`, `/xr/view` | 5 | `DUPLICATED` | Redirect/consolidate into `/experience/[slug]` (fix dead ternary in `xr-world/view/[slug]`) |
| `/virtual-tour/[tourId]`, `/xr-world/virtual-tour/client/[tourId]`, `/deliverable/[id]` | 3 | `PARTIALLY COMPLETE` | Keep backward-compatible deep links resolving through unified viewer/deliverable service |
| `/xr-world/virtual-tour/editor`, `/xr-world/virtual-tour/tour-builder`, `/builder/pano2vr/[experienceId]` | 3 | `PARTIALLY COMPLETE` | Protect with Creator/Admin RBAC; unify under Virtual Tour editor workflow |
| `/xr-world/vizsplat/editor`, `/creator/supersplat` | 2 | `DUPLICATED` | Consolidate into single protected Viz Splat creator workflow (separate from viewer) |
| `/creator`, `/creator/[projectId]`, `/creator/3d-editor`, `/creator/assets`, `/creator/publish`, `/editor/[projectId]`, `/editor-projects` | 7 | `DUPLICATED` | Consolidate creator/editor launcher behind role-guarded `/admin/projects/[projectId]/editor-dashboard/[service]` |
| `/dev/immersive-spike` | 1 | `DEPRECATED` | Gate behind `NODE_ENV === 'development'` or remove before production |

---

## 3. Unreal Engine Pixel Streaming Decommissioning Dependency Map

| Category | Exact Files / Symbols | Refs | Disposition | Shared-Infra Risk |
|---|---|---|---|---|
| **Dedicated UI Tabs** | `app/xr-world/pixel-streaming/config/tabs/{GPUTab,OverviewTab,QualityTab,SessionTab,SignalingTab,StreamTab,UnrealTab}.tsx` | 7 files | **SAFE TO DELETE / ARCHIVE** | None — isolated folder |
| **Dedicated GPU APIs** | `app/api/admin/gpu/route.ts`, `app/api/admin/gpu/id/route.ts` | 52 lines | **SAFE TO DELETE / ARCHIVE** | None — only called by SuperAdmin GPU tab |
| **Admin UI & Store** | `components/admin/SuperAdminPanel.tsx` (32 refs), `lib/super-admin-store.ts` (6 refs), `components/admin/sections/index.tsx` (1 ref) | 39 refs | **SURGICAL EDIT** — remove GPU/Pixel Streaming tab & mock fleet | High if deleted; surgical edit only |
| **Contracts & APIs** | `lib/api/contracts/schemas.ts` (7 refs), `app/api/blog/route.ts` (3 refs), `app/api/pages/route.ts` (2 refs) | 12 refs | **SURGICAL EDIT** — remove `pixel-streaming` enum & seed articles | Medium — verify enum callers |
| **Public Pages & Forms** | `data/pages.ts`, `data/portfolio.ts`, `app/about/page.tsx`, `app/xr-world/page.tsx`, `app/xr-world/showcase/page.tsx`, `app/xr-world/link-generator/page.tsx`, `app/studio/walkthrough/page.tsx`, `components/discovery/DiscoveryIntakeForm.tsx`, `components/forms/PortfolioEnquiryForm.tsx`, `components/experience/ProjectExperienceHub.tsx` | 18 refs | **SURGICAL EDIT** — remove service options/copy; retain 5 official XR services | Low |
| **Client Dashboard Copy** | `app/client-dashboard/components/{ProjectOverview,NotificationsCenter,DeadlineTracker}.tsx` | 3 refs | **SURGICAL EDIT** — remove Pixel Streaming badge/labels | Low |
| **Environment Variables** | `.env.example`: `NEXT_PUBLIC_PS_FALLBACK_IMAGE`, `NEXT_PUBLIC_PS_SIGNALING_URL`, `PS_TURN_PASS`, `PS_TURN_URL`, `PS_TURN_USER` | 5 vars | **REMOVE FROM `.env.example`** | None |
| **DO NOT REMOVE (False Positives)** | `lib/3d/bridge/adapters/SplatEngineAdapter.ts`, `PlayCanvasEngineAdapter.ts`, `components/xr/GaussianSplatViewer.tsx`, `components/xr/hooks/splatProcessing.ts`, `app/xr-world/vizsplat/*` | — | **PRESERVE** — WebGL/WebGPU local client GPU detection, unrelated to Pixel Streaming | **CRITICAL** — deleting would break Viz Splat & PlayCanvas |
