# Gram — Current Design Snapshot (Reference for Kilo)

> Reference design snapshot transferred from **Gram** (`nutrition-gym-tracker-v2`) to guide Kilo's visual craft without cloning it 1:1.

**What made Gram feel cohesive, crisp, and non-generic:**
1. **Visual Identity**: "Precision instrument meets playful pixel craft." Dark architectural surfaces paired with sharp, colorful `shapeRendering="crispEdges"` pixel-grid SVG icons (`9×9`–`10×12` integer `<rect>` grids) and `lucide-react` only for utilitarian chrome.
2. **Dark Palette & Hierarchy**:
   - Landing canvas: `#0f0f12` with `1px` `white/[0.09]` hairlines (no heavy drop shadows or generic SaaS blobs).
   - App surfaces: `#2e3039` cards, `#19191f` framed tables/pills, `#121216`/`#141419` dark inset rows.
   - Semantic data colors: Amber/Orange (`#FFB000`/`#FF7A00`) for energy/calories, Sky Blue (`#38BDF8`) for protein, Electric Lime (`#84E83B`) for goal-hit/primary focus.
   - Typography: Clean geometric sans (`Inter`) for headlines/body + `font-mono` uppercase tracked micro-labels (`01 / DAILY ENERGY`, `7-DAY MACRO CADENCE`) + `tabular-nums` on every metric so numbers never jitter.
3. **Landing Page Architecture**:
   - **Blocky segmented navbar** (`h-12`) with crisp `1px` vertical cell dividers and continuous vertical architectural rails running down the hero.
   - **Symmetrical corner accent curves**: `1px` quarter-circle/quadratic SVG curves aligned to navbar/grid dividers and extending full-bleed to the viewport edges.
   - **Interactive Hero**: Giant tight-tracked display headline with an inline pixel brand icon, floating borderless mini-charts, a single dark-pill primary CTA (`Try Live Demo`), and an interactive **7-day stacked-block equalizer** with hover tooltips.
   - **5-Cell Capability Strip**: 5 hairline-divided cells that flip once on load from text subtitles to live animated mini-widgets.
   - **2×2 Numbered Product Preview (`01 /` – `04 /`)**: Asymmetric 5/7 + 7/5 hairline grid showing live interactive mini-views of the actual product:
     - `01` Semi-circular gauge with radial breathing ticks + hover-flipping numbers
     - `02` 4×22 consistency heatmap matrix with diagonal sweep reveal + streak spotlight
     - `03` 7-day trend line chart with dashed target line + magnetic vertical crosshair + square pixel nodes
     - `04` 1-click quick-log rows with a left `#84E83B` accent bar and `+1` flash feedback
   - **Signature Brand Horizon Footer**: Giant floating pixel logo with sparkles above layered, gently rolling sunset SVG waves.
4. **Main Dashboard (`/`) UX**:
   - Calm 2-column split: fast 1-click logging list on the left (`Foods | Meals`), live semi-circular gauges + today's active log + smart coach ("What fits right now?") on the right; sticky bottom summary bar on mobile.
   - Deeper editing lives in sheets/modals so the main screen stays fast and clutter-free.
5. **Motion Discipline**:
   - Spring easing `cubic-bezier(0.22, 1, 0.36, 1)` for gauges/flips; `steps(2, end)` for pixel sprites; parabolic Web Animations API flight when saving a day.
   - Authenticated app is **faster and quieter** than the landing page; all animations honor `prefers-reduced-motion: reduce`.

**How Kilo should adapt (NOT clone) this:**
- **Keep the craft principles**: architectural hairlines, crisp custom geometric/pixel/low-poly iconography, tabular monospace numbers, live interactive preview widgets on the landing page, zero-bloat 1-tap logging, and high-contrast dark mode.
- **Give Kilo its own distinct identity**:
  - **Domain**: Weightlifting & gym progression ("as fast as Apple Notes, smarter than Apple Notes") + mobile-first logging + progress charts.
  - **Visual Motif**: Think *calibrated iron plates, knurling, barbell ticks, crisp geometric/pixel weight icons, PR badges, set/rep cadence* — NOT food/macro colors verbatim. Pick a fresh signature accent palette (e.g., forged steel + volt/cobalt/signal-orange/crimson/mint — explore options in `concepts.html`!).
  - **Core UX**: Opening Kilo in the gym should feel like opening a clean Apple Note — see `Last time: 18kg · 12 / 10 / 9`, tap/edit today's sets in 5 seconds, tap joint feel (`Good | Tight | Sore`), and immediately see your progression signal & strength chart.
