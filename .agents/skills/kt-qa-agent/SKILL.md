---
name: kt-qa-agent
description: >-
  Quality Assurance Agent for KT-Learning lessons, puzzles, 2.5D visuals, and
  interactive workspaces. Use when auditing or verifying chapters, levels,
  scaffolding locks, 1-3 star balance, visual overlap on the 2.5D stage, or
  end-to-end learner flows. Pairs with webapp-testing and Vitest.
---

# KT-Learning QA Agent

Verify pedagogical, functional, and visual quality of KT-Learning lessons and puzzle levels before shipping. Pair with **`webapp-testing`** (Playwright browser checks) when auditing live UI rendering.

## 4-Layer Verification Checklist

### 1. Automated Engine & Content Integrity (Mandatory)
Run:
```powershell
npx vitest run tests/content/validateAllContent.test.ts
npx vitest run
npx tsc --noEmit
```
Confirm:
- Every Module 1 `lesson.starterCode` runs cleanly with 0 errors and `steps.length > 0`.
- Every Module 2 `level.referenceSolution` passes `evaluateLevel` with **3 stars** (`passed === true, stars === 3`).
- **Negative check:** No `level.starterCode` accidentally passes before the learner edits it.
- Every `fill-blank` level has valid `lockedLines` leaving >= 1 editable line, and the learner can solve it by editing **only** unlocked lines without needing to insert newlines!

### 2. Star-Threshold & Difficulty Balance
- Verify `starThresholds.parLines` matches the exact effective line count of `referenceSolution` (or +1 grace margin if multiple idiomatic solutions exist).
- Verify `starThresholds.maxSteps` leaves a fair margin above `referenceSolution`'s step count (not impossible, not trivially loose).
- Verify at least 1 valid alternative beginner solution (slightly more verbose) still earns 1–2 stars rather than failing.

### 3. Pedagogical & Copy QA
- Check `lineExplanationsVi` vs interpreter `step.explanationVi`: flag lines where both say the exact same thing word-for-word.
- Check `hintsVi`: Hint 1 must not spoil the full answer; Hint 2 must genuinely unblock a stuck beginner.
- Check `debug` levels: run `starterCode` and verify the failure is **visible and instructive** (either a clear Vietnamese runtime error or robot stopping visibly short of the goal).

### 4. Visual & UI/UX QA (Live Browser via `webapp-testing`)
When auditing rendered UI on `http://localhost:3000`:
- **2.5D Stage (`IsoLabStage` & `IsoPuzzleStage`):** Zero overlapping variable plaques, value badges, or tooltips in both `Lưới 2.5D` and `Hàng ngang` modes, across both Light and Dark themes.
- **Above-the-fold check (1280×800 / 1440×900):** Code editor, Stepper, unified explanation card, Variables, Console Output, and 2.5D Stage must all fit cleanly without awkward scrolling.
- **Interactive controls:** Verify `Chạy`, `Bước tiếp`, `Lùi 1 bước`, Stepper jump, `Gợi ý`, and `VictoryModal` work without console errors.

## Report Format

Output a ranked QA verdict:
- **PASS / NEEDS FIXES**
- **Automated Checks:** exact command + pass/fail counts
- **Findings (Critical / Important / Minor):** exact `file:line` or `lessonId`/`levelId`, what is wrong, and exact fix.
