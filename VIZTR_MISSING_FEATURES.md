# VizTR — Missing Features & Gap Analysis (`VIZTR_MISSING_FEATURES.md`)

**Audit Date:** 2026-11-25  
**Scope:** Gap analysis comparing the VizTR Master Transformation Directive (Phases 01–13) against verified source code.

---

## 1. Missing Public Website Pages & SEO Capabilities

| Missing Feature | Reference / Gap Evidence | Status | Proposed Solution | Dependencies | Risk | Priority |
|---|---|---|---|---|---|---|
| **Architectural Animation Page (`/studio/animation`)** | Only `app/studio/{page,interior,exterior,walkthrough}/page.tsx` exist; Animation is conflated with Walkthrough. | `NOT IMPLEMENTED` | Create `/studio/animation` showcasing 3ds Max / Corona / Blender / After Effects architectural films with portfolio filter & quote CTA. | Design system, Portfolio API | `LOW` | `P1` |
| **Technology Page (`/technology`)** | Absent from `app/`. | `NOT IMPLEMENTED` | Create `/technology` covering PlayCanvas, Marzipano, SuperSplat, WebXR/WebAR standards, Cloudflare R2 edge delivery, and honest device compatibility matrix. | Design system | `LOW` | `P2` |
| **Process / How We Work Page (`/process`)** | Only exists as a homepage section (`HowItWorksSection`), no dedicated route. | `NOT IMPLEMENTED` | Create `/process` detailing Studio production workflow vs XR World creation-to-publish pipeline. | Design system | `LOW` | `P2` |
| **Standalone FAQ Page (`/faq`)** | Only exists as a homepage section (`FaqSection`), no dedicated route. | `NOT IMPLEMENTED` | Create `/faq` backed by CMS `faq` records with category tabs & FAQPage JSON-LD. | CMS API | `LOW` | `P2` |
| **Dedicated Request a Quote Page (`/request-quote`)** | Currently split across `/contact`, `/book-consultation`, `/discovery`, `/pricing`. | `NOT IMPLEMENTED` | Build structured `/request-quote` supporting exact 4 Studio + 5 XR World services (no Pixel Streaming), budget/timeline, file brief upload, persisting to `quotes`/`enquiries`. | Enquiries/Quotes API | `MEDIUM` | `P1` |
| **Dynamic Sitemap & Robots (`app/sitemap.ts`, `app/robots.ts`)** | Neither file exists in `app/`. | `NOT IMPLEMENTED` | Add Next.js `app/sitemap.ts` (including dynamic published portfolio & public experience URLs) and `app/robots.ts` blocking `/admin`, `/app`, `/client-dashboard`, `/creator`, `/api`. | Portfolio & Experience DB | `MEDIUM` | `P1` |
| **Dynamic Backend-Connected Portfolio** | `app/portfolio/page.tsx` & `app/portfolio/[id]/page.tsx` read static `data/portfolio.ts` (`fetch: 0`). | `MOCK IMPLEMENTATION` | Create `portfolio_projects` table, `/api/portfolio` CRUD, Admin Portfolio Manager (create/edit/publish/unpublish/feature), and SSR/ISR public pages with SEO metadata & 3D/Experience links. | DB Migration 0003, R2 Storage | `HIGH` | `P1` |

---

## 2. Missing Platform, Dashboard & Commercial Workflows

| Missing Feature | Reference / Gap Evidence | Status | Proposed Solution | Dependencies | Risk | Priority |
|---|---|---|---|---|---|---|
| **Functional Team / User Dashboard** | All 13 subpages under `app/app/user/*` are 27-line placeholders (`fetch: 0`). | `NOT IMPLEMENTED` | Build role-scoped Team/User Workspace: My Workspace, Assigned Projects, Tasks, Project Files, Assets, Experiences, Deliverables, Comments, Milestones, Notifications, Profile. | Unified Auth/RBAC, Core APIs | `HIGH` | `P1` |
| **Unified Super Admin & Admin Commercial Modules** | `QuoteManagement.tsx` and `RevisionManagement.tsx` exist in client UI with local mock state; no backend CRUD for `quotes`, `invoices`, `contracts`, `milestones`, `revisions`. | `NOT IMPLEMENTED` | Implement DB tables + REST endpoints (`/api/quotes`, `/api/invoices`, `/api/contracts`, `/api/milestones`, `/api/revisions`) and bind Super Admin, Admin, and Client dashboards to the same source of truth. | DB Migration 0002, Auth/RBAC | `HIGH` | `P1` |
| **Unified Branded Public Experience Landing Page** | `/experience/[slug]` renders full-screen viewer only (no cover, description, service switcher, QR, device guide); `/experience/p/[projectId]` is flag-disabled and queries legacy `Project`. | `PARTIALLY COMPLETE` | Consolidate into `/experience/[slug]` serving branded project cover, description, multi-service experience switcher (WebXR / WebAR / VR / Virtual Tour / Viz Splat — published only), QR modal, share links, fullscreen mode, and device fallback. | Experience DB, Publishing API | `HIGH` | `P0` |
| **Experience Version History & Publishing Jobs** | `editor_scene_versions` exists for editor scenes, but general `experience_versions`, `preview_sessions`, and `publish_jobs` are missing across all 5 services. | `PARTIALLY COMPLETE` | Implement immutable version snapshots (`experience_configs.version_num`), preview tokens separate from published URLs, one-click Publish/Rollback, and QR generation per published experience. | DB Migration 0001, QR util | `HIGH` | `P1` |
| **Cloudflare R2 Storage Integration** | `.env.example` lists `CLOUDFLARE_R2_*` vars, but `@aws-sdk/client-s3` is not installed and `/api/storage` targets Supabase Storage (`viztr-assets`). | `NOT IMPLEMENTED` | Install `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, implement `lib/storage/r2.ts` for multipart upload + private short-lived signed downloads + public CDN prefix for published experiences. | R2 Credentials, `assets` table | `CRITICAL` | `P0` |
| **Server-Persisted CMS** | `lib/site-content-store.ts` persists edits only to browser `localStorage`! | `MOCK IMPLEMENTATION` | Connect `SiteContentProvider` and Admin CMS Manager to `cms_sections` table (`GET/PUT /api/cms/sections`, publish/draft preview) so admin edits persist globally across visitors. | DB Migration 0003 | `HIGH` | `P1` |
| **Real Operational & Experience Analytics** | `app/api/analytics/route.ts` appends to `.data/analytics/events.jsonl`; `GoogleAnalyticsDataService.ts` is stubbed. | `BROKEN` | Persist real platform & experience events (launches, sessions, device types, QR scans, portfolio views, enquiries) to Supabase `analytics_events`; restore GA4 Data API service and clearly label unconfigured states (zero fabricated metrics). | DB Migration 0003, GA4 Creds | `MEDIUM` | `P2` |
| **Password Reset & Team Invites** | `app/app/forgot-password/page.tsx` and `app/app/invite/page.tsx` have `fetch: 0` (mock UI only). | `MOCK IMPLEMENTATION` | Connect to Supabase Auth password reset & signed invite tokens with expiry. | Auth Unification (Stage 2) | `MEDIUM` | `P1` |
