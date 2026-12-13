# VizTR Platform — Complete Route & Button Audit (`pages.md`)

Generated from a full scan of `app/**/page.tsx`, `app/api/**/route.ts`, and shared UI/navigation components (`components/**`).

---

## 1. Complete Route Inventory

### A. Public Marketing & Landing Pages
| Route Path | Test URL (Local) | Source File | Rendering & Data Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `http://localhost:3000/` | `app/page.tsx` | SSR + Client Landing (`IndustrySolutionsSection`) | WORKING |
| `/explore` | `http://localhost:3000/explore` | `app/explore/page.tsx` | Public portfolio & spatial discovery | WORKING |
| `/portfolio` | `http://localhost:3000/portfolio` | `app/portfolio/page.tsx` | SSR/Client portfolio showcase | WORKING |
| `/portfolio/[id]` | `http://localhost:3000/portfolio/obsidian-pavilion` | `app/portfolio/[id]/page.tsx` | Dynamic case study + Universal Spatial Dashboard | WORKING |
| `/pricing` | `http://localhost:3000/pricing` | `app/pricing/page.tsx` | Packages & pricing tiers | WORKING |
| `/packages` | `http://localhost:3000/packages` | `app/packages/page.tsx` | Service packages | WORKING |
| `/solutions` | `http://localhost:3000/solutions` | `app/solutions/page.tsx` | Vertical solutions (`/architects`, `/developers`, `/real-estate`, `/interior-designers`, `/agencies`) | WORKING |
| `/studio` | `http://localhost:3000/studio` | `app/studio/page.tsx` | Studio deliverables (`/animation`, `/exterior`, `/interior`, `/still-renders`, `/walkthrough`) | WORKING |
| `/technology` | `http://localhost:3000/technology` | `app/technology/page.tsx` | Spatial WebXR/3DGS tech overview | WORKING |
| `/process` | `http://localhost:3000/process` | `app/process/page.tsx` | Production workflow | WORKING |
| `/about` | `http://localhost:3000/about` | `app/about/page.tsx` | Company & studio overview | WORKING |
| `/blog` | `http://localhost:3000/blog` | `app/blog/page.tsx` | Blog index & `[slug]` | WORKING |
| `/contact` | `http://localhost:3000/contact` | `app/contact/page.tsx` | Contact form (`/api/contact`) | WORKING |
| `/book-consultation` | `http://localhost:3000/book-consultation` | `app/book-consultation/page.tsx` | Consultation booking | WORKING |
| `/request-quote` | `http://localhost:3000/request-quote` | `app/request-quote/page.tsx` | Quote request form (`/api/forms/submit`) | WORKING |
| `/faq`, `/privacy`, `/terms`, `/compliance` | `http://localhost:3000/faq` | `app/{faq,privacy,terms,compliance}/page.tsx` | Static legal & FAQ pages | WORKING |

### B. Public Spatial Showcase (`/virtual-tour/[slug]`)
| Route Path | Test URL (Local) | Source File | Rendering & Data Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/virtual-tour/[slug]` | `http://localhost:3000/virtual-tour/azure-sky-villa` | `app/virtual-tour/[slug]/page.tsx` | SSR + `HeadlessSpatialViewer` (`.data/spatial-projects.json` + Pano2VR `pano.xml`) | WORKING |
| `/virtual-tour/default` | `http://localhost:3000/virtual-tour/default` | `app/virtual-tour/[slug]/page.tsx` | Unified `HeadlessSpatialViewer` (`.data/tours/default.json`) | WORKING |
| `/experience/[slug]` | `http://localhost:3000/experience/nordic-pavilion` | `app/experience/[slug]/page.tsx` | Public interactive experience | WORKING |
| `/client-view/[accessCode]` | `http://localhost:3000/client-view/VIZTR-882` | `app/client-view/[accessCode]/page.tsx` | Client portal bundle launcher | WORKING |

### C. XR World Experiences (`/xr-world/...`)
| Route Path | Test URL (Local) | Source File | Rendering & Data Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/xr-world` | `http://localhost:3000/xr-world` | `app/xr-world/page.tsx` | Unified XR World Public Dashboard | WORKING |
| `/xr-world/webxr` | `http://localhost:3000/xr-world/webxr` | `app/xr-world/webxr/page.tsx` | WebXR 3D Orbit (`ModelViewer`) | WORKING |
| `/xr-world/webar` | `http://localhost:3000/xr-world/webar` | `app/xr-world/webar/page.tsx` | WebAR Tabletop & QR handoff | WORKING |
| `/xr-world/virtual-reality` | `http://localhost:3000/xr-world/virtual-reality` | `app/xr-world/virtual-reality/page.tsx` | 1:1 6DoF WebXR VR mode | WORKING |
| `/xr-world/vizsplat/[slug]` | `http://localhost:3000/xr-world/vizsplat/azure-sky-villa` | `app/xr-world/vizsplat/[slug]/page.tsx` | SparkJS 2.0 Gaussian Splat viewer (`SplatViewport`) | WORKING |
| `/xr-world/virtual-tour` | `http://localhost:3000/xr-world/virtual-tour` | `app/xr-world/virtual-tour/page.tsx` | Virtual Tour showcase & entry | WORKING |
| `/xr-world/virtual-tour/tour-builder` | `http://localhost:3000/xr-world/virtual-tour/tour-builder?tour=default&project=proj_smart_luxury_villa` | `app/xr-world/virtual-tour/tour-builder/page.tsx` | Full Tour Builder (`TourBuilderShell`, `useTourStore`) | WORKING |

