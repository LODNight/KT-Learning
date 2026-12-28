---
name: kt-lesson-pipeline
description: >-
  4-Stage Gated Pipeline orchestrator for designing, authoring, polishing, and
  QA-verifying KT-Learning chapters, lessons, and 2.5D puzzle levels. Coordinates
  kt-learning-architect, kt-content-agent (+ doc-coauthoring), UI/UX skills
  (frontend-design, design-taste-frontend, ui-ux-pro-max), and kt-qa-agent
  (+ webapp-testing). Use to run the full 4-stage workflow or a single stage.
---

# KT-Learning 4-Stage Lesson Quality Pipeline

Coordinate all KT-Learning curriculum, content, UI/UX, and QA skills in a repeatable **4-stage gated workflow**. You may run the **full 4-stage pipeline** (for a new chapter or major upgrade) or invoke **any single stage** on demand.

## Pipeline Overview & Skill Map

```text
[Stage 1: Architecture] ──► [Stage 2: Content] ──► [Stage 3: Visual & UX] ──► [Stage 4: QA Gate]
 kt-learning-architect       kt-content-agent       frontend-design            kt-qa-agent
                             + doc-coauthoring      + design-taste-frontend    + webapp-testing
                                                    + ui-ux-pro-max            + validateAllContent
```

### Stage 1 — Learning Architecture (`kt-learning-architect`)
- **Goal:** Lock chapter/lesson learning objectives (Bloom's Taxonomy), prerequisites, concept budget (<= 2 new concepts/lesson), scaffolding progression (`Learn` → `fill-blank` → `debug` → `free`), and 2.5D metaphor fit.
- **Gate 1 (must pass before Stage 2):** No forward-referenced Python concepts; clear measurable `goalVi`; every `debug` level targets one concrete beginner misconception.

### Stage 2 — Content & Copy Authoring (`kt-content-agent` + `doc-coauthoring`)
- **Goal:** Author/refine `src/content/lessons/ch*.ts` and `src/content/levels/ch*.ts` — non-redundant `lineExplanationsVi` ("why" > "what"), clean Vietnamese identifiers, tiered `hintsVi`, 2.5D island maps, and 3-star `referenceSolution`.
- **Gate 2 (must pass before Stage 3):** `npx vitest run tests/content/validateAllContent.test.ts` passes 100%, and `lineExplanationsVi` adds pedagogical value beyond runtime `explanationVi`.

### Stage 3 — Visual & 2.5D UI/UX Polish (`frontend-design` + `design-taste-frontend` + `ui-ux-pro-max`)
- **Goal:** Verify that the chapter's lessons and puzzles look crisp, balanced, and uncrowded on `IsoLabStage` (`Lưới 2.5D` + `Hàng ngang`), `IsoPuzzleStage`, and `ExecutionVisualizer` (Light & Dark modes).
- **Gate 3 (must pass before Stage 4):** Zero label collisions, balanced island framing, and clear above-the-fold hierarchy. (Skip code edits in Stage 3 if no visual issues are found.)

### Stage 4 — QA Verification Gate (`kt-qa-agent` + `webapp-testing`)
- **Goal:** Run full automated verification (`npx vitest run`, `npx tsc --noEmit`), verify star thresholds & `fill-blank` solvability without newlines, audit copy/hints, and optionally run live browser checks with `webapp-testing`.
- **Gate 4 (Ship criteria):** Zero Critical/Important findings, all tests green, clean git commit.

## Usage Modes

- **Full Audit (Read-only first):** Run Stages 1 → 4 in audit mode on an existing chapter (e.g. *"Audit Chương 1 bằng kt-lesson-pipeline"*) and present a prioritized improvement report before editing files.
- **Full Upgrade / New Chapter:** Run Stages 1 → 4 with edits + tests + commit.
- **Single Stage:** Invoke `kt-learning-architect`, `kt-content-agent`, or `kt-qa-agent` directly for targeted work.
