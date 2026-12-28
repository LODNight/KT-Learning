# KT-Learning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **KT-Learning**, an interactive Vietnamese learn-and-play Python web app with a split-screen step-by-step execution visualizer, a lightweight 2.5D Isometric SVG stage (*Xưởng Robot & Khối Năng Lượng*), 5 foundational Python chapters (12 visual lessons + 17 scaffolded puzzle levels), and hybrid `localStorage` + Firebase Auth/Firestore progress & leaderboard sync.

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS) hosting a pure-TypeScript, framework-agnostic Python subset interpreter (`src/engine/python/`) that emits immutable `TraceStep[]` snapshots for instant forward/backward stepping. A declarative 2.5D Isometric SVG renderer (`src/components/iso-stage/`) renders both hand-crafted Lab Mode scenes (Module 1) and Robot Island Puzzle scenes (Module 2) from the same `TraceStep` stream, paired with CodeMirror 6 (`src/components/editor/`) and Firebase Auth/Firestore (`src/lib/firebase/`).

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, CodeMirror 6 (`@codemirror/view`, `@codemirror/state`, `@codemirror/lang-python`), Framer Motion, Zustand, Firebase JS SDK (`firebase`), Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-kt-learning-design.md`

## Global Constraints

- **Instant startup (<1s):** Zero WebAssembly/Pyodide download and zero WebGL requirement; pure TypeScript interpreter + SVG 2.5D Isometric rendering.
- **Language-agnostic trace contract:** `src/engine/python/` must output `ExecutionResult` (`steps: TraceStep[]`, `error?: FriendlyError`) with zero React/DOM imports so future languages can plug into the same visualizer and stage.
- **Infinite-loop & stack safety:** Enforce `MAX_STEPS = 500` and `MAX_CALL_DEPTH = 64`; never hang the browser thread.
- **Vietnamese-first UX:** All UI copy, lesson explanations, per-step `explanationVi`, hints, and syntax/runtime error messages must be natural, beginner-friendly Vietnamese.
- **Guest-first persistence:** Users can learn and play immediately without signing in (`localStorage`), with automatic max-progress merge upon Firebase sign-in.
- **Strict Firestore Security Rules:** Delegate `firestore.rules` authoring to the `firestore-rules-author` subagent; enforce `request.auth.uid == uid`, `0 <= stars <= 3`, `totalStars <= MAX_MVP_STARS`, `completedLevels <= MAX_MVP_LEVELS`, and no PII exposure in `leaderboard/{uid}`.
- **Responsive + Theme:** Support Light (default Cozy Isometric Lab warm palette) and Dark mode; 2-column split screen at `>= 1024px`, clean tabbed/stacked layout on smaller viewports.

## Review Focus

1. **Infinite loops & deep recursion (`while True:`, unbounded `def f(): f()`):** Must stop cleanly at `MAX_STEPS = 500` / `MAX_CALL_DEPTH = 64`, preserve recorded `TraceStep[]` up to the cutoff, and return a friendly Vietnamese `FriendlyError` (pinned in Task 3).
2. **Broken indentation, missing `:`, and UTF-8 Vietnamese strings/comments:** Lexer/parser must preserve Vietnamese characters (`"Xin chào"`, comments) and return 1-based line numbers + Vietnamese hints instead of throwing raw exceptions (pinned in Task 2).
3. **Invalid Robot World actions (walking into walls/void, `pick()` on empty tile, `send_code()` away from terminal, `move(-1)` or `move(999)`):** Must halt safely with a clear Vietnamese `FriendlyError` and never leave the robot at out-of-bounds coordinates (pinned in Task 3).
4. **Guest-to-Cloud progress merge conflicts:** Merging local guest progress with existing Firestore progress must keep the highest `stars` and `completed` status per item, retain `bestCode` from the highest-star run, and accurately recompute `totalStars` and `completedLevels` (pinned in Task 9).
5. **Empty/comment-only submissions & locked-line protection in `fill-blank` scaffolding:** Submitting empty code must show a helpful Vietnamese prompt (never award stars or crash), and locked lines in `fill-blank` levels must remain uneditable (pinned in Task 4 & Task 6).

---

## File Structure Overview

- `src/types/trace.ts`, `src/types/content.ts`, `src/types/progress.ts` — Core shared contracts (`TraceStep`, `WorldState`, `LessonSpec`, `LevelSpec`, `UserProgress`).
- `src/engine/python/` — `errors.ts`, `lexer.ts`, `parser.ts`, `world.ts`, `builtins.ts`, `interpreter.ts`, `index.ts`.
- `src/engine/evaluator.ts` — Level win-condition and 1–3 star calculator.
- `src/components/iso-stage/` — `isoMath.ts`, `IsoLabStage.tsx`, `IsoPuzzleStage.tsx`.
- `src/components/editor/` — `CodeEditor.tsx`, `PlaybackBar.tsx`.
- `src/components/visualizer/` — `ExecutionVisualizer.tsx`.
- `src/content/` — `chapters.ts`, `lessons/ch1..ch5.ts`, `levels/ch1..ch5.ts`, `index.ts`.
- `src/lib/firebase/` — `config.ts`, `auth.ts`, `progressSync.ts`; `firestore.rules`.
- `src/store/useProgressStore.ts`, `src/store/useThemeStore.ts`.
- `src/components/layout/Navbar.tsx`, `src/components/play/VictoryModal.tsx`, `src/components/play/HintDrawer.tsx`.
- `src/app/` — `layout.tsx`, `page.tsx`, `learn/page.tsx`, `learn/[chapter]/[lessonId]/page.tsx`, `play/page.tsx`, `play/[chapter]/[levelId]/page.tsx`, `profile/page.tsx`, `leaderboard/page.tsx`.

---

### Task 1: Project Scaffolding, Design Tokens & Core Contracts

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `src/app/globals.css`
- Create: `src/types/trace.ts`, `src/types/content.ts`, `src/types/progress.ts`
- Test: `tests/types/contracts.test.ts`

**Interfaces:**
- Produces:
  - `src/types/trace.ts`: `PyValue`, `TraceEvent`, `VariableSnapshot`, `CallFrameSnapshot`, `Direction` (`'N'|'E'|'S'|'W'`), `TileType` (`'floor'|'wall'|'void'|'goal'|'switch'|'gate'|'terminal'|'conveyor'`), `WorldState`, `TraceStep`, `FriendlyError`, `ExecutionResult`
  - `src/types/content.ts`: `ChapterMeta`, `LabSceneType` (`'variables'|'branching'|'loop'|'list'|'function'`), `LessonSpec`, `EditorMode` (`'fill-blank'|'debug'|'free'`), `WinCondition`, `LevelSpec`
  - `src/types/progress.ts`: `ItemProgress`, `UserProgressMap`, `UserProfile`, `LeaderboardEntry`

- [ ] **Step 1: Scaffold Next.js App Router + TypeScript + Tailwind + Vitest**

Initialize Next.js in `d:\Coding_Design\Personal\KT-Learning` with TypeScript, Tailwind CSS, App Router, `src/` directory, plus dependencies: `lucide-react`, `framer-motion`, `zustand`, `firebase`, `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-python`, `@codemirror/language`, `@lezer/highlight`, and devDependencies: `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`. Configure `vitest.config.ts` with `@/*` path alias matching `tsconfig.json`. Configure `src/app/globals.css` with Light (warm Monument Valley pastel `#FAF7F2` surface, `#1E2430` ink, `#3B82F6`/`#F59E0B`/`#10B981` energy accents) and Dark (`[data-theme="dark"]` `#11151E` surface) CSS variables and `Be Vietnam Pro` + `JetBrains Mono` font variables.

- [ ] **Step 2: Write the failing contract test**

Create `tests/types/contracts.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createEmptyWorldState } from '@/types/trace';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

describe('Core contracts', () => {
  it('creates an immutable default world state with robot facing East', () => {
    const world = createEmptyWorldState(5, 5);
    expect(world.width).toBe(5);
    expect(world.height).toBe(5);
    expect(world.robot.facing).toBe('E');
    expect(world.tiles).toHaveLength(5);
    expect(world.tiles[0]).toHaveLength(5);
  });

  it('defines consistent MVP star ceiling', () => {
    expect(MAX_MVP_STARS).toBe(MAX_MVP_LEVELS * 3);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/types/contracts.test.ts`
Expected: FAIL (cannot resolve `@/types/trace`).

- [ ] **Step 4: Define `src/types/trace.ts`, `src/types/content.ts`, and `src/types/progress.ts`**

Export all interfaces listed in `Interfaces`, plus `createEmptyWorldState(width: number, height: number): WorldState` in `src/types/trace.ts` and `MAX_MVP_LEVELS = 17`, `MAX_MVP_STARS = 51` in `src/types/progress.ts`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/types/contracts.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git init
git add .
git commit -m "chore: scaffold Next.js app, design tokens, and core TypeScript contracts"
```

---

### Task 2: Python Lexer & Recursive-Descent Parser (with Vietnamese Syntax Errors)

**Files:**
- Create: `src/engine/python/errors.ts`, `src/engine/python/lexer.ts`, `src/engine/python/parser.ts`
- Test: `tests/engine/python/parser.test.ts`

**Interfaces:**
- Consumes: `FriendlyError` from `@/types/trace`
- Produces:
  - `src/engine/python/errors.ts`: `PythonFriendlyError` (extends `Error`, holds `friendly: FriendlyError`)
  - `src/engine/python/lexer.ts`: `TokenType`, `Token`, `tokenize(source: string): Token[]`
  - `src/engine/python/parser.ts`: `ProgramNode`, `StmtNode`, `ExprNode`, `parse(source: string): ProgramNode`

- [ ] **Step 1: Write failing tests for lexer & parser (including Review Focus #2)**

Create `tests/engine/python/parser.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { tokenize } from '@/engine/python/lexer';
import { parse } from '@/engine/python/parser';
import { PythonFriendlyError } from '@/engine/python/errors';

describe('Python Lexer & Parser', () => {
  it('tokenizes indentation blocks and preserves UTF-8 Vietnamese strings and comments', () => {
    const code = 'msg = "Xin chào Việt Nam" # lời chào\nif True:\n    print(msg)\n';
    const tokens = tokenize(code);
    expect(tokens.some((t) => t.type === 'STRING' && t.value === 'Xin chào Việt Nam')).toBe(true);
    expect(tokens.some((t) => t.type === 'INDENT')).toBe(true);
    expect(tokens.some((t) => t.type === 'DEDENT')).toBe(true);
  });

  it('parses all 5 MVP constructs: assign, if/elif/else, for/while, list/index, def/return', () => {
    const code = [
      'items = [1, 2, 3]',
      'items[0] = 10',
      'def double(x):',
      '    return x * 2',
      'for i in range(3):',
      '    if i == 1:',
      '        continue',
      '    elif i == 2:',
      '        break',
      '    else:',
      '        print(double(items[i]))',
    ].join('\n');
    const ast = parse(code);
    expect(ast.body).toHaveLength(4);
    expect(ast.body[2].kind).toBe('FuncDef');
    expect(ast.body[3].kind).toBe('For');
  });

  it('throws friendly Vietnamese error with 1-based line number when missing colon after if', () => {
    const code = 'x = 5\nif x > 3\n    print(x)\n';
    expect(() => parse(code)).toThrow(PythonFriendlyError);
    try {
      parse(code);
    } catch (e) {
      const err = e as PythonFriendlyError;
      expect(err.friendly.line).toBe(2);
      expect(err.friendly.messageVi).toContain(':');
    }
  });

  it('throws friendly Vietnamese error on inconsistent indentation', () => {
    const code = 'if True:\n    x = 1\n  y = 2\n';
    expect(() => parse(code)).toThrow(PythonFriendlyError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/engine/python/parser.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `errors.ts`, `lexer.ts`, and `parser.ts`**

- `lexer.ts`: Convert tabs to 4 spaces (or reject mixed tabs with a Vietnamese indentation hint), track an indent stack emitting `INDENT`/`DEDENT`/`NEWLINE`, handle single/double-quoted UTF-8 strings, `#` comments, numbers (`int`/`float`), keywords (`if`, `elif`, `else`, `for`, `in`, `while`, `break`, `continue`, `def`, `return`, `and`, `or`, `not`, `True`, `False`, `None`), and operators (`==`, `!=`, `<=`, `>=`, `//`, `+=`, `-=`, `=`, `+`, `-`, `*`, `/`, `%`, `<`, `>`, `(`, `)`, `[`, `]`, `,`, `:`, `.`).
- `parser.ts`: Recursive-descent parser with operator precedence (`or` < `and` < `not` < comparisons < `+ -` < `* / // %` < unary `-` < call/index/attribute < primary). Attach 1-based `line` to every `StmtNode`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/engine/python/parser.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/engine/python/errors.ts src/engine/python/lexer.ts src/engine/python/parser.ts tests/engine/python/parser.test.ts
git commit -m "feat(engine): add Python subset lexer and parser with Vietnamese errors"
```

---

### Task 3: Step-by-Step Python Interpreter, World API & Trace Recorder

**Files:**
- Create: `src/engine/python/world.ts`, `src/engine/python/builtins.ts`, `src/engine/python/interpreter.ts`, `src/engine/python/index.ts`
- Test: `tests/engine/python/interpreter.test.ts`

**Interfaces:**
- Consumes: `parse` from `./parser`, `PythonFriendlyError` from `./errors`, `WorldState`, `TraceStep`, `ExecutionResult`, `PyValue` from `@/types/trace`
- Produces:
  - `src/engine/python/index.ts`: `runPython(source: string, initialWorld?: WorldState, options?: { maxSteps?: number; maxCallDepth?: number }): ExecutionResult`
  - `src/engine/python/world.ts`: `cloneWorld(world: WorldState): WorldState`, `applyWorldAction(world: WorldState, action: string, args: PyValue[]): { world: WorldState; result: PyValue; explanationVi: string }`

- [ ] **Step 1: Write failing tests covering all 5 chapters + Review Focus #1 & #3**

Create `tests/engine/python/interpreter.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { runPython } from '@/engine/python';
import { createEmptyWorldState } from '@/types/trace';

describe('Python Step-by-Step Interpreter', () => {
  it('traces variables, if/elif/else, for/while, list methods, and def/return with Vietnamese explanations', () => {
    const code = [
      'nums = [2, 4]',
      'nums.append(6)',
      'def total(arr):',
      '    s = 0',
      '    for n in arr:',
      '        s += n',
      '    return s',
      'res = total(nums)',
      'print(res)',
    ].join('\n');
    const result = runPython(code);
    expect(result.error).toBeUndefined();
    expect(result.steps.length).toBeGreaterThan(5);
    const last = result.steps[result.steps.length - 1];
    expect(last.output).toEqual(['12']);
    expect(last.variables.global.res).toBe(12);
    expect(last.explanationVi.length).toBeGreaterThan(0);
  });

  it('halts infinite loops at MAX_STEPS=500 with friendly Vietnamese error and preserves trace', () => {
    const result = runPython('i = 0\nwhile True:\n    i += 1\n');
    expect(result.error).toBeDefined();
    expect(result.error?.code).toBe('MAX_STEPS_EXCEEDED');
    expect(result.steps.length).toBe(500);
  });

  it('halts deep recursion at MAX_CALL_DEPTH=64 safely', () => {
    const result = runPython('def loop():\n    return loop()\nloop()\n');
    expect(result.error?.code).toBe('MAX_CALL_DEPTH');
  });

  it('executes Robot World API (move, scan_tile, send_code) and blocks wall/out-of-bounds safely', () => {
    const world = createEmptyWorldState(3, 1);
    world.tiles[0][2] = 'wall';
    const ok = runPython('move(1)', world);
    expect(ok.error).toBeUndefined();
    expect(ok.steps[ok.steps.length - 1].worldState.robot.x).toBe(1);

    const blocked = runPython('move(2)', world);
    expect(blocked.error?.code).toBe('WORLD_BLOCKED');
    expect(blocked.steps[blocked.steps.length - 1].worldState.robot.x).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/engine/python/interpreter.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `world.ts`, `builtins.ts`, `interpreter.ts`, and `index.ts`**

- `world.ts`: Pure immutable world transitions for `move(steps=1)` (rejects negative/non-int or stepping into `'wall'`/`'void'`/closed `'gate'`/out-of-bounds with `WORLD_BLOCKED`), `turn_left()`, `turn_right()`, `pick()`, `drop()`, `use_switch()`, `is_blocked()`, `has_item()`, `scan_tile()`, `send_code(value)`, `get_crates()`.
- `builtins.ts`: Implement `print`, `len`, `range(stop | start, stop, step?)`, `int`, `float`, `str`, `abs`, `min`, `max`, plus list methods `.append(x)` and `.pop(idx?)`.
- `interpreter.ts`: Walk AST with lexical + global scopes, recording a deep-cloned `TraceStep` on every statement/branch/call/return/world action. Enforce `MAX_STEPS = 500` and `MAX_CALL_DEPTH = 64`. Generate concise Vietnamese `explanationVi` for every step (e.g., `"Gán biến energy = 3"`, `"Điều kiện energy >= 3 đúng (True)"`, `"Robot tiến 1 bước tới ô (1, 0)"`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/engine/python/interpreter.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/engine/python/ tests/engine/python/interpreter.test.ts
git commit -m "feat(engine): implement step-by-step Python interpreter, World API, and trace recorder"
```

---

### Task 4: Level Evaluator & Star Rating Engine

**Files:**
- Create: `src/engine/evaluator.ts`
- Test: `tests/engine/evaluator.test.ts`

**Interfaces:**
- Consumes: `ExecutionResult` from `@/types/trace`, `LevelSpec` from `@/types/content`
- Produces:
  - `src/engine/evaluator.ts`: `EvaluationResult` (`passed`, `stars: 0|1|2|3`, `reasonsVi: string[]`, `effectiveLines: number`, `stepCount: number`), `evaluateLevel(level: LevelSpec, source: string, execution: ExecutionResult, usedHints: boolean): EvaluationResult`

- [ ] **Step 1: Write failing tests (including Review Focus #5 empty submission)**

Create `tests/engine/evaluator.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { evaluateLevel } from '@/engine/evaluator';
import { runPython } from '@/engine/python';
import { createEmptyWorldState } from '@/types/trace';
import type { LevelSpec } from '@/types/content';

const sampleLevel: LevelSpec = {
  id: 'ch1-lvl1',
  chapterId: 'ch1',
  order: 1,
  title: 'Bước đầu tiên',
  descriptionVi: 'Di chuyển robot tới ô đích.',
  editorMode: 'free',
  starterCode: '',
  referenceSolution: 'move(2)',
  initialWorld: (() => {
    const w = createEmptyWorldState(3, 1);
    w.tiles[0][2] = 'goal';
    return w;
  })(),
  winCondition: { reachGoal: true },
  starThresholds: { parLines: 1, maxSteps: 10 },
  hintsVi: ['Dùng lệnh move(2)'],
};

describe('Level Evaluator', () => {
  it('returns 0 stars and helpful Vietnamese prompt on empty/comment-only submission', () => {
    const exec = runPython('# chỉ có comment\n', sampleLevel.initialWorld);
    const res = evaluateLevel(sampleLevel, '# chỉ có comment\n', exec, false);
    expect(res.passed).toBe(false);
    expect(res.stars).toBe(0);
    expect(res.reasonsVi[0]).toContain('chưa viết lệnh');
  });

  it('awards 3 stars for optimal solution without hints and 2 stars when hints were used', () => {
    const exec = runPython('move(2)', sampleLevel.initialWorld);
    expect(evaluateLevel(sampleLevel, 'move(2)', exec, false).stars).toBe(3);
    expect(evaluateLevel(sampleLevel, 'move(2)', exec, true).stars).toBe(2);
  });

  it('awards 1 star when goal reached but exceeds parLines and hints were used', () => {
    const verbose = 'move(1)\nmove(1)';
    const exec = runPython(verbose, sampleLevel.initialWorld);
    expect(evaluateLevel(sampleLevel, verbose, exec, true).stars).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/engine/evaluator.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `evaluateLevel` in `src/engine/evaluator.ts`**

Count non-empty, non-comment `effectiveLines`. Reject empty code or runtime errors with `passed: false, stars: 0`. Check `winCondition` (`reachGoal`, `collectedItems`, `unlockedGates`, `expectedOutput`, `expectedVariables`). Star formula when `passed === true`: start at 3 stars; `-1` if `usedHints`; `-1` if `effectiveLines > starThresholds.parLines || stepCount > starThresholds.maxSteps`; floor at `1`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/engine/evaluator.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/engine/evaluator.ts tests/engine/evaluator.test.ts
git commit -m "feat(engine): add level win-condition evaluator and 1-3 star calculator"
```

---

### Task 5: 2.5D Isometric Projection & SVG Stage Renderer (Lab Mode + Puzzle Mode)

**Files:**
- Create: `src/components/iso-stage/isoMath.ts`, `src/components/iso-stage/IsoLabStage.tsx`, `src/components/iso-stage/IsoPuzzleStage.tsx`
- Test: `tests/components/iso-stage/isoStage.test.tsx`

**Interfaces:**
- Consumes: `TraceStep`, `WorldState` from `@/types/trace`, `LabSceneType` from `@/types/content`
- Produces:
  - `src/components/iso-stage/isoMath.ts`: `ISO_TILE_WIDTH`, `ISO_TILE_HEIGHT`, `projectIso(x: number, y: number, z?: number): { sx: number; sy: number }`, `sortPainterOrder<T extends { x: number; y: number; z?: number }>(items: T[]): T[]`
  - `src/components/iso-stage/IsoLabStage.tsx`: `IsoLabStage({ sceneType, step }: { sceneType: LabSceneType; step: TraceStep | null })`
  - `src/components/iso-stage/IsoPuzzleStage.tsx`: `IsoPuzzleStage({ world, lastActionVi }: { world: WorldState; lastActionVi?: string })`

- [ ] **Step 1: Write failing tests for isometric math & SVG stage rendering**

Create `tests/components/iso-stage/isoStage.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { projectIso, sortPainterOrder } from '@/components/iso-stage/isoMath';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { IsoPuzzleStage } from '@/components/iso-stage/IsoPuzzleStage';
import { createEmptyWorldState } from '@/types/trace';

describe('2.5D Isometric Stage', () => {
  it('projects 2:1 isometric coordinates and sorts back-to-front', () => {
    const p1 = projectIso(1, 0, 0);
    const p2 = projectIso(0, 1, 0);
    expect(p1.sx).toBeGreaterThan(0);
    expect(p2.sx).toBeLessThan(0);
    expect(p1.sy).toBe(p2.sy);

    const sorted = sortPainterOrder([{ x: 2, y: 2 }, { x: 0, y: 0 }, { x: 1, y: 0 }]);
    expect(sorted[0]).toEqual({ x: 0, y: 0 });
    expect(sorted[2]).toEqual({ x: 2, y: 2 });
  });

  it('renders variable energy boxes in Lab Mode with variable name and value', () => {
    render(
      <IsoLabStage
        sceneType="variables"
        step={{
          stepIndex: 0,
          line: 1,
          event: 'assign',
          explanationVi: 'Gán energy = 5',
          variables: { global: { energy: 5 } },
          changedVars: ['energy'],
          callStack: [],
          output: [],
          worldState: createEmptyWorldState(3, 3),
        }}
      />
    );
    expect(screen.getByText('energy')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('renders Robot mini and goal tile in Puzzle Mode', () => {
    const world = createEmptyWorldState(3, 3);
    world.tiles[0][2] = 'goal';
    render(<IsoPuzzleStage world={world} />);
    expect(screen.getByTestId('iso-robot')).toBeInTheDocument();
    expect(screen.getByTestId('iso-tile-2-0')).toHaveAttribute('data-tile-type', 'goal');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/iso-stage/isoStage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `isoMath.ts`, `IsoLabStage.tsx`, and `IsoPuzzleStage.tsx`**

- `isoMath.ts`: Standard 2:1 isometric projection (`sx = (x - y) * (ISO_TILE_WIDTH / 2)`, `sy = (x + y) * (ISO_TILE_HEIGHT / 2) - z * ISO_Z_HEIGHT`), painter's sort by `(x + y)` then `z`.
- `IsoLabStage.tsx`: Crisp Monument-Valley-style isometric SVG stage supporting all 5 `LabSceneType` metaphors (Variable Energy Cubes with hover/click tooltips, `if/else` Logic Gate with Green/Red signal bridge, Loop Conveyor Belt with live iteration counter, List Indexed Trays `0, 1, 2...`, Function Station Machine showing input args and `return` output).
- `IsoPuzzleStage.tsx`: Renders isometric 3D-extruded tiles (`floor`, `wall`, `void`, `goal`, `switch`, `gate`, `terminal`, `conveyor`), collectibles/crates, and animated Robot mini (`data-testid="iso-robot"`) with directional indicator and smooth Framer Motion position transitions.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/iso-stage/isoStage.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/iso-stage/ tests/components/iso-stage/isoStage.test.tsx
git commit -m "feat(iso-stage): build 2.5D Isometric SVG renderer for Lab Mode and Puzzle Mode"
```

---

### Task 6: CodeMirror 6 Editor (Interactive, Fill-Blank Scaffolding & Free Mode) + Playback Controls

**Files:**
- Create: `src/components/editor/CodeEditor.tsx`, `src/components/editor/PlaybackBar.tsx`
- Test: `tests/components/editor/editorControls.test.tsx`

**Interfaces:**
- Consumes: `EditorMode` from `@/types/content`
- Produces:
  - `src/components/editor/CodeEditor.tsx`: `CodeEditor({ value, onChange, activeLine, errorLine, mode, lockedLines, theme }: CodeEditorProps)`
  - `src/components/editor/PlaybackBar.tsx`: `PlaybackBar({ currentStep, totalSteps, isPlaying, speed, onRun, onReset, onStepBack, onStepForward, onTogglePlay, onSpeedChange }: PlaybackBarProps)`

- [ ] **Step 1: Write failing tests (including Review Focus #5 locked-line guard)**

Create `tests/components/editor/editorControls.test.tsx`:
```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PlaybackBar } from '@/components/editor/PlaybackBar';
import { canEditRange } from '@/components/editor/CodeEditor';

describe('Editor & Playback Controls', () => {
  it('blocks edits touching locked lines in fill-blank scaffolding mode', () => {
    expect(canEditRange([1, 3], 1, 1)).toBe(false);
    expect(canEditRange([1, 3], 2, 2)).toBe(true);
    expect(canEditRange([1, 3], 1, 2)).toBe(false);
  });

  it('invokes playback callbacks and disables Step Back at step 0', () => {
    const onStepForward = vi.fn();
    const onRun = vi.fn();
    render(
      <PlaybackBar
        currentStep={0}
        totalSteps={5}
        isPlaying={false}
        speed={1}
        onRun={onRun}
        onReset={vi.fn()}
        onStepBack={vi.fn()}
        onStepForward={onStepForward}
        onTogglePlay={vi.fn()}
        onSpeedChange={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /Lùi 1 bước/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Bước tiếp/i }));
    expect(onStepForward).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/editor/editorControls.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `CodeEditor.tsx` and `PlaybackBar.tsx`**

- `CodeEditor.tsx`: Mount CodeMirror 6 with `@codemirror/lang-python`, line-highlight `Decoration` for `activeLine` and `errorLine`, and `EditorState.transactionFilter` using `canEditRange(lockedLines, startLine, endLine)` to keep scaffolded frame lines read-only in `fill-blank` mode.
- `PlaybackBar.tsx`: Accessible Vietnamese buttons (`Chạy`, `Về đầu`, `Lùi 1 bước`, `Tạm dừng`/`Tiếp tục`, `Bước tiếp`), step counter (`Bước X / Y`), and speed selector (`0.5x`, `1x`, `1.5x`, `2x`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/editor/editorControls.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/editor/ tests/components/editor/editorControls.test.tsx
git commit -m "feat(editor): add CodeMirror 6 Python editor with fill-blank guard and playback bar"
```

---

### Task 7: Step-by-Step Execution Visualizer Panel

**Files:**
- Create: `src/components/visualizer/ExecutionVisualizer.tsx`
- Test: `tests/components/visualizer/ExecutionVisualizer.test.tsx`

**Interfaces:**
- Consumes: `TraceStep`, `FriendlyError` from `@/types/trace`
- Produces:
  - `src/components/visualizer/ExecutionVisualizer.tsx`: `ExecutionVisualizer({ step, error }: { step: TraceStep | null; error?: FriendlyError })`

- [ ] **Step 1: Write failing test**

Create `tests/components/visualizer/ExecutionVisualizer.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import { createEmptyWorldState } from '@/types/trace';

describe('ExecutionVisualizer', () => {
  it('displays Vietnamese step explanation, variables with type badges, call stack, and console output', () => {
    render(
      <ExecutionVisualizer
        step={{
          stepIndex: 2,
          line: 4,
          event: 'branch',
          explanationVi: 'Điều kiện energy >= 3 là Đúng (True)',
          conditionEval: { expr: 'energy >= 3', result: true },
          variables: { global: { energy: 5, items: [1, 2] } },
          changedVars: ['energy'],
          callStack: [{ name: 'main', line: 4 }],
          output: ['Đi thôi!'],
          worldState: createEmptyWorldState(2, 2),
        }}
      />
    );
    expect(screen.getByText(/Điều kiện energy >= 3/)).toBeInTheDocument();
    expect(screen.getByText('int')).toBeInTheDocument();
    expect(screen.getByText('list')).toBeInTheDocument();
    expect(screen.getByText('Đi thôi!')).toBeInTheDocument();
  });

  it('renders friendly Vietnamese error banner with line number and hint', () => {
    render(
      <ExecutionVisualizer
        step={null}
        error={{ code: 'SYNTAX_ERROR', line: 2, messageVi: 'Thiếu dấu hai chấm :', hintVi: 'Thêm : vào cuối dòng if' }}
      />
    );
    expect(screen.getByText(/Dòng 2/)).toBeInTheDocument();
    expect(screen.getByText(/Thiếu dấu hai chấm/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/visualizer/ExecutionVisualizer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ExecutionVisualizer.tsx`**

Render 4 clean sections: (1) Current step explanation banner + optional `conditionEval` pill (`True ✓` / `False ✗`), (2) Variable Inspector grouped by scope with type badges (`int`, `float`, `str`, `bool`, `list`) and highlight ring on `changedVars`, (3) Call Stack chips (shown when `callStack.length > 0`), (4) Console Output box, plus prominent Vietnamese Error card when `error` is present.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/visualizer/ExecutionVisualizer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/visualizer/ tests/components/visualizer/ExecutionVisualizer.test.tsx
git commit -m "feat(visualizer): add step-by-step execution diagram, variable inspector, and Vietnamese error banner"
```

---

### Task 8: 5-Chapter Vietnamese Curriculum & Puzzle Content + Automated Validation Harness

**Files:**
- Create: `src/content/chapters.ts`, `src/content/lessons/ch1.ts` .. `ch5.ts`, `src/content/levels/ch1.ts` .. `ch5.ts`, `src/content/index.ts`
- Test: `tests/content/validateAllContent.test.ts`

**Interfaces:**
- Consumes: `ChapterMeta`, `LessonSpec`, `LevelSpec` from `@/types/content`, `runPython` from `@/engine/python`, `evaluateLevel` from `@/engine/evaluator`
- Produces:
  - `src/content/index.ts`: `CHAPTERS: ChapterMeta[]`, `LESSONS: LessonSpec[]`, `LEVELS: LevelSpec[]`, `getLesson(chapterId, lessonId)`, `getLevel(chapterId, levelId)`, `getLessonsByChapter(chapterId)`, `getLevelsByChapter(chapterId)`

- [ ] **Step 1: Write the failing content validation harness**

Create `tests/content/validateAllContent.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { CHAPTERS, LESSONS, LEVELS } from '@/content';
import { runPython } from '@/engine/python';
import { evaluateLevel } from '@/engine/evaluator';

describe('5-Chapter Curriculum & Puzzle Validation Harness', () => {
  it('contains 5 chapters, 10-15 visual lessons, and 15-20 puzzle levels', () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(LESSONS.length).toBeGreaterThanOrEqual(10);
    expect(LESSONS.length).toBeLessThanOrEqual(15);
    expect(LEVELS.length).toBeGreaterThanOrEqual(15);
    expect(LEVELS.length).toBeLessThanOrEqual(20);
  });

  it('executes every Module 1 lesson starterCode with zero errors and >= 1 trace step', () => {
    for (const lesson of LESSONS) {
      const res = runPython(lesson.starterCode);
      expect(res.error, `Lesson ${lesson.id} failed: ${res.error?.messageVi}`).toBeUndefined();
      expect(res.steps.length).toBeGreaterThan(0);
    }
  });

  it('proves every Module 2 level referenceSolution passes with 3 stars', () => {
    for (const level of LEVELS) {
      const res = runPython(level.referenceSolution, level.initialWorld);
      expect(res.error, `Level ${level.id} errored: ${res.error?.messageVi}`).toBeUndefined();
      const evalRes = evaluateLevel(level, level.referenceSolution, res, false);
      expect(evalRes.passed, `Level ${level.id} did not pass`).toBe(true);
      expect(evalRes.stars, `Level ${level.id} did not get 3 stars`).toBe(3);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/content/validateAllContent.test.ts`
Expected: FAIL.

- [ ] **Step 3: Author the 5 Vietnamese chapters, 12 lessons, and 17 scaffolded levels**

- **Ch1 (Biến & Kiểu dữ liệu):** 2 lessons (`variables` Lab Scene) + 3 levels (`fill-blank` → `debug` → `free`, using `move(steps)` & `send_code(energy)`).
- **Ch2 (Điều kiện `if/elif/else`):** 3 lessons (`branching` Lab Scene) + 4 levels (using `is_blocked()`, `scan_tile()`, gates & switches).
- **Ch3 (Vòng lặp `for/while`):** 3 lessons (`loop` Lab Scene) + 4 levels (corridors, repeating crystal collection, `while not is_blocked()`).
- **Ch4 (Danh sách `list`):** 2 lessons (`list` Lab Scene) + 3 levels (`get_crates()`, indexing, `.append()`, looping over crates).
- **Ch5 (Hàm `def` & `return`):** 2 lessons (`function` Lab Scene) + 3 levels (reusable robot helper functions + computing/returning door codes).

- [ ] **Step 4: Run validation harness to verify all 29 items pass**

Run: `npx vitest run tests/content/validateAllContent.test.ts`
Expected: PASS (every lesson runs cleanly; every level reference solution earns 3 stars).

- [ ] **Step 5: Commit**

```powershell
git add src/content/ tests/content/validateAllContent.test.ts
git commit -m "feat(content): author 5 Python chapters (12 lessons, 17 levels) with automated 3-star validation"
```

---

### Task 9: Hybrid Progress Store (Guest `localStorage` + Firebase Auth & Firestore Sync) + Security Rules

**Files:**
- Create: `src/lib/firebase/config.ts`, `src/lib/firebase/auth.ts`, `src/lib/firebase/progressSync.ts`, `src/store/useProgressStore.ts`, `src/store/useThemeStore.ts`, `firestore.rules`, `.env.local.example`
- Test: `tests/store/progressMerge.test.ts`

**Interfaces:**
- Consumes: `ItemProgress`, `UserProgressMap`, `LeaderboardEntry`, `MAX_MVP_LEVELS`, `MAX_MVP_STARS` from `@/types/progress`
- Produces:
  - `src/lib/firebase/progressSync.ts`: `mergeProgressMaps(local: UserProgressMap, remote: UserProgressMap): UserProgressMap`, `computeTotals(progress: UserProgressMap): { totalStars: number; completedLevels: number; completedLessons: number }`, `syncProgressToCloud(uid, profile, progress)`, `fetchLeaderboard(limitCount?: number): Promise<LeaderboardEntry[]>`
  - `src/store/useProgressStore.ts`: `useProgressStore` (Zustand store with `progress`, `user`, `markLessonCompleted`, `recordLevelResult`, `hydrateFromLocal`, `syncOnLogin`)
  - `src/store/useThemeStore.ts`: `useThemeStore` (`theme: 'light'|'dark'`, `toggleTheme`)

- [ ] **Step 1: Write failing merge tests (pinning Review Focus #4)**

Create `tests/store/progressMerge.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { mergeProgressMaps, computeTotals } from '@/lib/firebase/progressSync';

describe('Guest-to-Cloud Progress Merge', () => {
  it('keeps highest stars and bestCode from the highest-star run across local and remote', () => {
    const local = {
      'ch1-lvl1': { itemId: 'ch1-lvl1', type: 'level' as const, completed: true, stars: 3 as const, bestCode: 'move(2)', updatedAt: 200 },
    };
    const remote = {
      'ch1-lvl1': { itemId: 'ch1-lvl1', type: 'level' as const, completed: true, stars: 1 as const, bestCode: 'move(1)\nmove(1)', updatedAt: 100 },
      'ch1-lvl2': { itemId: 'ch1-lvl2', type: 'level' as const, completed: true, stars: 2 as const, bestCode: 'move(3)', updatedAt: 150 },
    };
    const merged = mergeProgressMaps(local, remote);
    expect(merged['ch1-lvl1'].stars).toBe(3);
    expect(merged['ch1-lvl1'].bestCode).toBe('move(2)');
    expect(merged['ch1-lvl2'].stars).toBe(2);

    const totals = computeTotals(merged);
    expect(totals.totalStars).toBe(5);
    expect(totals.completedLevels).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/store/progressMerge.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement Firebase config/auth/sync, Zustand stores, and `firestore.rules`**

- `config.ts`: Read `NEXT_PUBLIC_FIREBASE_*` env vars safely (gracefully fall back to guest-only mode when Firebase env vars are not configured yet, so local dev works immediately!).
- `auth.ts`: Google Sign-In (`signInWithPopup`) + Email/Password Sign-In/Sign-Up + Sign-Out.
- `progressSync.ts`: Pure `mergeProgressMaps` & `computeTotals`, plus Firestore read/write helpers for `users/{uid}`, `users/{uid}/progress/{itemId}`, and `leaderboard/{uid}`.
- `firestore.rules`: **MANDATORY:** Delegate authoring `firestore.rules` to the `firestore-rules-author` subagent (enforcing `request.auth.uid == uid`, `0 <= stars <= 3`, `totalStars <= 51`, `completedLevels <= 17`, public read on `leaderboard` only).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/store/progressMerge.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/firebase/ src/store/ firestore.rules .env.local.example tests/store/progressMerge.test.ts
git commit -m "feat(progress): add hybrid localStorage + Firebase sync, theme store, and Firestore rules"
```

---

### Task 10: App Shell, Navigation, Home Page & 5-Chapter Maps (`/`, `/learn`, `/play`)

**Files:**
- Create: `src/app/layout.tsx`, `src/components/layout/Navbar.tsx`, `src/components/auth/AuthModal.tsx`, `src/app/page.tsx`, `src/app/learn/page.tsx`, `src/app/play/page.tsx`
- Test: `tests/app/navigationPages.test.tsx`

**Interfaces:**
- Consumes: `CHAPTERS`, `getLessonsByChapter`, `getLevelsByChapter` from `@/content`, `useProgressStore` from `@/store/useProgressStore`, `useThemeStore` from `@/store/useThemeStore`
- Produces: Top-level navigation routes `/`, `/learn`, `/play` and global `Navbar` + `AuthModal`

- [ ] **Step 1: Write failing render test for Home and Chapter Maps**

Create `tests/app/navigationPages.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage from '@/app/page';
import LearnMapPage from '@/app/learn/page';
import PlayMapPage from '@/app/play/page';

describe('Home & Chapter Map Pages', () => {
  it('renders both Module 1 (Học) and Module 2 (Thử thách) entry points on Home', () => {
    render(<HomePage />);
    expect(screen.getByRole('link', { name: /Học trực quan/i })).toHaveAttribute('href', '/learn');
    expect(screen.getByRole('link', { name: /Thử thách Game/i })).toHaveAttribute('href', '/play');
  });

  it('renders all 5 chapters on /learn and /play maps', () => {
    render(<LearnMapPage />);
    expect(screen.getAllByTestId('chapter-card')).toHaveLength(5);
    render(<PlayMapPage />);
    expect(screen.getAllByTestId('play-chapter-card')).toHaveLength(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/navigationPages.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `layout.tsx`, `Navbar.tsx`, `AuthModal.tsx`, `page.tsx`, `learn/page.tsx`, and `play/page.tsx`**

Build warm Cozy Isometric Lab UI with `Be Vietnam Pro` + `JetBrains Mono`, Light/Dark toggle, Guest/User auth button opening `AuthModal`, Home hero with mini isometric preview & "Tiếp tục bài đang học" CTA, and clean 5-chapter journey cards showing completion & earned stars.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/navigationPages.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/app/layout.tsx src/app/page.tsx src/app/learn/page.tsx src/app/play/page.tsx src/components/layout/ src/components/auth/ tests/app/navigationPages.test.tsx
git commit -m "feat(ui): build app shell, auth modal, home page, and 5-chapter learn/play maps"
```

---

### Task 11: Interactive Learning Workspace (`/learn/[chapter]/[lessonId]`) & Puzzle Game Workspace (`/play/[chapter]/[levelId]`)

**Files:**
- Create: `src/components/workspaces/LearnWorkspace.tsx`, `src/components/workspaces/PlayWorkspace.tsx`, `src/components/play/VictoryModal.tsx`, `src/components/play/HintDrawer.tsx`
- Create: `src/app/learn/[chapter]/[lessonId]/page.tsx`, `src/app/play/[chapter]/[levelId]/page.tsx`
- Test: `tests/components/workspaces/workspaces.test.tsx`

**Interfaces:**
- Consumes: `runPython` from `@/engine/python`, `evaluateLevel` from `@/engine/evaluator`, `CodeEditor`, `PlaybackBar`, `ExecutionVisualizer`, `IsoLabStage`, `IsoPuzzleStage`, `getLesson`, `getLevel`, `useProgressStore`
- Produces: Complete split-screen Learn and Play pages with auto-play timer, step scrubbing, tiered hints, VictoryModal (1–3 stars), and progress persistence.

- [ ] **Step 1: Write failing integration test for Learn & Play workspaces**

Create `tests/components/workspaces/workspaces.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LearnWorkspace } from '@/components/workspaces/LearnWorkspace';
import { PlayWorkspace } from '@/components/workspaces/PlayWorkspace';
import { LESSONS, LEVELS } from '@/content';

describe('Learn & Play Workspaces', () => {
  it('runs lesson starter code and steps forward in LearnWorkspace', () => {
    render(<LearnWorkspace lesson={LESSONS[0]} />);
    fireEvent.click(screen.getByRole('button', { name: /Chạy/i }));
    expect(screen.getByTestId('iso-lab-stage')).toBeInTheDocument();
  });

  it('reveals tiered hints in PlayWorkspace', () => {
    render(<PlayWorkspace level={LEVELS[0]} />);
    fireEvent.click(screen.getByRole('button', { name: /Gợi ý/i }));
    expect(screen.getByText(LEVELS[0].hintsVi[0])).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/workspaces/workspaces.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `LearnWorkspace.tsx`, `PlayWorkspace.tsx`, `VictoryModal.tsx`, `HintDrawer.tsx`, and the dynamic Next.js route pages**

- `LearnWorkspace.tsx`: 2-column split (`lg:grid-cols-2`, tabbed on `<1024px`). Left: lesson brief + `CodeEditor` + `ExecutionVisualizer`. Right: `IsoLabStage` + button "Chuyển sang màn thử thách" + `PlaybackBar` pinned at bottom. Marks lesson completed on full run.
- `PlayWorkspace.tsx`: 2-column split. Left: mission brief + `CodeEditor` (enforcing `fill-blank` locked lines) + `ExecutionVisualizer`. Right: `IsoPuzzleStage` + `HintDrawer` (progressive hints) + `PlaybackBar`. When execution reaches the last step and `evaluateLevel` passes, saves progress to `useProgressStore` and opens `VictoryModal` showing 1–3 animated stars and "Màn tiếp theo" button.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/workspaces/workspaces.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/workspaces/ src/components/play/ src/app/learn/ src/app/play/ tests/components/workspaces/workspaces.test.tsx
git commit -m "feat(workspaces): build interactive Learn and Play split-screen workspaces"
```

---

### Task 12: Profile, Leaderboard (`/profile`, `/leaderboard`) & Full Production Verification

**Files:**
- Create: `src/app/profile/page.tsx`, `src/app/leaderboard/page.tsx`
- Test: `tests/app/profileLeaderboard.test.tsx`

**Interfaces:**
- Consumes: `useProgressStore`, `CHAPTERS`, `fetchLeaderboard` from `@/lib/firebase/progressSync`
- Produces: `/profile` (5-chapter progress bars, total stars, chapter badges, guest local-export/import fallback) and `/leaderboard` (Top learners ranked by `totalStars`, then `completedLevels`)

- [ ] **Step 1: Write failing test for Profile & Leaderboard**

Create `tests/app/profileLeaderboard.test.tsx`:
```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProfilePage from '@/app/profile/page';
import LeaderboardPage from '@/app/leaderboard/page';

vi.mock('@/lib/firebase/progressSync', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/firebase/progressSync')>();
  return {
    ...mod,
    fetchLeaderboard: vi.fn().mockResolvedValue([
      { uid: 'u1', displayName: 'Minh Anh', totalStars: 45, completedLevels: 15, updatedAt: 1000 },
    ]),
  };
});

describe('Profile & Leaderboard Pages', () => {
  it('renders 5-chapter progress summary on Profile', () => {
    render(<ProfilePage />);
    expect(screen.getByText(/Hồ sơ học tập/i)).toBeInTheDocument();
  });

  it('renders ranked learners on Leaderboard', async () => {
    render(<LeaderboardPage />);
    expect(await screen.findByText('Minh Anh')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/profileLeaderboard.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/app/profile/page.tsx` and `src/app/leaderboard/page.tsx`**

- `profile/page.tsx`: Displays learner identity (or Guest banner with Sign-in CTA), total stars (`X / 51 ★`), per-chapter lesson & level progress bars, and chapter completion badges.
- `leaderboard/page.tsx`: Displays Top 20 learners from Firestore `leaderboard` collection (with clean empty/offline state when Firebase env is not configured).

- [ ] **Step 4: Run full test suite and Next.js production build**

Run: `npx vitest run`
Expected: All test suites PASS (including all 12 lessons and 17 levels 3-star validation).

Run: `npm run build`
Expected: Clean Next.js production build with zero TypeScript or ESLint errors.

- [ ] **Step 5: Commit**

```powershell
git add src/app/profile/ src/app/leaderboard/ tests/app/profileLeaderboard.test.tsx
git commit -m "feat(social): add learner profile, leaderboard, and verify production build"
```
