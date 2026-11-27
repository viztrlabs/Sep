# VizTR — Target System Architecture (`VIZTR_TARGET_ARCHITECTURE.md`)

**Date:** 2026-11-25  
**Brand:** VizTR — *Visual. Tech. Reality.* | *Visualize ✦ Experience ✦ Transform.*  
**Commercial Portfolio:** 4 Studio Services + 5 Official XR World Services (Pixel Streaming Decommissioned)

---

## 1. Core Domain Model Invariants

```
Client ──< Project ──< ProjectService (Service Catalog)
              │              │
              │              └──< Experience ──< ExperienceConfig (Versioned)
              │                       │
              │                       ├──< PreviewSession (Internal / Client Review)
              │                       ├──< PublishJob ──> Published Experience URL (/experience/[slug])
              │                       └──< XRLink / QRCode (Public or Protected Access)
              │
              ├──< ProjectMember (User + Role)
              ├──< Asset (R2 Object + Metadata + Visibility) ──< AssetReference
              ├──< Deliverable ──< Feedback / Revision / Approval
              ├──< Milestone
              ├──< Quote / Invoice / Contract
              └──< AnalyticsEvent / ActivityLog
```

**Strict Architectural Boundaries:**
- `Service ≠ Experience` — A project enables 1..N commercial services; each service owns 0..N experiences.
- `Experience ≠ Deliverable` — Deliverables are downloadable/approvable client outputs (8K stills, 4K MP4s, PDFs, packaged archives); Experiences are interactive spatial web runtimes.
- `ExperienceConfig ≠ Asset` — Configs store scene/camera/hotspot/lighting JSON referencing immutable Asset IDs in R2.
- `Creator/Editor ≠ Viewer` — Heavy editing tools (PlayCanvas Editor bridge, Marzipano Tour Builder, SuperSplat Editor) live strictly behind authenticated internal routes and NEVER bundle into public viewers.
- `Publishing ≠ Preview` — Preview sessions inspect draft versions with authenticated tokens; Publishing creates an immutable snapshot, logs a `PublishJob`, updates `published_version_id`, and mints/updates the public URL & QR code.

---

