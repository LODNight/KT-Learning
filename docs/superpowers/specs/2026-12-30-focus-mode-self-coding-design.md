# KT-Learning — Focus Mode (2-Pane) & Self-Coding Redesign

**Date:** 2026-12-30  
**Status:** Approved

## Intent & Goals
- Let students write Python code from scratch in both **Module 1 (29 lessons)** and **Module 2 (39 game levels)** instead of editing a couple of pre-filled lines.
- Strip navigation chrome (`Navbar` & `Footer`) from active lesson/challenge pages so learners focus purely on **2 full-height panes: Codebase | 2.5D Model**.
- Move secondary panels (**Step History**, **Mission/Goal**, **Hints**, **Variables & Console**) into compact floating layers / `<select>` dropdowns so they never crowd the 2 core panes.

## Approaches Considered
1. **Route-aware `AppShell` (Chosen):** Detect `/learn/[ch]/[lesson]` and `/play/[ch]/[level]` via `usePathname()` inside `AppShell.tsx` and omit `Navbar` & `Footer`. Minimal diff (~10 lines), zero URL/folder churn, keeps SSR and tests intact.
2. **Next.js Route Groups `(main)` / `(focus)` (Rejected):** Requires moving multiple route directories with no user-facing benefit.

## Key Decisions
- **39 Game Levels (`PlayWorkspace`):** Editor starts completely empty (`""`), `lockedLines` disabled (all lines freely editable), no "insert starter template" button. Keeps quick robot command chips and tiered text hints (`HintDrawer` in a floating layer). Level descriptions updated so none assume pre-filled buggy code in the editor.
- **29 Visual Lessons (`LearnWorkspace`):** Editor starts completely empty (`""`), with a **"Nạp code mẫu"** button to load `lesson.starterCode` on demand.
- **Focus Layout (`100dvh`):**
  - Slim 48px top bar: `← Quay lại`, Chapter/Item title, compact layer toggles (`Đề bài`, `Gợi ý`, `Biến & Console`), and `Sáng/Tối` theme toggle.
  - Left pane (50%): `PlaybackBar` + full-height `CodeEditor`.
  - Right pane (50%): full-height 2.5D stage + floating bottom bar containing a **Step History `<select>`** (`Bước X/Y (Dòng L)`) + current explanation.
  - Errors & failure feedback float cleanly at the bottom of the stage/editor without pushing layout.
