import { describe, it, expect } from 'vitest';
import { runPython, applyWorldAction, cloneWorld } from '@/engine/python';
import { createEmptyWorldState, type WorldState } from '@/types/trace';

function makePuzzleWorld(): WorldState {
  const world = createEmptyWorldState(5, 4);
  // Wall at (3, 0), void at (4, 0)
  world.tiles[0][3] = 'wall';
  world.tiles[0][4] = 'void';
  // Gate at (2, 1) linked to switch at (1, 1)
  world.tiles[1][1] = 'switch';
  world.tiles[1][2] = 'gate';
  world.switches.push({
    id: 'sw-1',
    x: 1,
    y: 1,
    active: false,
    targetGateId: 'gate-1',
  });
  world.gates.push({
    id: 'gate-1',
    x: 2,
    y: 1,
    open: false,
  });
  // Item at (1, 0)
  world.items.push({
    id: 'gem-1',
    x: 1,
    y: 0,
    value: 'ngoc',
  });
  // Terminal at (2, 2) and code-locked gate at (3, 2)
  world.tiles[2][2] = 'terminal';
  world.tiles[2][3] = 'gate';
  world.terminals.push({
    id: 'term-1',
    x: 2,
    y: 2,
    value: 42,
  });
  world.gates.push({
    id: 'gate-code',
    x: 3,
    y: 2,
    open: false,
    requiredCode: 42,
  });
  world.crates = [3, 1, 2];
  return world;
}

