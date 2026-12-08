# Universal Spatial Dashboard — Five-Engine Integration Plan

Unify VizTR’s five real-time 3D spatial engines (`WEBXR`, `AR`, `VR`, `TOUR`, `SPLAT`) into a single dynamic container (`UniversalSpatialDashboard`) across `/xr-world` and project portfolio pages with zero WebGL context leaks, an adaptive engine-driven dock, and live deep-link synchronization.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The architectural plan incorporates your confirmed Phase 1 choices, which supersede conflicting defaults in existing components:
> - **Replace Unified Hub on `/xr-world`**: `UniversalSpatialDashboard` replaces the legacy iframe-based hub as the primary spatial experience on `/xr-world` while preserving all fleet catalogs (Gaussian Splat fleet, Matterport-style Tour Showcase fleet, service specifications, mobile QR sharing, and embed snippets).
> - **Unmount & Dispose WebGL Lifecycle**: Switching between spatial engines unmounts the outgoing viewport and runs full GPU/DOM teardown (canceling animation/XR loops, disposing geometries/materials/textures/PMREM environments, removing canvas & listeners, and releasing the WebGL context) before initializing the incoming engine.
> - **Dual URL Deep-Link Synchronization**: Engine selection and active fleet project state stay bidirectionally synchronized across both URL hash anchors (`#webxr`, `#webar`, `#ar`, `#vr`, `#tour`, `#virtual-tour`, `#splat`, `#vizsplat`) and query parameters (`?service=...&project=...`).

---

## 1. Overview & Core Concept

- **What It Does**: Transforms fragmented standalone spatial pages and iframe tabs into one cohesive, full-viewport spatial studio. Users can inspect architectural `.glb`/`.usdz` models in sunlit PBR orbit (`WEBXR`), launch scale-calibrated tabletop `AR` with instant iOS QuickLook / Android SceneViewer QR codes, enter stereoscopic 6DoF `VR` with floor collision snapping, walk 16K panoramic `TOUR` spaces with frosted floor discs, Mattertag beacons, and active Euclidean ruler measurement, or fly through SparkJS 2.0 Gaussian `SPLAT` radiance fields—all from one persistent shell.
- **Target Audience / Persona**: Real estate developers, architectural visualization teams, museum curators, hospitality buyers, and VizTR super-admins reviewing commissioned spatial twins or sharing direct engine deep links with stakeholders.
- **Key Value**: Eliminates iframe overhead, synchronizes showcase telemetry and controls in real time, prevents multi-canvas GPU memory exhaustion when hopping across engines, and ensures every homepage industry link lands directly inside the requested live engine.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Direct Deep-Link Entry (Homepage → Spatial Hub)**: Clicking a vertical card in `IndustrySolutionsSection` navigates directly to `/xr-world#<engine>` (such as `/xr-world#splat` or `/xr-world#tour`). On mount, the URL resolver normalizes hash/query aliases (`vizsplat` → `SPLAT`, `virtual-tour` → `TOUR`, `webar` → `AR`), hydrates the requested engine, and renders the active canvas cleanly.
2. **Engine Switching & Safe Transition**: Clicking any of the five engine tabs in the top navigation bar triggers a brief frosted-glass transition shroud while the previous WebGL viewport unmounts and disposes its GPU resources, updates both `?service=...&project=...` and `#<engine>`, and mounts the newly selected viewport along with its dedicated bottom dock controls.
3. **Fleet Selection & Stakeholder Sharing**: Inside `/xr-world`, opening the compact Fleet & Specs drawer lets users pick any saved project from the Gaussian Splat fleet or Virtual Tour Showcase fleet, inspect benchmark telemetry, generate an instant mobile AR/VR QR code, or copy an embed snippet for external sites.
4. **Portfolio Case Study Integration**: Opening `/portfolio/[id]` mounts `UniversalSpatialDashboard` in embedded mode pre-populated with that commission’s `.glb`, `.usdz`, `.spz`, and panorama tour slug, keeping hash/query engine switches synced locally on the portfolio URL.