### D. Studio, Admin & Client Dashboards
| Route Path | Test URL (Local) | Source File | Rendering & Data Source | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/admin/dashboard` | `http://localhost:3000/admin/dashboard` | `app/admin/dashboard/page.tsx` | Super Admin Panel, Spatial Pipeline, Tour Fleet, GTM, Feature Toggles | WORKING |
| `/admin/dashboard/splats` | `http://localhost:3000/admin/dashboard/splats` | `app/admin/dashboard/splats/page.tsx` | Gaussian Splat Fleet registry | WORKING |
| `/admin/projects/[projectId]/editor-dashboard` | `http://localhost:3000/admin/projects/azure-sky-villa/editor-dashboard` | `app/admin/projects/[projectId]/editor-dashboard/page.tsx` | Project-scoped service editor | WORKING |
| `/app/client`, `/app/user`, `/app/admin` | `http://localhost:3000/app/dashboard` | `app/app/**/page.tsx` | Authenticated workspace & client portals | WORKING |
| `/login`, `/signup`, `/client-access` | `http://localhost:3000/login` | `app/{login,signup,client-access}/page.tsx` | NextAuth / Client access gate | WORKING |

### E. Core API Routes (`/api/...`)
- **Spatial Pipeline:** `/api/spatial/projects`, `/api/spatial/projects/[projectId]/bundle/manifest`, `/api/spatial/projects/[projectId]/tour-sync`, `/api/spatial/launch/[slug]`, `/api/spatial/google-drive/{config,list,sync}`, `/api/spatial/upload`
- **Tours & Builder:** `/api/tour`, `/api/tours`, `/api/tours/save`, `/api/tours/[id]`, `/api/tour/{upload,media,settings,floorplans,export,analytics,collab,ai}`
- **Admin, Leads & Telemetry:** `/api/admin/{stats,leads,tours,splats,projects,features/[key],gtm/settings,telegram/*}`, `/api/contact`, `/api/forms/submit`, `/api/analytics`, `/api/telemetry/{heartbeat,view}`

---

## 2. Root-Cause Diagnosis: Why Buttons Were Disconnected

1. **Route Naming Mismatch (`/xr-world/vr` vs `/xr-world/virtual-reality`):** VR handoff links in `HeadlessSpatialViewer.tsx` previously pointed to `/xr-world/vr`, which does not exist (`app/xr-world/virtual-reality/page.tsx` is the real route).
2. **External Navigation Instead of In-Canvas Switching:** Selecting `WebXR`, `WebAR`, `VR`, or `VizSplat` in `HeadlessSpatialViewer` navigated away to separate pages instead of mounting the 3D/AR/VR/Splat engines in-place inside the unified dashboard viewport.
3. **Canvas `stopPropagation()` Blocking `useClickOutside`:** Bubbling `pointerdown` listeners in `useClickOutside` were swallowed before reaching `document`, leaving popups (`Highlights`, `Floor`, `Share`, `Service Switcher`, `MiniMapRadar`) stuck open when clicking the 3D canvas.
4. **Legacy Viewer Fallback on `/virtual-tour/default`:** Non-Pano2VR tours previously fell back to `MatterportViewer` instead of `HeadlessSpatialViewer`, creating inconsistent toolbars and missing controls.

---

## 3. Button & Link Audit Matrix (Before → Fixed)

| Component / Area | Control | Previous Behavior | Fixed Behavior |
| :--- | :--- | :--- | :--- |
| `HeadlessSpatialViewer` | `Enter VR` | Routed to non-existent `/xr-world/vr` | Custom VR Goggles SVG; switches to in-canvas VR stage (`activeService = 'vr'`) |
| `HeadlessSpatialViewer` | `Service Switcher` (`WebXR`, `WebAR`, `VR`, `Virtual Tour`, `VizSplat`) | Navigated away via `<Link>` | Switches `activeService` in-place inside `InCanvasServiceStage` + `"Back to 360° Tour"` pill |
| `HeadlessSpatialViewer` | `Inside View` | Did not reliably restore panorama from Floorplan/Dollhouse | Resets `activeService` + `viewMode = 'inside'`, syncs `?mode=inside`, calls `engine.resize()` |
| `HeadlessSpatialViewer` | `Share` | Copied raw text only | Opens social Share Space card (Copy Deep Link + WhatsApp, X, LinkedIn, Facebook, Email) |
| `HeadlessSpatialViewer` | `Settings` & `Dollhouse` | Extra collapse layer & redundant `"Return Inside"` button | Direct compact bottom-left icon row (`Highlights`, `Guided Tour`, `Inside`, `Floorplan`, `Floors`, `Ruler`) |
| `useClickOutside` | All popups & `MiniMapRadar` | Bubbling listener swallowed by canvas | Capture-phase `document.addEventListener('pointerdown', handler, true)` |
| `TourBuilder` (`InspectorPanel`) | `Brand Watermark` & Hotspot `Spatial Service Target` | No watermark config; hotspots only linked rooms | Added `showBrandWatermark` / `brandWatermarkLogoUrl` + hotspot links to `webxr` / `webar` / `vizsplat` / `vr` |
| `/virtual-tour/default` | Public player | Rendered legacy `MatterportViewer` | Unified on `HeadlessSpatialViewer` + `ThreePanoramaEngine` |