describe('runPython - core interpreter & trace recorder', () => {
  it('traces all 5 MVP chapter constructs with immutable snapshots and Vietnamese explanations', () => {
    const source = [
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

    const result = runPython(source);
    expect(result.error).toBeUndefined();
    expect(result.steps.length).toBeGreaterThan(0);

    const lastStep = result.steps[result.steps.length - 1];
    expect(lastStep.output).toEqual(['12']);
    expect(lastStep.variables.global.res).toBe(12);
    expect(lastStep.variables.global.nums).toEqual([2, 4, 6]);
    expect(lastStep.callStack).toEqual([]);

    // Every step must have a non-empty Vietnamese explanation and sequential stepIndex
    result.steps.forEach((step, idx) => {
      expect(step.stepIndex).toBe(idx);
      expect(step.explanationVi.trim().length).toBeGreaterThan(0);
    });

    // Immutability check: first assignment step for nums must still hold [2, 4]
    const initNumsStep = result.steps.find(
      (s) => s.line === 1 && s.event === 'assign'
    );
    expect(initNumsStep).toBeDefined();
    expect(initNumsStep!.variables.global.nums).toEqual([2, 4]);
    expect(initNumsStep!.output).toEqual([]);

    // Call frame snapshot inside total() must record callStack and local variables
    const insideCallStep = result.steps.find(
      (s) => s.event === 'return' && s.line === 7
    );
    expect(insideCallStep).toBeDefined();
    expect(insideCallStep!.callStack).toHaveLength(1);
    expect(insideCallStep!.callStack[0].functionName).toBe('total');
    expect(insideCallStep!.variables.local?.s).toBe(12);
  });

  it('evaluates if/elif/else with conditionEval, break, continue, while, range, pop, and builtins', () => {
    const source = [
      'vals = []',
      'for i in range(6):',
      '    if i == 1:',
      '        continue',
      '    elif i == 4:',
      '        break',
      '    else:',
      '        vals.append(i)',
      'last = vals.pop()',
      'count = len(vals)',
      'k = 0',
      'while k < 2:',
      '    k += 1',
      'summary = [int("7"), float("2.5"), str(9), abs(-3), min(vals), max([1, 5, 2])]',
      'print(last, count, k, summary)',
    ].join('\n');

    const result = runPython(source);
    expect(result.error).toBeUndefined();

    const lastStep = result.steps[result.steps.length - 1];
    expect(lastStep.variables.global.vals).toEqual([0, 2]);
    expect(lastStep.variables.global.last).toBe(3);
    expect(lastStep.variables.global.count).toBe(2);
    expect(lastStep.variables.global.k).toBe(2);
    expect(lastStep.variables.global.summary).toEqual([7, 2.5, '9', 3, 0, 5]);
    expect(lastStep.output).toEqual(["3 2 2 [7, 2.5, '9', 3, 0, 5]"]);

    const branchSteps = result.steps.filter(
      (s) => s.event === 'branch' && s.conditionEval !== undefined
    );
    expect(branchSteps.length).toBeGreaterThan(0);
    expect(branchSteps.some((s) => s.conditionEval!.result === true)).toBe(true);
    expect(branchSteps.some((s) => s.conditionEval!.result === false)).toBe(true);
    expect(branchSteps.some((s) => s.conditionEval!.expr.includes('i == 1'))).toBe(
      true
    );
  });

  it('supports range(start, stop, step), arithmetic ops, membership, and logical short-circuiting', () => {
    const source = [
      'evens = []',
      'for i in range(10, 2, -2):',
      '    evens.append(i)',
      'q = 7 // 2',
      'r = 7 % 3',
      'neg = evens[-1]',
      'found = 6 in evens',
      'missing = 5 not in evens',
      'logic = (not False) and (0 or 9)',
      'print(evens, q, r, neg, found, missing, logic)',
    ].join('\n');

    const result = runPython(source);
    expect(result.error).toBeUndefined();
    const lastStep = result.steps[result.steps.length - 1];
    expect(lastStep.variables.global.evens).toEqual([10, 8, 6, 4]);
    expect(lastStep.variables.global.q).toBe(3);
    expect(lastStep.variables.global.r).toBe(1);
    expect(lastStep.variables.global.neg).toBe(4);
    expect(lastStep.variables.global.found).toBe(true);
    expect(lastStep.variables.global.missing).toBe(true);
    expect(lastStep.variables.global.logic).toBe(9);
  });

  it('halts infinite while True loops cleanly at exactly 500 steps with MAX_STEPS_EXCEEDED', () => {
    const source = ['x = 0', 'while True:', '    x += 1'].join('\n');
    const result = runPython(source);

    expect(result.steps).toHaveLength(500);
    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe('MAX_STEPS_EXCEEDED');
    expect(result.error!.messageVi.length).toBeGreaterThan(0);
    expect(result.error!.hintVi).toBeTruthy();
  });

  it('halts deep recursion cleanly with MAX_CALL_DEPTH', () => {
    const source = ['def dive(n):', '    return dive(n + 1)', 'dive(0)'].join('\n');
    const result = runPython(source);

    expect(result.error).toBeDefined();
    expect(result.error!.code).toBe('MAX_CALL_DEPTH');
    expect(result.error!.messageVi.length).toBeGreaterThan(0);
    expect(result.steps.length).toBeGreaterThan(0);
    expect(result.steps.length).toBeLessThan(500);
  });

  it('returns friendly Vietnamese errors for syntax and runtime errors without throwing', () => {
    const badSyntax = runPython('if True\n    x = 1');
    expect(badSyntax.steps).toEqual([]);
    expect(badSyntax.error?.code).toBe('MISSING_COLON');

    const divZero = runPython('x = 10 // 0');
    expect(divZero.error?.code).toBe('ZERO_DIVISION');
    expect(divZero.error?.line).toBe(1);

    const undef = runPython('print(chua_khai_bao)');
    expect(undef.error?.code).toBe('NAME_ERROR');
    expect(undef.error?.messageVi).toMatch(/chua_khai_bao/);

    const oob = runPython('arr = [1, 2]\nx = arr[5]');
    expect(oob.error?.code).toBe('INDEX_ERROR');
    expect(oob.error?.line).toBe(2);
  });

  it('caps string and list repetition at 10,000 elements and supports symmetric n * list', () => {
    const bigStr = runPython("x = 'a' * 100000");
    expect(bigStr.error?.code).toBe('VALUE_ERROR');
    expect(bigStr.error?.messageVi.length).toBeGreaterThan(0);

    const bigStrSym = runPython("x = 100000 * 'a'");
    expect(bigStrSym.error?.code).toBe('VALUE_ERROR');

    const bigList = runPython('x = [0] * 100000');
    expect(bigList.error?.code).toBe('VALUE_ERROR');
    expect(bigList.error?.messageVi.length).toBeGreaterThan(0);

    const bigListSym = runPython('x = 100000 * [0]');
    expect(bigListSym.error?.code).toBe('VALUE_ERROR');

    const okSym = runPython('x = 3 * [1, 2]\ny = 2 * "ab"');
    expect(okSym.error).toBeUndefined();
    const last = okSym.steps[okSym.steps.length - 1];
    expect(last.variables.global.x).toEqual([1, 2, 1, 2, 1, 2]);
    expect(last.variables.global.y).toBe('abab');

    const exactList = runPython('x = [1] * 10000');
    expect(exactList.error).toBeUndefined();
    expect((exactList.steps[exactList.steps.length - 1].variables.global.x as number[]).length).toBe(10000);
  });

  it('caps exponential growth on binary + for strings/lists and nested list cloning', () => {
    const expStr = runPython('s = "a"\nfor i in range(20):\n    s = s + s');
    expect(expStr.error?.code).toBe('VALUE_ERROR');
    expect(expStr.error?.messageVi.length).toBeGreaterThan(0);

    const expList = runPython('a = [1]\nfor i in range(20):\n    a = a + a');
    expect(expList.error?.code).toBe('VALUE_ERROR');
    expect(expList.error?.messageVi.length).toBeGreaterThan(0);

    const expNested = runPython('a = [1]\nfor i in range(18):\n    a = [a, a]');
    expect(expNested.error?.code).toBe('VALUE_ERROR');
    expect(expNested.error?.messageVi.length).toBeGreaterThan(0);

    const deepNested = runPython('a = [1]\nfor i in range(40):\n    a = [a]');
    expect(deepNested.error?.code).toBe('VALUE_ERROR');
    expect(deepNested.error?.messageVi.length).toBeGreaterThan(0);
  });

  it('clones index assignments to prevent circular list references', () => {
    const res = runPython('a = [0]\na[0] = a\nprint(a)');
    expect(res.error).toBeUndefined();
    const last = res.steps[res.steps.length - 1];
    expect(last.variables.global.a).toEqual([[0]]);
    expect(last.output).toEqual(['[[0]]']);
  });

  it('supports slicing [a:b:c] and string methods (.strip, .upper, .lower, .replace, .split, .join)', () => {
    const code = [
      'raw = "  6202-tobOR  "',
      'clean = raw.strip()[::-1].upper()',
      'parts = clean.split("-")',
      'joined = "_".join(parts).replace("_", ":")',
      'nums = [10, 20, 30, 40][1:3]',
      'print(clean, joined, nums)',
    ].join('\n');
    const result = runPython(code);
    expect(result.error).toBeUndefined();
    const last = result.steps[result.steps.length - 1];
    expect(last.variables.global.clean).toBe('ROBOT-2026');
    expect(last.variables.global.joined).toBe('ROBOT:2026');
    expect(last.variables.global.nums).toEqual([20, 30]);

    const badStep = runPython('x = "abc"[::0]');
    expect(badStep.error?.code).toBe('VALUE_ERROR');
  });

  it('supports dict, tuple (with unpacking & immutability), set, and del', () => {
    const code = [
      'd = {"do": 10, "xanh": 20}',
      'd["vang"] = 30',
      'd["do"] += 5',
      'missing = d.get("tim", 0)',
      'del d["xanh"]',
      'pos = (3, 5)',
      'x, y = pos',
      's = set(["A", "B", "A"])',
      's.add("C")',
      'has_c = "C" in s',
      'total = len(s) + d["do"] + x + y + missing',
    ].join('\n');
    const result = runPython(code);
    expect(result.error).toBeUndefined();
    const last = result.steps[result.steps.length - 1];
    expect(last.variables.global.has_c).toBe(true);
    expect(last.variables.global.total).toBe(26);

    const keyErr = runPython('d = {"a": 1}\nx = d["b"]');
    expect(keyErr.error?.code).toBe('KEY_ERROR');

    const immutErr = runPython('t = (1, 2)\nt[0] = 9');
    expect(immutErr.error?.code).toBe('TYPE_ERROR');
  });

  it('supports default parameter values and recursive functions', () => {
    const code = [
      'def cong(a, b=5):',
      '    return a + b',
      'def fibo(n):',
      '    if n <= 1:',
      '        return n',
      '    return fibo(n - 1) + fibo(n - 2)',
      'r1 = cong(10)',
      'r2 = cong(10, 2)',
      'f6 = fibo(6)',
    ].join('\n');
    const res = runPython(code);
    expect(res.error).toBeUndefined();
    const last = res.steps[res.steps.length - 1];
    expect(last.variables.global.r1).toBe(15);
    expect(last.variables.global.r2).toBe(12);
    expect(last.variables.global.f6).toBe(8);

    const badOrder = runPython('def bad(a=1, b):\n    return a + b');
    expect(badOrder.error?.code).toBe('SYNTAX_ERROR');
  });

  it('supports OOP class, __init__, self mutations, and single inheritance', () => {
    const code = [
      'class Robot:',
      '    def __init__(self, pin):',
      '        self.pin = pin',
      '    def sac(self, them):',
      '        self.pin += them',
      '    def diem(self):',
      '        return self.pin',
      'class RobotVip(Robot):',
      '    def diem(self):',
      '        return self.pin * 2',
      'r = Robot(20)',
      'r.sac(10)',
      'v = RobotVip(15)',
      'v.sac(5)',
      'ket_qua = r.diem() + v.diem()',
    ].join('\n');
    const res = runPython(code);
    expect(res.error).toBeUndefined();
    const last = res.steps[res.steps.length - 1];
    expect(last.variables.global.ket_qua).toBe(70);
  });

  it('supports try/except for runtime errors without swallowing MAX_STEPS_EXCEEDED', () => {
    const code = [
      'vals = ["10", "bad", "20"]',
      'total = 0',
      'caught = 0',
      'for v in vals:',
      '    try:',
      '        total += int(v)',
      '    except ValueError:',
      '        caught += 1',
      'try:',
      '    x = 1 / 0',
      'except ZeroDivisionError:',
      '    caught += 10',
    ].join('\n');
    const res = runPython(code);
    expect(res.error).toBeUndefined();
    const last = res.steps[res.steps.length - 1];
    expect(last.variables.global.total).toBe(30);
    expect(last.variables.global.caught).toBe(11);

    const infiniteLoop = runPython('try:\n    while True:\n        x = 1\nexcept:\n    x = 2', undefined, { maxSteps: 20 });
    expect(infiniteLoop.error?.code).toBe('MAX_STEPS_EXCEEDED');
  });
});

describe('Robot World API & world helpers', () => {
  it('executes move, turn_left, turn_right, pick, drop, use_switch, is_blocked, has_item, scan_tile, send_code, and get_crates', () => {
    const initial = makePuzzleWorld();
    const initialCopy = cloneWorld(initial);

    const source = [
      'crates = get_crates()',
      'crates.append(99)',
      'move(1)',
      'item_val = scan_tile()',
      'pick()',
      'carried = has_item()',
      'turn_right()',
      'move(1)',
      'sw_state = use_switch()',
      'blocked_before_code = is_blocked()',
      'move(1)',
      'turn_left()',
      'move(1)',
      'code = scan_tile()',
      'send_code(code)',
      'drop()',
      'turn_left()',
      'turn_left()',
      'turn_left()',
      'print(item_val, carried, sw_state, blocked_before_code, code)',
    ].join('\n');

    const result = runPython(source, initial);
    expect(result.error).toBeUndefined();

    // Original initialWorld passed by caller must never be mutated
    expect(initial).toEqual(initialCopy);

    const lastStep = result.steps[result.steps.length - 1];
    const finalWorld = lastStep.worldState;
    expect(finalWorld.crates).toEqual([3, 1, 2]);
    expect(lastStep.variables.global.crates).toEqual([3, 1, 2, 99]);
    expect(lastStep.variables.global.item_val).toBe('ngoc');
    expect(lastStep.variables.global.carried).toBe(true);
    expect(lastStep.variables.global.sw_state).toBe(true);
    expect(lastStep.variables.global.blocked_before_code).toBe(false);
    expect(lastStep.variables.global.code).toBe(42);
    expect(finalWorld.gates.find((g) => g.id === 'gate-1')?.open).toBe(true);
    expect(finalWorld.gates.find((g) => g.id === 'gate-code')?.open).toBe(true);
    expect(finalWorld.terminals.find((t) => t.id === 'term-1')?.receivedCode).toBe(
      42
    );
    expect(finalWorld.robot.inventory).toEqual([]);
    expect(finalWorld.items.some((i) => !i.picked && i.value === 'ngoc')).toBe(
      true
    );

    // Structural sharing: non-world steps reuse identical worldState ref; move() allocates a new one
    expect(result.steps[0].worldState).toBe(result.steps[1].worldState);
    expect(result.steps[1].worldState).toBe(result.steps[2].worldState);
    expect(result.steps[3].worldState).not.toBe(result.steps[2].worldState);
    expect(result.steps[2].worldState.robot.x).toBe(0);
    expect(result.steps[3].worldState.robot.x).toBe(1);

    // Earlier step snapshot must still show robot at (0, 0) with closed gates
    const firstWorldStep = result.steps.find((s) => s.event === 'world_action');
    expect(firstWorldStep?.worldState.robot.x).toBe(0);
    expect(firstWorldStep?.worldState.robot.y).toBe(0);
    expect(firstWorldStep?.worldState.gates[0].open).toBe(false);
  });

  it('rejects move(2) into wall with WORLD_BLOCKED while keeping robot at valid tile', () => {
    const world = createEmptyWorldState(4, 2);
    world.tiles[0][2] = 'wall';
    world.robot = { x: 0, y: 0, facing: 'E', inventory: [] };

    const result = runPython('move(1)\nmove(2)', world);
    expect(result.error?.code).toBe('WORLD_BLOCKED');
    expect(result.error?.line).toBe(2);
    const lastStep = result.steps[result.steps.length - 1];
    expect(lastStep.worldState.robot.x).toBe(1);
    expect(lastStep.worldState.robot.y).toBe(0);
  });

  it('rejects multi-step move(3) hitting a wall mid-way with retained position (0, 0) in error and state', () => {
    const world = createEmptyWorldState(5, 2);
    world.tiles[0][2] = 'wall';
    world.robot = { x: 0, y: 0, facing: 'E', inventory: [] };

    const result = runPython('x = 1\nmove(3)', world);
    expect(result.error?.code).toBe('WORLD_BLOCKED');
    expect(result.error?.line).toBe(2);
    expect(result.error?.messageVi).toContain('(0, 0)');
    expect(result.error?.messageVi).not.toContain('(1, 0)');
    const lastStep = result.steps[result.steps.length - 1];
    expect(lastStep.worldState.robot.x).toBe(0);
    expect(lastStep.worldState.robot.y).toBe(0);
    expect(world.robot.x).toBe(0);
    expect(world.robot.y).toBe(0);
  });

  it('rejects invalid world actions with exact error codes and Vietnamese messages', () => {
    const world = createEmptyWorldState(3, 3);

    expect(runPython('move(-1)', world).error?.code).toBe('WORLD_INVALID_ARG');
    expect(runPython('move(0)', world).error?.code).toBe('WORLD_INVALID_ARG');
    expect(runPython('move(1.5)', world).error?.code).toBe('WORLD_INVALID_ARG');
    expect(runPython('pick()', world).error?.code).toBe('WORLD_NO_ITEM');
    expect(runPython('drop()', world).error?.code).toBe('WORLD_EMPTY_INVENTORY');
    expect(runPython('use_switch()', world).error?.code).toBe('WORLD_NO_SWITCH');
    expect(runPython('send_code(1)', world).error?.code).toBe('WORLD_NO_TERMINAL');
  });

  it('scan_tile checks terminal directly ahead when robot stands next to it', () => {
    const world = createEmptyWorldState(3, 1);
    world.tiles[0][1] = 'terminal';
    world.terminals.push({ id: 't1', x: 1, y: 0, value: 'MA-01' });

    const res = runPython('code = scan_tile()\nsend_code(code)', world);
    expect(res.error).toBeUndefined();
    const last = res.steps[res.steps.length - 1];
    expect(last.variables.global.code).toBe('MA-01');
    expect(last.worldState.terminals[0].receivedCode).toBe('MA-01');
  });

  it('applyWorldAction does not mutate the input world state', () => {
    const world = createEmptyWorldState(3, 3);
    const res = applyWorldAction(world, 'move', [1], 1);
    expect(res.mutated).toBe(true);
    expect(res.world.robot.x).toBe(1);
    expect(world.robot.x).toBe(0);
  });

  it('supports sum() on lists, tuples, custom start values, and rejects non-numbers', () => {
    const ok = runPython([
      'a = sum([10, 20, 30])',
      'b = sum([], 5)',
      'c = sum((1, 2, 3))',
    ].join('\n'));
    expect(ok.error).toBeUndefined();
    const last = ok.steps[ok.steps.length - 1];
    expect(last.variables.global.a).toBe(60);
    expect(last.variables.global.b).toBe(5);
    expect(last.variables.global.c).toBe(6);

    const bad = runPython('x = sum(["a"])');
    expect(bad.error).toBeDefined();
    expect(bad.error?.messageVi).toMatch(/sum\(\)/i);
  });
});