### Visual Identity & Theme
- **Aesthetic Direction**: Architectural precision studio—restrained dark obsidian framing so the 3D pavilion, panoramic interior, or radiance field commands 90%+ of the viewport area without visual clutter.
- **Color Palette & Mood**: Uses the platform’s architectural slate/obsidian canvas (`--vz-bg-canvas`, `--vz-bg-surface`, `--vz-border`) paired with high-contrast monochrome HUD overlays (`bg-black/65 backdrop-blur-md border-white/15`), cool platinum typography (`--vz-text-primary`, `--vz-text-secondary`), and disciplined single-hue accent controls (`--vz-accent` / cyan-amber spatial indicators strictly for active states and live XR telemetry).
- **Typography & Hierarchy**: Clean geometric display titles paired with crisp body sans and `tabular-nums` monospace readouts for sun elevation angles, scale ratios (`1:1`, `1:50`, `1:100`), compass bearing degrees, laser-measured distances, and LoD splat counts.
- **Component Styling & Layout**:
  - **Edge-to-Edge Viewport**: The active 3D canvas occupies `w-full h-full` inside a fixed-aspect/responsive studio frame with zero unwanted scrollbars.
  - **Semantic Floating HUD**: Top engine switcher bar, contextual fleet selector, and bottom `AdaptiveDockControls` float over the canvas in semantic HTML (`z-10 pointer-events-auto`) with `40px+` touch targets, `whitespace-nowrap shrink-0` labels, keyboard `focus-visible` outlines, and zero decorative pulsing pills.
  - **Studio PBR Realism**: `WEBXR` and `AR` viewports combine directional key/fill lighting, procedural `RoomEnvironment` PMREM reflections for architectural glass and brushed metal, and ACES Filmic tonemapping, with exponential fog matching dark obsidian backgrounds.

### Interactive Feedback & Motion
- Smooth camera choreography across viewports (damped orbit inertia in `WEBXR`, 650ms ease-in-out dolly glide between panoramic stations in `TOUR`, GPU dyna-fly-in trigger in `SPLAT`).
- Responsive loading shroud with engine-specific initialization progress and explicit `webglcontextlost` / `webglcontextrestored` recovery UI + graceful fallback notice if hardware acceleration or WebXR is unavailable.
- Honors `prefers-reduced-motion` by toning down automated fly-ins and turntable rotation while keeping direct user orbit/walk controls responsive.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Strict Unmount & Dispose Over Multi-Canvas Keep-Alive**
  - *Chosen Approach*: Mount only the single active engine viewport (`key={activeService}`), enforcing complete geometry, material, texture, listener, loop, and renderer disposal on switch.
  - *Why*: Browsers enforce strict simultaneous WebGL context caps (typically 8–16 per tab); keeping five heavy Three.js/SparkJS/panorama contexts alive causes silent black-canvas crashes, VRAM exhaustion, and GPU thermal throttling on laptops and mobile devices.
  - *Trade-Off*: Switching engines incurs a brief ~150–350ms re-initialization when loading heavy `.glb` or `.spz` assets, mitigated by lightweight browser HTTP caching of model files and a polished initialization backdrop.

- **Decision 2 — Direct Panoramic Engine Wrapping Over Iframe Embedding**
  - *Chosen Approach*: Wrap `ThreePanoramaEngine` directly inside `MatterportTourEngineViewport` instead of nesting an `<iframe>` route inside `UniversalSpatialDashboard`.
  - *Why*: Direct engine mounting eliminates double page chrome, allows two-way real-time state flow with `AdaptiveDockControls` (live compass yaw readout, interactive two-point Euclidean measure tape toggle, Mattertag inspection, and station jump), and guarantees deterministic WebGL disposal on engine switch.
  - *Trade-Off*: Requires exposing reactive React callbacks (station index, compass heading, active laser measurement distance) from the panorama engine wrapper rather than relying on standalone page controls.

- **Decision 3 — Replace Legacy XR Hub & Preserve Fleet Data In-Shell**
  - *Chosen Approach*: Mount `UniversalSpatialDashboard` directly on `/xr-world` with a toggleable Fleet & Sharing drawer carrying Splat/Tour fleet catalogs, service specifications, mobile QR codes, and iframe embed copy actions.
  - *Why*: Eliminates duplicate spatial dashboards and ensures users arriving from homepage anchor links interact immediately with the live 5-engine WebGL workspace rather than static proxy previews.
  - *Trade-Off*: Requires lightweight API hydration of saved Splat and Tour fleets into `UniversalSpatialDashboard` when running outside single-project portfolio mode.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌─────────────────────────── ENTRY & DEEP LINKS ───────────────────────────┐
