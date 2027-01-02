---
name: kt-iso-diorama
description: >
  KT-Learning 2.5D Isometric Pure SVG standard ("Robot & Cây xanh" eco-lab identity).
  Use when designing, upgrading, or auditing any 2.5D interactive visualization scene
  in src/components/iso-stage/scenes/.
---

# KT-Learning 2.5D Isometric Diorama Standard

## 1. Visual Identity ("Robot & Cây xanh" Eco-Lab)
- **Palette (Soft high-craft light/warm surfaces, dark ink contour `#23221F` `1.5–1.8px`):**
  - Robot / Active: Blue gradient (`#BFDDFB → #8BC0F7` top, `#76B2F2 → #4F93DF` side).
  - Healthy Plant / Done / True: Eco-Green gradient (`#CCEED9 → #9BDAB4` top, `#86CC9F → #5EB37E` side).
  - Water Tank / Flow: Cyan gradient (`#CCF0F4 → #8FD9E3` top, `#5DB9C7 → #4A9FAD` side).
  - Garden Soil / Pending: Warm Soil gradient (`#EFE7D8 → #DFD2BC` top, `#D4C3A8 → #BDA889` side).
  - Warning / Continue: Amber gradient (`#FBE5B0 → #F4CA74` top, `#E7B858 → #D49E3B` side).
  - Error / Break / False: Rose gradient (`#FCD5D0 → #F5ACA3` top, `#EB9489 → #D87367` side).
- **Never copy third-party branding/themes** (no velvet stanchion queues, no foreign English labels). All learner-facing labels are crisp Vietnamese.

## 2. Mandatory Pure SVG Layer Order
Inside `<svg>` (never Canvas/WebGL/foreignObject):
1. `<defs>`: `<IsoStageDefs prefix={defsPrefix} />` (scoped gradients, `#blur-sm/md/lg`, `#cyl-sheen`, `#arrow-ink`, `#arrow-muted`, `28×14` `#iso-grid` + elliptical `#grid-mask` fade).
2. `layer-floor`: Dashed floor zones (`matrix(1 0.5 -1 0.5 x y)` only for floor captions).
3. `layer-links`: `2:1` isometric connector `<path id={...}>` with quadratic `Q` rounded bends and crisp arrowheads.
4. `layer-packets`: `<IsoPacketLayer />` driving `<circle>` / `<rect>` packets via `requestAnimationFrame` + `SVGPathElement.getPointAtLength()` + arrival `ripple` rings (never CSS `offset-path` or `<animateMotion>`).
5. `layer-ents`: `<RoundedIsoBlock>` (8-pass rounded bevels with top-front white rim highlight), `<IsoCylinder>` (water tank / database), `<PlantGrowth>` (4 real growth stages `0..3`), `<RobotEmblem>`.
6. `layer-over`: `<HardShadowPill>` (`+2.2px` ink offset shadow) with unskewed 2D typography for maximum legibility.

## 3. Shared Primitives
Always import from `src/components/iso-stage/scenes/isoPrimitives.tsx`:
- `IsoStageDefs`, `RoundedIsoBlock`, `IsoCylinder`, `PlantGrowth`, `RobotEmblem`, `HardShadowPill`, `IsoPacketLayer`.

## 4. Non-Negotiable Engineering Rules
- **Reversible Time-Travel:** Only read `allSteps.slice(0, step.stepIndex + 1)` — NEVER inspect future steps so stepping backward restores exact state.
- **SSR / jsdom safety:** `IsoPacketLayer` must guard `typeof pathEl.getTotalLength === 'function'` and respect `prefers-reduced-motion: reduce`.
- **Unique SVG `<defs>` IDs:** Always prefix gradient/filter/marker IDs with `helpers.defsPrefix` (from `useId()`).
- **No `style` prop collisions:** Place custom `style={{ cursor: 'pointer', ... }}` AFTER `{...interactiveProps(...)}`.
- **Preserve `data-testid` contracts** in `tests/components/iso-stage/isoStage.test.tsx`.
