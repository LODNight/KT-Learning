import { describe, it, expect } from 'vitest';
import { evaluateLevel } from '@/engine/evaluator';
import { runPython } from '@/engine/python';
import type { LevelSpec } from '@/types/content';
import { createEmptyWorldState, type ExecutionResult } from '@/types/trace';

function makeBaseLevel(overrides: Partial<LevelSpec> = {}): LevelSpec {
  const world = createEmptyWorldState(4, 3);
  world.tiles[0][2] = 'goal';

  return {
    id: 'test-level-1',
    chapterId: 'ch-1',
    order: 1,
    title: 'Test Level',
    descriptionVi: 'Đưa robot đến ô đích.',
    editorMode: 'free',
    starterCode: '',
    referenceSolution: 'move(2)',
    initialWorld: world,
    winCondition: { reachGoal: true },
    starThresholds: {
      parLines: 2,
      maxSteps: 4,
    },
    hintsVi: ['Dùng move() để tiến tới.'],
    ...overrides,
  };
}

describe('evaluateLevel', () => {
  it('fails with 0 stars and helpful Vietnamese prompt on empty or comment-only submission', () => {
    const level = makeBaseLevel();

    const emptyExec = runPython('', level.initialWorld);
    const emptyResult = evaluateLevel(level, '', emptyExec, false);
    expect(emptyResult.passed).toBe(false);
    expect(emptyResult.stars).toBe(0);
    expect(emptyResult.effectiveLines).toBe(0);
    expect(emptyResult.reasonsVi.some((r) => r.includes('chưa viết lệnh'))).toBe(true);

    const commentSource = '   \n# Đây là ghi chú\n   # Thêm một ghi chú nữa\n';
    const commentExec = runPython(commentSource, level.initialWorld);
    const commentResult = evaluateLevel(level, commentSource, commentExec, false);
    expect(commentResult.passed).toBe(false);
    expect(commentResult.stars).toBe(0);
    expect(commentResult.effectiveLines).toBe(0);
    expect(commentResult.reasonsVi.some((r) => r.includes('chưa viết lệnh'))).toBe(true);
  });

  it('fails with 0 stars and includes execution.error.messageVi on runtime or syntax error', () => {
    const level = makeBaseLevel();
    const source = 'move(10)';
    const execution = runPython(source, level.initialWorld);

    expect(execution.error).toBeDefined();
    const result = evaluateLevel(level, source, execution, false);

    expect(result.passed).toBe(false);
    expect(result.stars).toBe(0);
    expect(result.effectiveLines).toBe(1);
    expect(result.reasonsVi).toContain(execution.error?.messageVi);
  });

  it('computes 3, 2, and 1 stars based on hints, parLines, and maxSteps', () => {
    const level = makeBaseLevel({
      starThresholds: { parLines: 2, maxSteps: 2 },
    });

    // Optimal: 1 effective line (comments ignored), 1 step <= parLines & maxSteps
    const optimalSource = '# Đi tới đích\nmove(2) # tiến 2 bước';
    const optimalExec = runPython(optimalSource, level.initialWorld);
    const threeStars = evaluateLevel(level, optimalSource, optimalExec, false);
    expect(threeStars.passed).toBe(true);
    expect(threeStars.stars).toBe(3);
    expect(threeStars.effectiveLines).toBe(1);
    expect(threeStars.stepCount).toBe(1);

    // Optimal with hints -> 2 stars
    const twoStarsHints = evaluateLevel(level, optimalSource, optimalExec, true);
    expect(twoStarsHints.passed).toBe(true);
    expect(twoStarsHints.stars).toBe(2);

    // Verbose (> parLines and > maxSteps) without hints -> 2 stars
    const verboseSource = 'move()\nturn_left()\nturn_right()\nmove()';
    const verboseExec = runPython(verboseSource, level.initialWorld);
    const twoStarsVerbose = evaluateLevel(level, verboseSource, verboseExec, false);
    expect(twoStarsVerbose.passed).toBe(true);
    expect(twoStarsVerbose.stars).toBe(2);
    expect(twoStarsVerbose.effectiveLines).toBe(4);

    // Verbose + hints -> 1 star (floored at 1)
    const oneStar = evaluateLevel(level, verboseSource, verboseExec, true);
    expect(oneStar.passed).toBe(true);
    expect(oneStar.stars).toBe(1);
  });

  it('evaluates reachGoal win condition', () => {
    const level = makeBaseLevel({ winCondition: { reachGoal: true } });

    const shortSource = 'move()';
    const shortExec = runPython(shortSource, level.initialWorld);
    const failed = evaluateLevel(level, shortSource, shortExec, false);
    expect(failed.passed).toBe(false);
    expect(failed.stars).toBe(0);
    expect(failed.reasonsVi.length).toBeGreaterThan(0);

    const winSource = 'move(2)';
    const winExec = runPython(winSource, level.initialWorld);
    const passed = evaluateLevel(level, winSource, winExec, false);
    expect(passed.passed).toBe(true);
    expect(passed.stars).toBe(3);
  });

  it('evaluates expectedOutput win condition', () => {
    const level = makeBaseLevel({
      winCondition: { expectedOutput: ['Xin chao', '42'] },
      starThresholds: { parLines: 3, maxSteps: 5 },
    });

    const wrongSource = 'print("Xin chao")\nprint(41)';
    const wrongResult = evaluateLevel(
      level,
      wrongSource,
      runPython(wrongSource, level.initialWorld),
      false
    );
    expect(wrongResult.passed).toBe(false);
    expect(wrongResult.stars).toBe(0);

    const rightSource = 'print("Xin chao")\nprint(42)';
    const rightResult = evaluateLevel(
      level,
      rightSource,
      runPython(rightSource, level.initialWorld),
      false
    );
    expect(rightResult.passed).toBe(true);
    expect(rightResult.stars).toBe(3);
  });

  it('evaluates expectedVariables with deep equality and bool-vs-number distinction', () => {
    const level = makeBaseLevel({
      winCondition: {
        expectedVariables: {
          tong: 6,
          danh_sach: [1, 2, 3],
          hoan_thanh: true,
        },
      },
      starThresholds: { parLines: 4, maxSteps: 6 },
    });

    // hoan_thanh is 1 (number), not True (boolean)
    const wrongTypeSource = 'tong = 6\ndanh_sach = [1, 2, 3]\nhoan_thanh = 1';
    const wrongTypeResult = evaluateLevel(
      level,
      wrongTypeSource,
      runPython(wrongTypeSource, level.initialWorld),
      false
    );
    expect(wrongTypeResult.passed).toBe(false);
    expect(wrongTypeResult.stars).toBe(0);

    const rightSource = 'tong = 6\ndanh_sach = [1, 2, 3]\nhoan_thanh = True\nbien_phu = 99';
    const rightResult = evaluateLevel(
      level,
      rightSource,
      runPython(rightSource, level.initialWorld),
      false
    );
    expect(rightResult.passed).toBe(true);
    expect(rightResult.stars).toBe(3);
  });

  it('evaluates unlockedGates for both boolean and string[] modes', () => {
    const world = createEmptyWorldState(5, 3);
    world.switches = [
      { id: 'sw-1', x: 1, y: 0, active: false, targetGateId: 'gate-1' },
    ];
    world.gates = [
      { id: 'gate-1', x: 2, y: 0, open: false },
      { id: 'gate-2', x: 3, y: 0, open: false },
    ];

    const specificGateLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { unlockedGates: ['gate-1'] },
      starThresholds: { parLines: 3, maxSteps: 5 },
    });

    const noSwitchSource = 'move()';
    expect(
      evaluateLevel(
        specificGateLevel,
        noSwitchSource,
        runPython(noSwitchSource, world),
        false
      ).passed
    ).toBe(false);

    const openGate1Source = 'move()\nuse_switch()';
    const execOpen1 = runPython(openGate1Source, world);
    expect(evaluateLevel(specificGateLevel, openGate1Source, execOpen1, false).passed).toBe(true);

    // Boolean true requires ALL gates open -> gate-2 is still closed
    const allGatesLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { unlockedGates: true },
      starThresholds: { parLines: 3, maxSteps: 5 },
    });
    expect(evaluateLevel(allGatesLevel, openGate1Source, execOpen1, false).passed).toBe(false);
  });

  it('evaluates collectedItems for boolean, number, and string[] modes', () => {
    const world = createEmptyWorldState(5, 3);
    world.items = [
      { id: 'gem-1', x: 1, y: 0, value: 10 },
      { id: 'gem-2', x: 2, y: 0, value: 20 },
    ];

    const byIdsLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { collectedItems: ['gem-1', 'gem-2'] },
      starThresholds: { parLines: 5, maxSteps: 10 },
    });

    const pickOneSource = 'move()\npick()';
    const pickOneExec = runPython(pickOneSource, world);
    expect(evaluateLevel(byIdsLevel, pickOneSource, pickOneExec, false).passed).toBe(false);

    const pickBothSource = 'move()\npick()\nmove()\npick()';
    const pickBothExec = runPython(pickBothSource, world);
    expect(evaluateLevel(byIdsLevel, pickBothSource, pickBothExec, false).passed).toBe(true);

    const minCountLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { collectedItems: 1 },
      starThresholds: { parLines: 5, maxSteps: 10 },
    });
    expect(evaluateLevel(minCountLevel, pickOneSource, pickOneExec, false).passed).toBe(true);

    const allItemsLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { collectedItems: true },
      starThresholds: { parLines: 5, maxSteps: 10 },
    });
    expect(evaluateLevel(allItemsLevel, pickOneSource, pickOneExec, false).passed).toBe(false);
    expect(evaluateLevel(allItemsLevel, pickBothSource, pickBothExec, false).passed).toBe(true);
  });

  it('evaluates terminalCodes and expectedCrates win conditions', () => {
    const world = createEmptyWorldState(4, 3);
    world.terminals = [{ id: 'term-1', x: 1, y: 0, value: 7 }];
    world.gates = [{ id: 'gate-code', x: 2, y: 0, open: false, requiredCode: 14 }];
    world.crates = [3, 1, 2];

    const level = makeBaseLevel({
      initialWorld: world,
      winCondition: {
        terminalCodes: { 'term-1': 14 },
        unlockedGates: ['gate-code'],
        expectedCrates: [3, 1, 2],
      },
      starThresholds: { parLines: 3, maxSteps: 6 },
    });

    const wrongCodeSource = 'code = scan_tile()\nsend_code(code)';
    expect(
      evaluateLevel(level, wrongCodeSource, runPython(wrongCodeSource, world), false).passed
    ).toBe(false);

    const rightCodeSource = 'code = scan_tile()\nsend_code(code * 2)';
    const rightResult = evaluateLevel(
      level,
      rightCodeSource,
      runPython(rightCodeSource, world),
      false
    );
    expect(rightResult.passed).toBe(true);
    expect(rightResult.stars).toBe(3);

    // Also test expectedCrates mismatch using a synthetic execution snapshot
    const mismatchedCratesLevel = makeBaseLevel({
      initialWorld: world,
      winCondition: { expectedCrates: [1, 2, 3] },
    });
    const fakeExec: ExecutionResult = {
      steps: [
        {
          stepIndex: 0,
          line: 1,
          event: 'assign',
          explanationVi: 'x = 1',
          variables: { global: { x: 1 } },
          changedVars: ['x'],
          callStack: [],
          output: [],
          worldState: world,
        },
      ],
    };
    expect(evaluateLevel(mismatchedCratesLevel, 'x = 1', fakeExec, false).passed).toBe(false);
  });
});
