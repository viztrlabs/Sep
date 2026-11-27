# VizTR — UI/UX, Spatial Design & Theme Audit (`VIZTR_UI_UX_AUDIT.md`)

**Audit Date:** 2026-11-25  
**Scope:** Design system tokens (`app/globals.css`), navigation (`Header.tsx`, `Footer.tsx`), public pages, dashboards, spatial viewers, responsiveness, accessibility, and evaluation of the 3 proposed theme directions.

---

## 1. Current UI/UX & Design System Findings

| Area | Existing Files / Evidence | Status | Identified Problem | Proposed Solution | Risk | Priority |
|---|---|---|---|---|---|---|
| **Token Fragmentation & Hardcoded Colors** | `app/globals.css` defines Material Design 3 tokens (`#131314`, `#201f20`, `#dbfcff`, `#00F0FF`, `#54de99`), while 100+ components hardcode hex (`bg-[#131314]`, `bg-[#201f20]`, `border-[#353436]`, `text-[#71717A]`, `from-purple-600 to-indigo-600`). | `PARTIALLY COMPLETE` | Switching to light mode leaves hardcoded dark cards/text broken; purple SaaS gradients (`GA4CredentialsTab`, `ConsentModal`) clash with VizTR's architectural brand identity. | Establish centralized semantic CSS custom properties (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--text-primary`, `--text-secondary`, `--accent`, `--border-subtle`) for both dark and light themes and eliminate raw hex + generic purple gradients. | `MEDIUM` | `P1` |
| **Visual Identity Drift** | `Header.tsx`, `SuperAdminPanel.tsx`, `app/app/*` (`bg-zinc-900/50`), `GA4CredentialsTab.tsx` (purple/indigo SaaS banners). | `PARTIALLY COMPLETE` | Public pages look dark-cyber/neon (`#00F0FF` + `#54de99`), admin panels look like generic SaaS templates, and `/app/*` uses default Zinc/Tailwind starter styles. | Unify all surfaces under one architectural spatial design system (Obsidian + Warm Ivory + Spatial Cyan) with disciplined restraint. | `MEDIUM` | `P1` |
| **Navigation & Information Architecture** | `components/layout/Header.tsx` (1000+ lines), `components/layout/Footer.tsx`. | `PARTIALLY COMPLETE` | Header lacks links to `/technology`, `/process`, `/faq`, `/request-quote`, `/studio/animation`; Footer omits `Viz Splat` link in XR World column (only lists WebXR, WebAR, VR, Virtual Tour!). | Refactor `Header` and `Footer` from a centralized navigation config reflecting exact 4 Studio services + 5 XR World services + Portfolio + Process + Technology + Contact/Quote + Portal CTA. | `MEDIUM` | `P1` |
| **Typography Hierarchy** | `app/layout.tsx`, `app/globals.css` (`Manrope` headline, `Inter` body, heavy overuse of `font-mono text-[10px]` everywhere in admin & client UI). | `PARTIALLY COMPLETE` | Monospace micro-text (`9px–10px`) across dashboards hurts readability and fails WCAG accessibility sizing; `font-display` class referenced in components isn't consistently mapped. | Define clear typographic scale (`Manrope` display/headings, `Inter` UI/body at ≥14px base, `JetBrains Mono` / tabular-nums strictly for IDs, coordinates, metrics, and technical badges). | `MEDIUM` | `P1` |
| **Public Experience Viewer Chrome** | `app/experience/[slug]/page.tsx`, `components/experience/ProjectExperienceHub.tsx`, `app/xr-world/view/[slug]/page.tsx` | `PARTIALLY COMPLETE` | Three completely different viewer chrome layouts; `/experience/[slug]` lacks project description, service switcher, QR code, share sheet, and device compatibility badge. | Build a single, spatial-minimal Public Experience Viewer shell with auto-hiding floating glass HUD, service switcher pills, fullscreen toggle, QR/share drawer, and honest device-capability banner. | `HIGH` | `P1` |
| **Mobile & Responsive Gaps** | `app/admin/dashboard/layout.tsx`, `CollapsibleLeftFilterPanel.tsx`, `app/client-dashboard/page.tsx` | `PARTIALLY COMPLETE` | Desktop sidebars and multi-column tables shrink awkwardly on mobile; touch targets on 10px buttons fall below 44×44px WCAG minimum. | Design dedicated mobile drawer navigation, card-list views for client projects/deliverables, and mobile-first QR experience landing. | `MEDIUM` | `P2` |
| **Accessibility & Motion** | `components/analytics/ConsentModal.tsx` (invalid class `accent-color:#dbfcff`, `opacity-0` without open state transition!), `components/layout/Header.tsx`, `ViztrIntroOverlay.tsx`. | `BROKEN` | `ConsentModal` has `opacity-0` hardcoded on modal card; missing `prefers-reduced-motion` guards in several motion animations; missing focus traps on modals; non-descriptive icon buttons. | Enforce `@media (prefers-reduced-motion: reduce)`, semantic landmarks, keyboard focus traps (`aria-modal`), accessible labels, and ≥4.5:1 text contrast in both dark and light modes. | `MEDIUM` | `P1` |

---

## 2. Comparative Evaluation of the Three Theme Directions (Phase 02)