│ IndustrySolutionsSection   /xr-world#[engine]    /portfolio/[id]?service │
│ (#splat, #tour, #webxr…)   /xr-world/dashboard   (Embedded Case Study)   │
└──────────────┬─────────────────────┬──────────────────────────┬──────────┘
               │                     │                          │
               ▼                     ▼                          ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ URL & Fleet State Sync Layer                                             │
│  • Bidirectional Hash (#webxr|#webar|#vr|#tour|#splat) + Query Sync      │
│  • Alias Normalizer (vizsplat→SPLAT, virtual-tour→TOUR, webar→AR)        │
│  • Fleet Registry Hydration (Splat Fleet + Tour Fleet + Service Specs)   │
└────────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ UniversalSpatialDashboard (Single Active Container)                      │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ Top HUD: Engine Switcher · Fleet Selector · Specs/QR/Embed Drawer    │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ WebGL Lifecycle Boundary (key={activeService} · Unmount & Dispose)   │ │
│ │   1. Cancel RAF / XR loop   2. Remove ResizeObserver & DOM events    │ │
│ │   3. Traverse & dispose Geo/Mat/Textures/PMREM   4. renderer.dispose │ │
│ │                                                                      │ │
│ │  [WEBXR] ──► WebXROrbitEngineViewport (Orbit + Solar + PMREM + GLB)  │ │
│ │  [AR]    ──► WebARTabletopEngineViewport (Grid + Scale + QR/USDZ)    │ │
│ │  [VR]    ──► WebXRImmersiveVREngineViewport (6DoF + Collision Snap)  │ │
│ │  [TOUR]  ──► MatterportTourEngineViewport (16K Sphere + Floor Discs) │ │
│ │  [SPLAT] ──► SparkJSSplatEngineViewport (SparkJS 2.0 + Dyno Fly-In)  │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ AdaptiveDockControls (Driven solely by activeService + live engine)  │ │
│ │  • WEBXR: Solar Angle Slider (10°–85°) + Reset Orbit                 │ │
│ │  • AR: Scale Presets (1:1 | 1:50 | 1:100) + QuickLook/SceneViewer QR │ │
│ │  • VR: Live WebXR Headset Status + Floor Collision Snap Toggle       │ │
│ │  • TOUR: Measure Tape Toggle + Live Distance + Compass Yaw + Rooms   │ │
│ │  • SPLAT: LoD Quality Selector (0.5x–2.0x) + Trigger Dyno Fly-In     │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State Schema
- **`SpatialServiceType`**: `'WEBXR' | 'AR' | 'VR' | 'TOUR' | 'SPLAT'`
- **Shared Project & Fleet Metadata (`SpatialProjectPayload`)**:
  - `projectTitle`, `projectSlug`, `divisionSpecs`, `embedCode`
  - `glbUrl` (supports both local and remote `.glb` architectural models via a unified loader)
  - `usdzUrl` (QuickLook target) and Android SceneViewer intent payload
  - `spzUrl` & LoD budget configuration for Gaussian Splats
  - `panoramaTourSlug` & optional `collisionMeshUrl`
- **Contextual Viewport Controls State**:
  - `sunAngle: number` (`10`–`85` degrees driving directional azimuth/elevation + shadow bias in `WEBXR`)
  - `arScale: '1:1' | '1:50' | '1:100'` (live mesh scale multiplier + tabletop grid sizing in `AR`)
  - `vrHeadsetStatus: 'checking' | 'ready' | 'unsupported' | 'presenting'` + `vrCollisionSnap: boolean`
  - `measureTapeActive: boolean` + `measuredDistanceMeters: number | null` + `compassHeadingDeg: number` + `activeStationId: string`
  - `splatLodScale: number` (`0.5 | 1.0 | 1.5 | 2.0`) + `splatFlyInNonce: number` + `splatTelemetry` (`splatCount`, `fps`, `activeLodTier`)

### WebGL Lifecycle Protocol
Every viewport mounts inside a keyed WebGL lifecycle boundary backed by a shared disposal utility:
1. **Software-WebGL & Context Guard**: Inspect WebGL capability (`SwiftShader` / unavailable context) and bind `webglcontextlost` (preventing default & pausing animation loops) and `webglcontextrestored` (triggering clean scene recovery).
2. **Scoped Event & Observer Attachment**: Track canvas sizing with `ResizeObserver` and attach pointer/XR listeners scoped to an abortable cleanup handle.
3. **Deterministic Unmount Teardown**:
   - Terminate `requestAnimationFrame` and `renderer.setAnimationLoop(null)`.
   - End any active WebXR session cleanly if open.
   - Dispose `OrbitControls`, `ThreePanoramaEngine`, `GaussianSplatEngine`, `WebXRLocomotionManager`, and `PMREMGenerator` render targets.
   - Deep-traverse `scene` to dispose every `BufferGeometry`, `Material` (arrays & singletons), and bound textures (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`, `aoMap`, `envMap`).
   - Call `renderer.dispose()`, clear scene children, and detach the `<canvas>` node from its mount container.

### Interactive Component & Adaptive Dock Mapping
- **`WebXROrbitEngineViewport`**: Replaces remote-only `.glb` checks with unified local + remote GLB loading, adds procedural `RoomEnvironment` IBL + ACES Filmic tonemapping + dynamic directional solar shadow casting controlled by `sunAngle`, and wires a one-click camera reset action.
- **`WebARTabletopEngineViewport`**: Renders a precision scale tabletop floor grid (`1:1`, `1:50`, `1:100`), applies smooth user-overrideable turntable motion (disabled under `prefers-reduced-motion`), triggers native iOS QuickLook (`<a rel="ar">`) or renders an interactive Android SceneViewer + mobile handoff QR popover directly from the AR dock.
- **`WebXRImmersiveVREngineViewport`**: Probes `navigator.xr.isSessionSupported('immersive-vr')` live (replacing static placeholder status badges), mounts stereo XR session entry, and toggles real-time floor collision snapping via the WebXR locomotion manager.
- **`MatterportTourEngineViewport`**: Wraps `ThreePanoramaEngine` natively without iframes, exposing frosted floor hotspot discs, 650ms ease-in-out forward dolly transitions, interactive 3D Mattertag popovers, station chips, live Euclidean laser ruler measurement (`measureTapeActive`), and live compass bearing telemetry (`compassHeadingDeg`).
- **`SparkJSSplatEngineViewport`**: Connects `lodScale` and `flyInNonce` props directly through `SplatViewport` to `GaussianSplatEngine.applyTuning()` and `triggerFlyIn()`, while streaming active LoD/FPS metrics back into the dock HUD.

### Sequential Execution & Verification Phases
- **Phase A — State Machine, URL Sync & Dashboard Shell**: Build canonical service alias parser, bidirectional hash + query synchronization hook, fleet catalog hydration (`SPATIAL_SERVICES`, Splat fleet, Tour Showcase fleet), shared WebGL disposal utility, and updated `UniversalSpatialDashboard` + `AdaptiveDockControls`.
- **Phase B — Five Viewport Adapters & Direct Engine Wiring**: Upgrade all five viewport components with unified local/remote asset loading, `RoomEnvironment` PBR lighting, direct `ThreePanoramaEngine` Tour wrapping (with interactive ruler & compass), live `navigator.xr` VR probing & floor collision toggle, AR QuickLook/SceneViewer QR launch, and live SparkJS LoD/fly-in controls.
- **Phase C — Route Mounting & Deep-Link Alignment**: Replace the legacy iframe hub on `/xr-world` (and align `/xr-world/dashboard`) with `UniversalSpatialDashboard` preserving all fleet workflows, verify `/portfolio/[id]` case-study engine pre-loading and deep links, and update `IndustrySolutionsSection` anchor hrefs to canonical engine routes.
- **Phase D — Automated Verification**: Run scoped TypeScript checks and ESLint across all modified spatial/route modules, verify HTTP 200 across `/`, `/xr-world`, `/xr-world/dashboard`, and portfolio routes, and run a headless browser walkthrough cycling through all 5 engines (`WEBXR` → `AR` → `VR` → `TOUR` → `SPLAT` → `WEBXR`) validating URL hash+query sync, adaptive dock state updates, canvas unmount/remount cleanup, and zero console/WebGL errors.
