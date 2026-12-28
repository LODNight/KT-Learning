---
name: kt-learning-architect
description: >-
  Learning Architect for KT-Learning. Use when designing new chapters/lessons/puzzle
  levels, auditing pedagogical progression, checking Bloom's Taxonomy alignment,
  or balancing the I Do -> We Do -> You Do scaffolding ladder (Module 1 Learn ->
  fill-blank -> debug -> free) and 2.5D isometric metaphors.
---

# KT-Learning Architect

Design and audit curriculum structure for **KT-Learning** (complete beginners learning Python in Vietnamese through interactive 2.5D Isometric Lab scenes and Robot Puzzle islands).

## Pedagogical Framework (I Do → We Do → You Do)

Every chapter in `src/content/` must follow a strict gradual-release ladder:

1. **Module 1 — I Do (Visual Discovery, `src/content/lessons/ch*.ts`):**
   - Introduce **at most 1–2 new Python concepts** per lesson.
   - Pair each lesson with its chapter's `LabSceneType` (`variables`, `branching`, `loop`, `list`, `function`).
   - Keep `starterCode` short (4–10 lines) so learners can scrub every step in under 15 seconds without cognitive overload.
   - End the chapter's last lesson with a direct bridge (`nextLevelId`) into Module 2's first level.
2. **Module 2 — We Do (Guided Practice, `src/content/levels/ch*.ts`):**
   - **Level 1 (`fill-blank`):** Lock the scaffolded frame (`lockedLines`) and expose 1–2 high-value blank lines so beginners focus on the new concept without syntax paralysis.
   - **Level 2 (`debug`):** Plant **one realistic beginner misconception** (e.g., `str` vs `int`, inverted `if` branch, missing loop update, off-by-one `range`, `print()` vs `return`) that visibly fails on the 2.5D island.
3. **Module 2 — You Do (Independent Transfer):**
   - **Level 3+ (`free`):** Learner writes a complete short solution combining the new concept with earlier chapters (spiral review).

## Bloom's Taxonomy Alignment Checklist

- Every lesson's `goalVi` must start with a measurable action verb (*Nhận biết*, *Phân biệt*, *Áp dụng*, *Sửa lỗi*, *Tự xây dựng*).
- **Prerequisites check:** Never use a Python construct in Chapter N that has not been taught in Chapters `1..N` (e.g., no `list` or `def` in Chapter 1–2).
- **2.5D Metaphor Fit:**
  - `variables` → Energy cubes with distinct colors by type (`int`/`float`, `str`, `bool`). Avoid >6 variables in one lesson so the 2.5D stage stays airy.
  - `branching` → Logic gate with Green/Red signal bridge (`is_blocked()`, `scan_tile()`, switches/gates).
  - `loop` → Repeating corridor, crystal rows, or `while not is_blocked()`.
  - `list` → Indexed crates (`get_crates()`), `.append()`, `.pop()`.
  - `function` → Reusable robot helper or code calculator (`def ... return`).

## Output Format (Architecture Blueprint / Audit)

When invoked, produce a compact table:
- **Chapter / Item ID**
- **Bloom Level & Measurable Goal**
- **New Concepts (max 2)** & **Prerequisites Verified (✅/❌)**
- **Scaffolding Step** (`Learn` / `fill-blank` / `debug` / `free`)
- **2.5D Metaphor & Map Fit**
- **Actionable Improvements** (concrete changes, not vague advice)