## 2. Proposed Target Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                    VIZTR UNIFIED FRONTEND (Next.js 15 App Router)                       │
│         Design System: Obsidian Spatial (Dark Default) + Warm Ivory (Light Mode)        │
│                                                                                         │
│  ┌─────────────────────┐  ┌─────────────────────────┐  ┌─────────────────────────────┐  │
│  │ Public Website      │  │ Unified Role Dashboards │  │ Public Experience Hub       │  │
│  │ / (CMS-driven)      │  │ /dashboard (RBAC router)│  │ /experience/[slug]          │  │
│  │ /about, /process    │  │  ├─ /dashboard/super    │  │  ├─ Branded Project Cover   │  │
│  │ /technology, /faq   │  │  ├─ /dashboard/admin    │  │  ├─ Multi-Service Switcher: │  │
│  │ /studio/* (4 svcs)  │  │  ├─ /dashboard/team     │  │  │   WebXR | WebAR | VR |   │  │
│  │ /xr-world/* (5 svcs)│  │  └─ /dashboard/client   │  │  │   Virtual Tour | VizSplat│  │
│  │ /portfolio, /[slug] │  │                         │  │  ├─ QR Code & Share Drawer  │  │
│  │ /contact, /quote    │  │ Internal Creator Suite  │  │  ├─ Fullscreen & HUD Chrome │  │
│  │ /privacy, /terms    │  │ /creator/[projectId]/   │  │  └─ Device Compat Fallbacks │  │
│  │ (Dynamic SEO/Sitemap│  │  ├─ playcanvas (XR/AR/VR│  │                             │  │
│  │  + Lazy 3D Previews)│  │  ├─ marzipano (Tour)    │  │ Isolated Runtime Viewers    │  │
│  └──────────┬──────────┘  │  └─ supersplat (Splat)  │  │ (Dynamic ssr:false imports) │  │
│             │             └────────────┬────────────┘  └──────────────┬──────────────┘  │
└─────────────┼──────────────────────────┼──────────────────────────────┼─────────────────┘
              │                          │                              │
┌─────────────▼──────────────────────────▼──────────────────────────────▼─────────────────┐
│              EDGE MIDDLEWARE (middleware.ts) + SECURITY HEADERS + RATE LIMITING         │
│  • Verifies NextAuth JWT & Signed HttpOnly Client Portal Cookie                         │
│  • Enforces route-level role gates (/dashboard/*, /creator/*, /admin/*)                 │
│  • Blocks unauthenticated access to internal tools; redirects legacy duplicate URLs     │
└────────────────────────────────────────────┬────────────────────────────────────────────┘
                                             │
┌────────────────────────────────────────────▼────────────────────────────────────────────┐
│                   UNIFIED NEXT.JS API LAYER (/api/v1/* + legacy aliases)                │
│  • Standard Envelope: { success, data, meta?, error?: { code, message } }               │
│  • Zod Schema Validation + Strict Server RBAC (`requirePermission`) + Request IDs       │
│  • Domain Services (lib/services/*):                                                    │
│    AuthService | ProjectService | ExperienceService | PublishService | PortfolioService │
│    AssetR2Service | ClientPortalService | BillingService | CMSService | AnalyticsService│
└──────────────────────────┬──────────────────────────────────────────┬───────────────────┘
                           │                                          │
┌──────────────────────────▼────────────────────┐  ┌──────────────────▼───────────────────┐
│      SUPABASE POSTGRESQL + AUTH + RLS         │  │          CLOUDFLARE R2 STORAGE       │
│  • Authoritative Relational Schema (snake_case│  │  • Private Bucket: project assets,   │
│  • Versioned SQL Migrations (supabase/)       │  │    CAD, deliverables, draft splats   │
│  • Strict Row Level Security on ALL tables    │  │    -> Short-lived Signed URLs only   │
│  • Encrypted Credentials & Audit Logs         │  │  • Public CDN Bucket/Prefix:         │
│  • Real Analytics Events + GA4 Data API       │  │    published experiences & portfolio │
└───────────────────────────────────────────────┘  └──────────────────────────────────────┘
```

---

## 3. Service-Specific Workflow Diagrams (5 Official XR World Services)

All 5 services share the common platform spine (**Project → ProjectService → Experience → Versioned Config → Asset Registry → Preview → PublishJob → Public URL + QR + Analytics**), while using clean, specialized runtime engines:

### 3.1 WebXR (PlayCanvas Runtime)
```
[Creator uploads GLB/Textures -> R2 Private]
        │
        ▼
[PlayCanvas Scene Config (lighting, camera bounds, hotspots, LODs)]
        │
        ▼
[Save Config Version vN -> experience_configs] ──> [Authenticated Preview (/preview/[token])]
        │
        ▼ (Publish Action -> PublishJob)
[Promote Assets to Published Manifest -> Update experiences.published_version_id]
        │
        ▼
[Public Hub /experience/[slug]?svc=webxr + QR Code]
   ├─ WebXR-capable browser -> Interactive 3D + Optional Immersive Session
   └─ Standard desktop/mobile -> Smooth Orbit/First-Person PlayCanvas Fallback
```

### 3.2 WebAR (PlayCanvas / WebXR AR + Honest Device Fallback)
```
[Creator uploads GLB + USDZ (iOS QuickLook) -> R2]
        │
        ▼
[WebAR Config (real-world scale 1:1, placement plane, anchor limits, lighting)]
        │
        ▼
[Preview & Calibration] ──> [Publish -> Public URL + Mobile QR Code]
        │
        ▼
[Visitor Scans QR on Mobile]
   ├─ Android Chrome (WebXR immersive-ar) -> Camera Permission -> Hit-Test Placement
   ├─ iOS Safari (AR QuickLook) -> Native USDZ Launch
   └─ Unsupported Desktop/Browser -> Explicit Compatibility Notice + 3D Orbit Fallback + QR
```

### 3.3 Virtual Reality (VR — PlayCanvas WebXR VR Runtime)
```
[Creator optimizes VR scene (baked lighting, teleport navmesh, 72–90fps budget)]
        │
        ▼
[VR Config (spawn points, locomotion mode, comfort vignette, controller bindings)]
        │
        ▼
[Preview] ──> [Publish -> Publishable VR URL + Headset Short Link / QR]
        │
        ▼
[Visitor Opens /experience/[slug]?svc=vr]
   ├─ VR Headset (Quest / Vision / PCVR WebXR) -> "Enter VR" Immersive Session
   └─ Non-VR Device -> Guided 360/3D Desktop Walkthrough Fallback + Headset Instructions
```

### 3.4 Virtual Tour (Marzipano Runtime)
```
[Creator uploads 360° Panoramas + Optional Floorplan -> R2]
        │
        ▼
[Marzipano Tour Builder (scenes, yaw/pitch/fov, navigation hotspots, info pins, floorplan pins)]
        │
        ▼
[Serialize Tour Config JSON -> experience_configs vN] ──> [Draft Preview]
        │
        ▼ (Publish)
[Public /experience/[slug]?svc=virtual-tour + QR]
   └─ Marzipano Viewer (scene menu, hotspot transitions, floorplan minimap, fullscreen)
```

### 3.5 Viz Splat (Gaussian Splatting — SuperSplat Ecosystem)
```
[Creator uploads .ply / .splat / .sog Capture -> R2 Multipart Upload]
        │
        ▼
[SuperSplat Creator / Editor (crop, orient, clean floaters, camera bookmarks, compress)]
   (Strictly authenticated internal tool — NEVER bundled into public viewer)
        │
        ▼
[Save Splat Experience Config (asset_id, camera poses, quality tiers, annotations)]
        │
        ▼ (Publish)
[Public /experience/[slug]?svc=viz-splat + QR]
   └─ Lightweight Splat Public Viewer (progressive load, camera presets, mobile/WebGPU fallback)
```

---

## 4. Official Service Catalog (Post-Decommissioning)

| Division | Service Slug | Official Name | Delivery Type |
|---|---|---|---|
| **VizTR Studio** | `interior-rendering` | Interior Rendering | External 3ds Max / Corona / Blender → High-res Deliverables |
| **VizTR Studio** | `exterior-rendering` | Exterior Rendering | External 3ds Max / Corona / Blender → High-res Deliverables |
| **VizTR Studio** | `architectural-animation` | Architectural Animation | External 3D + After Effects / Premiere → 4K Video Deliverables |
| **VizTR Studio** | `walkthrough-animation` | Walkthrough Animation | External 3D + Post → Interactive/Linear Walkthrough Deliverables |
| **VizTR XR World** | `webxr` | WebXR | PlayCanvas Browser Spatial Experience |
| **VizTR XR World** | `webar` | WebAR | Mobile AR (WebXR AR / QuickLook) + 3D Fallback |
| **VizTR XR World** | `virtual-reality` | Virtual Reality | Dedicated WebXR VR Headset Experience + Fallback |
| **VizTR XR World** | `virtual-tour` | Virtual Tour | Marzipano 360° Navigable Tour + Floorplans |
| **VizTR XR World** | `viz-splat` | Viz Splat | SuperSplat Ecosystem Gaussian Splatting |
| *(Removed)* | ~~`pixel-streaming`~~ | ~~Unreal Engine Pixel Streaming~~ | **Decommissioned & removed from commercial catalog** |