### Palette Candidates
- **Direction A — Obsidian Spatial:** Obsidian `#101316` canvas, Charcoal `#1B2025` elevated surfaces, Warm Ivory `#F3F0E9` / Pure White `#FFFFFF` in Light mode, Spatial Cyan `#63D7E8` restrained accent, Soft Grey `#929BA4` secondary text, Border Grey `#303941`.
- **Direction B — Architectural Minimal:** Warm Ivory `#F3F0E9` primary canvas, Pure White `#FFFFFF` cards, Charcoal `#1B2025` typography, subtle warm grey dividers `#DDD8CE`, restrained cyan `#0E8FA3` accent (dark mode secondary).
- **Direction C — Neo Spatial:** Graphite `#16181D`, muted violet `#7C6CF0`, electric blue `#3B82F6`, translucent glass surfaces (`backdrop-blur-xl`).

### Evidence-Based Evaluation Matrix (Scale: 1–5)

| Criterion | A. Obsidian Spatial (Dark-First + Warm Ivory Light) | B. Architectural Minimal (Light-First + Obsidian Dark) | C. Neo Spatial (Graphite + Violet + Glass) |
|---|---|---|---|
| **Brand Identity ("Visual. Tech. Reality.")** | **5/5** — Bridges architectural gallery gravitas with spatial computing precision. | **4/5** — Strong architectural studio feel, slightly softer on spatial tech edge. | **3/5** — Risks reading as a generic AI/Web3 SaaS template (explicitly discouraged). |
| **Architectural Imagery & Renders** | **5/5** — Dark obsidian frames dusk/interior CGI renders with cinema-grade luminance contrast; Warm Ivory light mode elevates daylight elevations. | **4.5/5** — Museum-grade print feel for still renders, less dramatic for 3D/XR canvases. | **3/5** — Colored violet/blue glows compete with realistic architectural lighting. |
| **Readability & Accessibility (WCAG AA)** | **5/5** — `#F3F0E9` on `#101316` = **16.5:1**; `#63D7E8` on `#101316` = **11.1:1**; `#1B2025` on `#F3F0E9` = **14.3:1**. | **5/5** — High daylight legibility; requires darkened cyan (`#0A7C8E`) on ivory for ≥4.5:1 AA contrast. | **3.5/5** — Glass layers over imagery degrade text contrast on mobile/bright screens. |
| **Dashboard Usability (Long Sessions)** | **4.5/5** — Low glare for 3D artists & operators; instant Warm Ivory toggle for client billing/reports. | **5/5** — Exceptional for document-heavy client quotes, invoices, and approvals. | **3/5** — Excessive blur/glow increases eye fatigue in dense data tables. |
| **Mobile Experience** | **4.5/5** — OLED-efficient dark canvas with crisp surface borders and zero GPU-heavy blur layers. | **5/5** — High outdoor readability when scanning QR codes on site visits. | **3/5** — Heavy `backdrop-blur` drops frame rates on mobile browsers alongside WebGL/WebAR. |
| **XR / 3D / Splat Presentation** | **5/5** — Eliminates bright bezel bleed around WebXR, VR, Marzipano, and Viz Splat viewports. | **3.5/5** — Bright frames distract from immersive 3D/panorama depth. | **4/5** — Good immersion, but violet tint clashes with neutral architectural scenes. |
| **TOTAL SCORE** | **29.0 / 30 (RECOMMENDED)** | **27.0 / 30** | **19.5 / 30** |

---

## 3. Recommended Final UI/UX Direction

**Recommendation:** Adopt **Direction A — Obsidian Spatial** as the flagship default theme (`dark`), paired seamlessly with **Direction B — Architectural Minimal (Warm Ivory `#F3F0E9` + Pure White `#FFFFFF` + Charcoal `#1B2025`)** as the first-class Light mode toggle!

### Rationale
1. **Unifies Both Sides of VizTR:** Obsidian `#101316` + Charcoal `#1B2025` + Spatial Cyan `#63D7E8` honors VizTR's spatial computing & XR World division, while Warm Ivory `#F3F0E9` light mode delivers an editorial architectural-monograph experience for Studio portfolios, quotes, and on-site mobile QR viewing.
2. **Zero SaaS Slop:** Replaces existing neon `#00F0FF` glare and ad-hoc purple/indigo admin gradients with calm, precision hairline borders (`#303941`), deliberate negative space, and restrained Spatial Cyan accents (`#63D7E8` in dark / `#0C7C8E` in light for guaranteed WCAG AA contrast).
3. **WebGL Performance:** Minimizes full-screen backdrop blur so WebXR, PlayCanvas, Marzipano, and Viz Splat viewports maintain smooth frame rates on mobile and desktop.

### Centralized Token System (Stage 2 Target)

| Semantic Token | Dark (Obsidian Spatial) | Light (Architectural Minimal) | Usage |
|---|---|---|---|
| `--vz-bg-canvas` | `#101316` | `#F3F0E9` | Primary page canvas |
| `--vz-bg-surface` | `#1B2025` | `#FFFFFF` | Cards, panels, tables |
| `--vz-bg-elevated` | `#232A31` | `#FAF8F4` | Dropdowns, modals, floating spatial HUD |
| `--vz-border` | `#303941` | `#DDD8CE` | Hairline architectural borders |
| `--vz-text-primary` | `#F3F0E9` | `#101316` | Primary headings & body copy |
| `--vz-text-secondary` | `#929BA4` | `#525C66` | Supporting labels & metadata |
| `--vz-accent` | `#63D7E8` | `#0B7A8C` | Primary interactive highlight & focus ring |
| `--vz-accent-fg` | `#101316` | `#FFFFFF` | Text on accent fills |
| `--vz-status-success` | `#34D399` | `#059669` | Published / Approved / Paid |
| `--vz-status-warning` | `#FBBF24` | `#D97706` | In Review / Pending |
| `--vz-status-danger` | `#F87171` | `#DC2626` | Error / Revoked / Overdue |
