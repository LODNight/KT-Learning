import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  ISO_TILE_HEIGHT,
  ISO_TILE_WIDTH,
  ISO_Z_HEIGHT,
  isoCubeFaces,
  isoDiamondPoints,
  projectIso,
  sortPainterOrder,
} from '@/components/iso-stage/isoMath';
import { IsoLabStage } from '@/components/iso-stage/IsoLabStage';
import { IsoPuzzleStage } from '@/components/iso-stage/IsoPuzzleStage';
import {
  IsoCallout,
  IsoMotionSlab,
  IsoPacket,
} from '@/components/iso-stage/scenes/labShared';
import { runPython } from '@/engine/python';
import { createEmptyWorldState, type TraceStep, type WorldState } from '@/types/trace';
import type { LabSceneType } from '@/types/content';

afterEach(() => {
  cleanup();
});

function makeStep(overrides: Partial<TraceStep> = {}): TraceStep {
  return {
    stepIndex: 0,
    line: 1,
    event: 'assign',
    explanationVi: 'Bước mô phỏng mẫu.',
    variables: { global: {} },
    changedVars: [],
    callStack: [],
    output: [],
    worldState: createEmptyWorldState(3, 3),
    ...overrides,
  };
}

function makeRichWorld(): WorldState {
  const world = createEmptyWorldState(4, 3);
  world.tiles = [
    ['floor', 'conveyor', 'goal', 'wall'],
    ['switch', 'gate', 'terminal', 'void'],
    ['floor', 'floor', 'floor', 'floor'],
  ];
  world.robot = {
    x: 0,
    y: 0,
    facing: 'E',
    inventory: [7],
  };
  world.items = [
    { id: 'gem-1', x: 0, y: 2, value: 42, picked: false },
    { id: 'gem-2', x: 1, y: 2, value: 99, picked: true },
  ];
  world.switches = [{ id: 'sw-1', x: 0, y: 1, active: false, targetGateId: 'gate-1' }];
  world.gates = [{ id: 'gate-1', x: 1, y: 1, open: false, requiredCode: 123 }];
  world.terminals = [{ id: 'term-1', x: 2, y: 1, value: 123 }];
  world.crates = [10, 'pin', true];
  return world;
}

describe('isoMath', () => {
  it('exposes canonical isometric tile dimensions', () => {
    expect(ISO_TILE_WIDTH).toBe(72);
    expect(ISO_TILE_HEIGHT).toBe(36);
    expect(ISO_Z_HEIGHT).toBe(24);
  });

  it('projects coordinates with 2:1 isometric symmetry and upward z-axis', () => {
    const east = projectIso(1, 0);
    const south = projectIso(0, 1);
    const lifted = projectIso(0, 0, 1);
    const ground = projectIso(0, 0, 0);

    expect(east.sx).toBeGreaterThan(0);
    expect(south.sx).toBeLessThan(0);
    expect(east.sx).toBe(-south.sx);
    expect(east.sy).toBe(south.sy);
    expect(lifted.sy).toBeLessThan(ground.sy);
    expect(ground.sy - lifted.sy).toBe(ISO_Z_HEIGHT);
  });

  it('sorts items in back-to-front painter order without mutating input', () => {
    const items = [
      { id: 'front', x: 2, y: 2, z: 0 },
      { id: 'back', x: 0, y: 0, z: 0 },
      { id: 'mid-top', x: 1, y: 1, z: 2 },
      { id: 'mid-low', x: 1, y: 1, z: 0 },
    ];
    const snapshot = [...items];

    const sorted = sortPainterOrder(items);

    expect(items).toEqual(snapshot);
    expect(sorted.map((item) => item.id)).toEqual([
      'back',
      'mid-low',
      'mid-top',
      'front',
    ]);
  });

  it('builds diamond and cube face SVG point strings centered on top face', () => {
    const diamond = isoDiamondPoints(100, 50, 72, 36);
    expect(diamond).toBe('100,32 136,50 100,68 64,50');

    const cube = isoCubeFaces(100, 50, 72, 36, 20);
    expect(cube.top).toBe(diamond);
    expect(cube.left).toBe('64,50 100,68 100,88 64,70');
    expect(cube.right).toBe('100,68 136,50 136,70 100,88');
  });
});

describe('IsoLabStage', () => {
  const allScenes: LabSceneType[] = [
    'variables',
    'branching',
    'loop',
    'list',
    'function',
    'string',
  ];

  it.each(allScenes)('renders empty state gracefully for %s when step is null', (scene) => {
    render(<IsoLabStage sceneType={scene} step={null} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toBeInTheDocument();
    expect(stage).toHaveAttribute('data-scene-type', scene);
  });

  it('renders variable energy cubes with name, value, changed highlight, and tooltip', () => {
    const step = makeStep({
      event: 'assign',
      explanationVi: 'Gán energy bằng 5.',
      variables: { global: { energy: 5, label: 'Lõi' } },
      changedVars: ['energy'],
    });

    render(<IsoLabStage sceneType="variables" step={step} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toHaveTextContent('energy');
    expect(stage).toHaveTextContent('5');
    expect(stage).toHaveTextContent('label');
    expect(stage).toHaveTextContent('Lõi');

    const energyCube = screen.getByTestId('lab-var-energy');
    expect(energyCube).toHaveAttribute('data-changed', 'true');

    fireEvent.click(energyCube);
    expect(screen.getByTestId('iso-tooltip')).toHaveTextContent('energy');
    expect(screen.getByTestId('iso-tooltip')).toHaveTextContent('int');
  });

  it('updates pinned variable tooltip live across steps and clears it when sceneType changes', () => {
    const step1 = makeStep({
      stepIndex: 0,
      variables: { global: { energy: 5 } },
      changedVars: ['energy'],
    });
    const step2 = makeStep({
      stepIndex: 1,
      variables: { global: { energy: 12 } },
      changedVars: ['energy'],
    });

    const { rerender, container } = render(
      <IsoLabStage sceneType="variables" step={step1} />
    );

    const styleEl = container.querySelector('svg style');
    expect(styleEl?.textContent).toContain('[data-testid="iso-lab-stage"] *');
    expect(styleEl?.textContent).not.toMatch(/^\s*\*\s*\{/m);

    fireEvent.click(screen.getByTestId('lab-var-energy'));
    expect(screen.getByTestId('iso-tooltip')).toHaveTextContent('5');

    rerender(<IsoLabStage sceneType="variables" step={step2} />);
    expect(screen.getByTestId('iso-tooltip')).toHaveTextContent('12');

    rerender(<IsoLabStage sceneType="branching" step={step2} />);
    expect(screen.queryByTestId('iso-tooltip')).not.toBeInTheDocument();
  });

  it('renders branching logic gate signal for True and False evaluations', () => {
    const trueStep = makeStep({
      event: 'branch',
      conditionEval: { expr: 'energy > 3', result: true },
      variables: { global: { energy: 5 } },
    });
    const { rerender } = render(<IsoLabStage sceneType="branching" step={trueStep} />);
    const gate = screen.getByTestId('lab-logic-gate');
    expect(gate).toHaveAttribute('data-result', 'true');
    expect(screen.getByTestId('iso-lab-stage')).toHaveTextContent('energy > 3');
    expect(screen.getByTestId('iso-lab-stage')).toHaveTextContent('True');

    const falseStep = makeStep({
      event: 'branch',
      conditionEval: { expr: 'energy > 10', result: false },
      variables: { global: { energy: 5 } },
    });
    rerender(<IsoLabStage sceneType="branching" step={falseStep} />);
    expect(screen.getByTestId('lab-logic-gate')).toHaveAttribute('data-result', 'false');
    expect(screen.getByTestId('iso-lab-stage')).toHaveTextContent('energy > 10');
    expect(screen.getByTestId('iso-lab-stage')).toHaveTextContent('False');
  });

  it('renders loop conveyor track with iteration counter badge', () => {
    const step = makeStep({
      event: 'loop',
      loopInfo: { label: 'for i in range(4)', iteration: 2, total: 4 },
      variables: { global: { i: 1 } },
      changedVars: ['i'],
    });
    render(<IsoLabStage sceneType="loop" step={step} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toHaveTextContent('2/4');
    expect(stage).toHaveTextContent('for i in range(4)');
  });

  it('renders indexed list trays for primary list variable', () => {
    const step = makeStep({
      event: 'assign',
      variables: { global: { scores: [10, 25, 40] } },
      changedVars: ['scores'],
    });
    render(<IsoLabStage sceneType="list" step={step} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toHaveTextContent('scores');
    expect(stage).toHaveTextContent('10');
    expect(stage).toHaveTextContent('25');
    expect(stage).toHaveTextContent('40');
    expect(screen.getByTestId('lab-list-tray-0')).toBeInTheDocument();
    expect(screen.getByTestId('lab-list-tray-1')).toBeInTheDocument();
    expect(screen.getByTestId('lab-list-tray-2')).toBeInTheDocument();
  });

  it('renders function station with call stack name, args, and return pad', () => {
    const step = makeStep({
      event: 'return',
      explanationVi: 'Hàm double trả về 12.',
      variables: { global: {}, local: { x: 6 } },
      callStack: [
        {
          functionName: 'double',
          args: { x: 6 },
          locals: { x: 6 },
          callLine: 5,
        },
      ],
    });
    render(<IsoLabStage sceneType="function" step={step} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toHaveTextContent('double');
    expect(stage).toHaveTextContent('x');
    expect(stage).toHaveTextContent('6');
    expect(screen.getByTestId('lab-return-pad')).toHaveAttribute('data-active', 'true');
  });

  it('defaults variables scene to spacious 2.5D grid and toggles cleanly to single-row layout without duplicate bottom caption', () => {
    const step = makeStep({
      line: 5,
      explanationVi: 'Gán thong_bao = "Điểm: 4.5".',
      variables: {
        global: {
          so_pha_le: 3,
          diem_moi_vien: 1.5,
          tong_diem: 4.5,
          da_san_sang: true,
          thong_bao: 'Điểm: 4.5',
        },
      },
      changedVars: ['thong_bao'],
    });

    const { container } = render(<IsoLabStage sceneType="variables" step={step} />);
    const stage = screen.getByTestId('iso-lab-stage');
    expect(stage).toHaveAttribute('data-layout-mode', 'grid');
    expect(screen.getByTestId('layout-mode-grid')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('layout-mode-row')).toHaveAttribute('aria-pressed', 'false');
    // Duplicate bottom caption removed from stage
    expect(stage).not.toHaveTextContent('Gán thong_bao = "Điểm: 4.5".');

    const gridViewBox = container.querySelector('svg')?.getAttribute('viewBox');
    expect(gridViewBox).toBeTruthy();

    fireEvent.click(screen.getByTestId('layout-mode-row'));
    expect(stage).toHaveAttribute('data-layout-mode', 'row');
    expect(screen.getByTestId('layout-mode-row')).toHaveAttribute('aria-pressed', 'true');

    const rowViewBox = container.querySelector('svg')?.getAttribute('viewBox');
    expect(rowViewBox).toBeTruthy();
    expect(rowViewBox).not.toBe(gridViewBox);
  });

  it('renders 2.5D Console Monitor Station and energy beam when a print() step runs', () => {
    const printStep = makeStep({
      line: 5,
      event: 'print',
      explanationVi: 'In ra màn hình: 80',
      variables: { global: { ten_robot: 'Tí Hon', nang_luong: 80 } },
      changedVars: [],
      output: ['Tí Hon', '80'],
    });

    render(<IsoLabStage sceneType="variables" step={printStep} />);
    const consoleStation = screen.getByTestId('lab-console-station');
    expect(consoleStation).toBeInTheDocument();
    expect(consoleStation).toHaveAttribute('data-active', 'true');
    expect(consoleStation).toHaveTextContent('80');
    expect(screen.getByTestId('lab-print-beam')).toBeInTheDocument();
    expect(screen.getByTestId('lab-print-orb')).toBeInTheDocument();
  });

  it('keeps viewBox rock-steady across steps when allSteps is provided (Pre-allocated Stable Camera)', () => {
    const step1 = makeStep({
      stepIndex: 0,
      line: 1,
      variables: { global: { ten_robot: 'Tí Hon' } },
      changedVars: ['ten_robot'],
      output: [],
    });
    const step5 = makeStep({
      stepIndex: 4,
      line: 5,
      event: 'print',
      variables: { global: { ten_robot: 'Tí Hon', nang_luong: 80 } },
      changedVars: [],
      output: ['Tí Hon', '80'],
    });
    const allSteps = [step1, step5];

    const { container, rerender } = render(
      <IsoLabStage sceneType="variables" step={step1} allSteps={allSteps} />
    );
    const vb1 = container.querySelector('svg')?.getAttribute('viewBox');

    rerender(<IsoLabStage sceneType="variables" step={step5} allSteps={allSteps} />);
    const vb5 = container.querySelector('svg')?.getAttribute('viewBox');

    expect(vb1).toBeTruthy();
    expect(vb5).toBe(vb1);
  });

  it('renders indexed 2.5D character tiles in string scene', () => {
    const step = makeStep({
      variables: { global: { ma: 'KT-6' } },
      changedVars: ['ma'],
    });
    render(<IsoLabStage sceneType="string" step={step} />);
    expect(screen.getByTestId('lab-string-ma')).toBeInTheDocument();
    expect(screen.getByTestId('lab-str-char-0')).toHaveTextContent('K');
    expect(screen.getByTestId('lab-str-char-3')).toHaveTextContent('6');
  });

  it('renders 2.5D key-value lockers in dict scene', () => {
    const step = makeStep({
      variables: {
        global: {
          kho: { __pyType: 'dict', entries: [['do', 10], ['xanh', 25]] },
          vi_tri: { __pyType: 'tuple', items: [3, 5] },
        },
      },
      changedVars: ['kho'],
    });
    render(<IsoLabStage sceneType="dict" step={step} />);
    expect(screen.getByTestId('scene-dict')).toBeInTheDocument();
    expect(screen.getByTestId('dict-entry-0')).toBeInTheDocument();
    expect(screen.getByTestId('scene-tuple-shelf')).toBeInTheDocument();
  });

  it('renders 2.5D object platforms in oop scene', () => {
    const step = makeStep({
      variables: {
        global: {
          r1: { __pyType: 'instance', className: 'Robot', fields: { ten: 'Tí Hon', pin: 80 } },
        },
      },
      changedVars: ['r1'],
    });
    render(<IsoLabStage sceneType="oop" step={step} />);
    expect(screen.getByTestId('scene-oop')).toBeInTheDocument();
    expect(screen.getByTestId('oop-instance-0')).toBeInTheDocument();
  });

  it('renders 2.5D algorithm bars and safety fuse in algo scene', () => {
    const step = makeStep({
      variables: { global: { mang: [40, 10, 30], giua: 1 } },
      changedVars: ['giua'],
    });
    render(<IsoLabStage sceneType="algo" step={step} />);
    expect(screen.getByTestId('scene-algo')).toBeInTheDocument();
    expect(screen.getByTestId('algo-bars')).toBeInTheDocument();
    expect(screen.getByTestId('algo-bar-1')).toBeInTheDocument();
  });

  it('routes travelling 2.5D variable cube through logic gate and retains branch inside body', () => {
    const evalStep = makeStep({
      stepIndex: 1,
      line: 2,
      event: 'branch',
      conditionEval: { expr: 'pin >= 50', result: true },
      variables: { global: { pin: 80 } },
    });
    const bodyStep = makeStep({
      stepIndex: 2,
      line: 3,
      event: 'assign',
      variables: { global: { pin: 80, trang_thai: 'OK' } },
      changedVars: ['trang_thai'],
    });
    render(
      <IsoLabStage
        sceneType="branching"
        step={bodyStep}
        allSteps={[makeStep({ stepIndex: 0 }), evalStep, bodyStep]}
      />
    );
    expect(screen.getByTestId('lab-logic-gate')).toHaveAttribute('data-result', 'true');
    expect(screen.getByTestId('branch-travelling-var')).toHaveAttribute('data-phase', 'routed');
    expect(screen.getByTestId('branch-var-cube-trang_thai')).toBeInTheDocument();
  });

  it('renders full if / elif / else waterfall chain showing failed, matched, and skipped gates', () => {
    const sourceCode = [
      'pin = 10',
      'if pin >= 50:',
      '    print("Đủ pin")',
      'elif pin < 20:',
      '    print("Pin yếu")',
      'else:',
      '    print("Sạc pin")',
    ].join('\n');
    const step0 = makeStep({ stepIndex: 0, line: 1, variables: { global: { pin: 10 } } });
    const stepIf = makeStep({
      stepIndex: 1,
      line: 2,
      event: 'branch',
      explanationVi: 'Kiểm tra điều kiện if (pin >= 50) → Sai.',
      conditionEval: { expr: 'pin >= 50', result: false },
      variables: { global: { pin: 10 } },
    });
    const stepElif = makeStep({
      stepIndex: 2,
      line: 4,
      event: 'branch',
      explanationVi: 'Kiểm tra điều kiện elif (pin < 20) → Đúng.',
      conditionEval: { expr: 'pin < 20', result: true },
      variables: { global: { pin: 10 } },
    });
    const stepBody = makeStep({
      stepIndex: 3,
      line: 5,
      event: 'print',
      explanationVi: 'In ra màn hình: Pin yếu',
      variables: { global: { pin: 10 } },
    });

    render(
      <IsoLabStage
        sceneType="branching"
        step={stepBody}
        allSteps={[step0, stepIf, stepElif, stepBody]}
        sourceCode={sourceCode}
      />
    );

    expect(screen.getByTestId('branch-waterfall-chain')).toBeInTheDocument();
    expect(screen.getByTestId('branch-gate-0')).toHaveAttribute('data-status', 'false');
    expect(screen.getByTestId('branch-gate-1')).toHaveAttribute('data-status', 'true');
    expect(screen.getByTestId('branch-gate-2')).toHaveAttribute('data-status', 'skipped');
    expect(screen.getByTestId('branch-travelling-var')).toHaveAttribute('data-phase', 'routed');
  });

  it('renders garden-for loop model with range stop strip, runner var, and accumulator shelf', () => {
    const loopStep = makeStep({
      stepIndex: 1,
      line: 2,
      event: 'loop',
      loopInfo: {
        label: 'for luong in range(1, 6)',
        iteration: 2,
        total: 5,
        action: 'iter',
        depth: 1,
        kind: 'for',
        varName: 'luong',
        items: [1, 2, 3, 4, 5],
        rangeStop: 6,
      },
      variables: { global: { luong: 2, da_tuoi: 1 } },
      changedVars: ['luong'],
    });
    render(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-for"
        step={loopStep}
        allSteps={[loopStep]}
      />
    );
    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'garden-for');
    expect(screen.getByTestId('loop-range-strip')).toBeInTheDocument();
    expect(screen.getByTestId('loop-runner-var')).toBeInTheDocument();
    expect(screen.getByTestId('loop-var-cube-da_tuoi')).toBeInTheDocument();
  });

  it('renders garden-while cylinder model, garden-orders continue/break strictly respecting stepIndex, garden-nested model, and loop-fallback', () => {
    const whileStep = makeStep({
      stepIndex: 1,
      line: 2,
      event: 'loop',
      conditionEval: { expr: 'nuoc < 3', result: false },
      loopInfo: {
        label: 'while nuoc < 3',
        iteration: 3,
        action: 'exit',
        depth: 1,
        kind: 'while',
      },
      variables: { global: { nuoc: 3 } },
      changedVars: ['nuoc'],
    });
    const { rerender } = render(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-while"
        step={whileStep}
        allSteps={[whileStep]}
      />
    );
    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'garden-while');
    expect(screen.getByTestId('loop-runner-var')).toHaveAttribute('data-stopped', 'true');

    // Time-travel test: step 0 must NOT see future continue/break at steps 1 and 2
    const iterStep = makeStep({
      stepIndex: 0,
      line: 2,
      event: 'loop',
      loopInfo: {
        label: 'for luong in range(1, 7)',
        iteration: 2,
        total: 6,
        action: 'iter',
        depth: 1,
        kind: 'for',
        varName: 'luong',
        items: [1, 2, 3, 4, 5, 6],
        rangeStop: 7,
      },
      variables: { global: { luong: 2, da_tuoi: 1 } },
    });
    const contStep = makeStep({
      stepIndex: 1,
      line: 4,
      event: 'loop',
      loopInfo: {
        label: 'for luong in range(1, 7)',
        iteration: 3,
        total: 6,
        action: 'continue',
        depth: 1,
        kind: 'for',
        varName: 'luong',
      },
      variables: { global: { luong: 3, da_tuoi: 2 } },
    });
    const breakStep = makeStep({
      stepIndex: 2,
      line: 6,
      event: 'loop',
      loopInfo: {
        label: 'for luong in range(1, 7)',
        iteration: 5,
        total: 6,
        action: 'break',
        depth: 1,
        kind: 'for',
        varName: 'luong',
      },
      variables: { global: { luong: 5, da_tuoi: 3 } },
    });

    rerender(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-orders"
        step={iterStep}
        allSteps={[iterStep, contStep, breakStep]}
      />
    );
    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'garden-orders');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-state', 'pending');
    expect(screen.getByTestId('loop-slot-4')).toHaveAttribute('data-state', 'pending');

    rerender(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-orders"
        step={breakStep}
        allSteps={[iterStep, contStep, breakStep]}
      />
    );
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-state', 'continue');
    expect(screen.getByTestId('loop-slot-4')).toHaveAttribute('data-state', 'break');
    expect(screen.getByTestId('loop-slot-5')).toHaveAttribute('data-state', 'blocked');

    // Nested garden-nested model
    const outerStep = makeStep({
      stepIndex: 0,
      line: 1,
      event: 'loop',
      loopInfo: {
        label: 'for luong in range(1, 4)',
        iteration: 2,
        total: 3,
        action: 'iter',
        depth: 1,
        kind: 'for',
        varName: 'luong',
      },
      variables: { global: { luong: 2, nuoc: 0 } },
    });
    const innerStep = makeStep({
      stepIndex: 1,
      line: 3,
      event: 'loop',
      loopInfo: {
        label: 'while nuoc < 3',
        iteration: 2,
        action: 'iter',
        depth: 2,
        kind: 'while',
      },
      variables: { global: { luong: 2, nuoc: 2 } },
    });
    rerender(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-nested"
        step={innerStep}
        allSteps={[outerStep, innerStep]}
      />
    );
    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'garden-nested');

    // Fallback for decreasing while `so_buoc > 0`
    const countdownStep = makeStep({
      stepIndex: 0,
      line: 2,
      event: 'loop',
      conditionEval: { expr: 'so_buoc > 0', result: true },
      loopInfo: {
        label: 'while so_buoc > 0',
        iteration: 1,
        action: 'iter',
        depth: 1,
        kind: 'while',
      },
      variables: { global: { so_buoc: 4 } },
    });
    rerender(
      <IsoLabStage
        sceneType="loop"
        visualMode="garden-while"
        step={countdownStep}
        allSteps={[countdownStep]}
      />
    );
    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'loop-fallback');
  });

  it('tracks real ch3-l4 nested loop trace accurately even on non-loop assign steps (step 24/30)', () => {
    const code = [
      'for luong in range(1, 4):',
      '    nuoc = 0',
      '    while nuoc < 3:',
      '        nuoc += 1',
      '    print("Xong luống", luong)',
    ].join('\n');
    const trace = runPython(code).steps;
    expect(trace.length).toBe(30);

    const step24 = trace[23];
    expect(step24.loopInfo).toBeUndefined();
    const { rerender } = render(
      <IsoLabStage sceneType="loop" visualMode="garden-nested" step={step24} allSteps={trace} />
    );

    expect(screen.getByTestId('loop-scene-root')).toHaveAttribute('data-loop-mode', 'garden-nested');
    expect(screen.getByTestId('loop-slot-0')).toHaveAttribute('data-state', 'done');
    expect(screen.getByTestId('loop-slot-0')).toHaveAttribute('data-scoops', '3');
    expect(screen.getByTestId('loop-slot-1')).toHaveAttribute('data-state', 'done');
    expect(screen.getByTestId('loop-slot-1')).toHaveAttribute('data-scoops', '3');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-state', 'active');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-scoops', '1');
    expect(screen.getByTestId('loop-runner-var')).toBeInTheDocument();

    const lastStep = trace[trace.length - 1];
    rerender(
      <IsoLabStage sceneType="loop" visualMode="garden-nested" step={lastStep} allSteps={trace} />
    );
    expect(screen.getByTestId('loop-slot-0')).toHaveAttribute('data-scoops', '3');
    expect(screen.getByTestId('loop-slot-1')).toHaveAttribute('data-scoops', '3');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-state', 'done');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-scoops', '3');
  });

  it('shows garden beds 2 and 3 as empty (0 waterings) when nuoc = 0 is mistakenly placed outside the for loop', () => {
    const buggyCode = [
      'nuoc = 0',
      'for luong in range(1, 4):',
      '    while nuoc < 3:',
      '        nuoc += 1',
      '    print("Xong luống", luong)',
    ].join('\n');
    const trace = runPython(buggyCode).steps;
    const lastStep = trace[trace.length - 1];
    render(
      <IsoLabStage sceneType="loop" visualMode="garden-nested" step={lastStep} allSteps={trace} />
    );

    expect(screen.getByTestId('loop-slot-0')).toHaveAttribute('data-scoops', '3');
    expect(screen.getByTestId('loop-slot-1')).toHaveAttribute('data-scoops', '0');
    expect(screen.getByTestId('loop-slot-2')).toHaveAttribute('data-scoops', '0');
  });

  it('renders isometric diamond grid pattern and radial vignette mask on IsoLabStage', () => {
    const { container } = render(<IsoLabStage sceneType="variables" step={null} />);
    const bgRect = container.querySelector('svg > rect');
    const fillId = (bgRect?.getAttribute('fill') ?? '').replace(/^url\(#|\)$/g, '');
    const maskId = (bgRect?.getAttribute('mask') ?? '').replace(/^url\(#|\)$/g, '');
    const pattern = container.querySelector(`svg defs pattern[id="${fillId}"]`);
    expect(pattern).toBeTruthy();
    expect(pattern?.getAttribute('width')).toBe('28');
    expect(pattern?.getAttribute('height')).toBe('14');
    expect(pattern?.querySelector('path, polygon')).toBeTruthy();

    const mask = container.querySelector(`svg defs mask[id="${maskId}"]`);
    expect(mask).toBeTruthy();
    expect(container.querySelector('svg defs radialGradient')).toBeTruthy();
  });

  it('renders 3-frame recursive FunctionScene with stacked 3D tower, callouts, and return packet', () => {
    const recursiveStack = [
      { functionName: 'fact', args: { n: 3 }, locals: { n: 3 }, callLine: 1 },
      { functionName: 'fact', args: { n: 2 }, locals: { n: 2 }, callLine: 3 },
      { functionName: 'fact', args: { n: 1 }, locals: { n: 1 }, callLine: 3 },
    ];

    const callStep = makeStep({
      stepIndex: 4,
      line: 3,
      event: 'call',
      explanationVi: 'Gọi đệ quy fact(1).',
      variables: { global: {}, local: { n: 1 } },
      callStack: recursiveStack,
    });

    const { rerender } = render(<IsoLabStage sceneType="function" step={callStep} />);

    const tower = screen.getByTestId('recursion-stack-tower');
    expect(tower).toBeInTheDocument();
    expect(tower).toHaveTextContent('fact(3)');
    expect(tower).toHaveTextContent('fact(2)');
    expect(tower).toHaveTextContent('fact(1)');

    const callCallouts = screen.getAllByTestId('iso-callout');
    expect(callCallouts.length).toBeGreaterThanOrEqual(2);
    expect(callCallouts.some((el) => el.getAttribute('data-tone') === 'active')).toBe(true);
    expect(callCallouts.some((el) => el.getAttribute('data-tone') === 'muted')).toBe(true);
    expect(screen.getByTestId('iso-packet')).toBeInTheDocument();
    expect(screen.getByTestId('lab-return-pad')).toHaveAttribute('data-active', 'false');

    const returnStep = makeStep({
      stepIndex: 5,
      line: 2,
      event: 'return',
      explanationVi: 'fact(1) trả về 1.',
      variables: { global: {}, local: { n: 1 } },
      callStack: recursiveStack,
    });

    rerender(<IsoLabStage sceneType="function" step={returnStep} />);

    const returnCallouts = screen.getAllByTestId('iso-callout');
    expect(
      returnCallouts.some(
        (el) =>
          el.getAttribute('data-tone') === 'emerald' ||
          el.getAttribute('data-tone') === 'active'
      )
    ).toBe(true);
    expect(returnCallouts.some((el) => el.getAttribute('data-tone') === 'muted')).toBe(true);
    expect(screen.getByTestId('iso-packet')).toBeInTheDocument();
    expect(screen.getByTestId('lab-return-pad')).toHaveAttribute('data-active', 'true');
  });

  it('renders VariablesScene with IsoCallout for changedVars and IsoPacket on print event', () => {
    const assignStep = makeStep({
      stepIndex: 0,
      line: 1,
      event: 'assign',
      variables: { global: { energy: 5, label: 'Lõi' } },
      changedVars: ['energy'],
    });

    const { rerender } = render(<IsoLabStage sceneType="variables" step={assignStep} />);

    const callout = screen.getByTestId('iso-callout');
    expect(callout).toHaveAttribute('data-tone', 'active');
    expect(callout).toHaveTextContent('energy = 5');

    const printStep = makeStep({
      stepIndex: 1,
      line: 2,
      event: 'print',
      variables: { global: { energy: 5, label: 'Lõi' } },
      changedVars: [],
      output: ['5'],
    });

    rerender(<IsoLabStage sceneType="variables" step={printStep} />);
    expect(screen.getByTestId('iso-packet')).toBeInTheDocument();
  });
});

describe('labShared 2.5D primitives', () => {
  it('renders IsoCallout with tone, leader polyline, anchor dot, and label text', () => {
    const { rerender } = render(
      <svg>
        <IsoCallout
          anchorX={120}
          anchorY={140}
          labelX={180}
          labelY={100}
          text="x = 42"
          tone="active"
        />
      </svg>
    );

    const callout = screen.getByTestId('iso-callout');
    expect(callout).toHaveAttribute('data-tone', 'active');
    expect(callout).toHaveAttribute('transform', 'translate(120, 140)');
    expect(callout).toHaveTextContent('x = 42');
    expect(callout.querySelector('polyline')).toBeTruthy();
    expect(callout.querySelector('circle')).toBeTruthy();

    const rectRight = callout.querySelector('rect');
    expect(Number(rectRight?.getAttribute('x'))).toBe(60);
    expect(Number(rectRight?.getAttribute('width'))).toBeGreaterThanOrEqual(58);

    rerender(
      <svg>
        <IsoCallout
          anchorX={120}
          anchorY={140}
          labelX={90}
          labelY={100}
          text="return 84"
          tone="emerald"
          align="left"
        />
      </svg>
    );
    const calloutLeft = screen.getByTestId('iso-callout');
    expect(calloutLeft).toHaveAttribute('data-tone', 'emerald');
    const rectLeft = calloutLeft.querySelector('rect');
    const leftWidth = Number(rectLeft?.getAttribute('width'));
    expect(Number(rectLeft?.getAttribute('x'))).toBeCloseTo(-30 - leftWidth, 1);

    rerender(
      <svg>
        <IsoCallout
          anchorX={10}
          anchorY={20}
          labelX={50}
          labelY={20}
          text="idle"
          tone="muted"
        />
      </svg>
    );
    expect(screen.getByTestId('iso-callout')).toHaveAttribute('data-tone', 'muted');
  });

  it('renders IsoMotionSlab with outer translate group wrapping animated inner group', () => {
    const { container } = render(
      <svg>
        <IsoMotionSlab x={120} y={85} liftY={-6}>
          <rect data-testid="slab-child" width={20} height={20} />
        </IsoMotionSlab>
      </svg>
    );

    const outer = container.querySelector('svg > g');
    expect(outer).toHaveAttribute('transform', 'translate(120, 85)');
    const inner = outer?.querySelector('g');
    expect(inner).toBeTruthy();
    expect(screen.getByTestId('slab-child')).toBeInTheDocument();
  });

  it('renders IsoPacket motion circle with data-testid', () => {
    render(
      <svg>
        <IsoPacket
          fromX={100}
          fromY={180}
          toX={260}
          toY={180}
          color="var(--accent-blue)"
          stepKey="step-1"
        />
      </svg>
    );

    const packet = screen.getByTestId('iso-packet');
    expect(packet.tagName.toLowerCase()).toBe('circle');
    expect(packet).toHaveAttribute('fill', 'var(--accent-blue)');
  });
});

describe('IsoPuzzleStage', () => {
  it('renders robot, all tile types with data attributes, unpicked items, crates, and action caption', () => {
    const world = makeRichWorld();
    render(
      <IsoPuzzleStage
        world={world}
        lastActionVi="Robot di chuyển 1 bước về hướng Đông."
      />
    );

    expect(screen.getByTestId('iso-puzzle-stage')).toBeInTheDocument();
    const robot = screen.getByTestId('iso-robot');
    expect(robot).toBeInTheDocument();
    expect(robot).toHaveAttribute('data-facing', 'E');

    const goalTile = screen.getByTestId('iso-tile-2-0');
    expect(goalTile).toHaveAttribute('data-tile-type', 'goal');
    expect(screen.getByTestId('iso-tile-3-0')).toHaveAttribute('data-tile-type', 'wall');
    expect(screen.getByTestId('iso-tile-3-1')).toHaveAttribute('data-tile-type', 'void');
    expect(screen.getByTestId('iso-tile-0-1')).toHaveAttribute('data-tile-type', 'switch');
    expect(screen.getByTestId('iso-tile-1-1')).toHaveAttribute('data-tile-type', 'gate');
    expect(screen.getByTestId('iso-tile-2-1')).toHaveAttribute('data-tile-type', 'terminal');
    expect(screen.getByTestId('iso-tile-1-0')).toHaveAttribute('data-tile-type', 'conveyor');

    // Unpicked item visible, picked item hidden
    expect(screen.getByTestId('iso-item-gem-1')).toBeInTheDocument();
    expect(screen.queryByTestId('iso-item-gem-2')).not.toBeInTheDocument();

    // Gate initially closed
    expect(screen.getByTestId('iso-gate-gate-1')).toHaveAttribute('data-open', 'false');

    // Crates tray rendered when crates exist
    const cratesTray = screen.getByTestId('iso-crates-tray');
    expect(cratesTray).toHaveTextContent('10');
    expect(cratesTray).toHaveTextContent('pin');
    expect(cratesTray).toHaveTextContent('True');

    // Last action caption displayed
    expect(screen.getByTestId('iso-puzzle-stage')).toHaveTextContent(
      'Robot di chuyển 1 bước về hướng Đông.'
    );
  });

  it('shows open gate state, hides crates tray when empty, and opens Vietnamese tooltip on click', () => {
    const world = makeRichWorld();
    world.gates[0].open = true;
    world.switches[0].active = true;
    world.terminals[0].receivedCode = 123;
    world.crates = [];
    world.robot = { x: 2, y: 0, facing: 'S', inventory: [] };

    const { container } = render(<IsoPuzzleStage world={world} />);

    const styleEl = container.querySelector('svg style');
    expect(styleEl?.textContent).toContain('[data-testid="iso-puzzle-stage"] *');
    expect(styleEl?.textContent).not.toMatch(/^\s*\*\s*\{/m);

    const robot = screen.getByTestId('iso-robot');
    expect(robot).toHaveAttribute('data-facing', 'S');
    expect(robot).toHaveStyle({ transform: 'translate(72px, 36px)' });

    expect(screen.getByTestId('iso-gate-gate-1')).toHaveAttribute('data-open', 'true');
    expect(screen.queryByTestId('iso-crates-tray')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('iso-terminal-term-1'));
    const tooltip = screen.getByTestId('iso-tooltip');
    expect(tooltip).toHaveTextContent('term-1');
    expect(tooltip).toHaveTextContent('123');
  });
});

describe('Stage 1 upgraded 2.5D scenes (ch1-l3, ch4-l4, ch5-l3)', () => {
  it('renders ch1-l3 floor division, modulo, and int casting variables cleanly', () => {
    const exec = runPython(
      [
        'hat_giong = 17',
        'moi_luong = 5',
        'so_luong = hat_giong // moi_luong',
        'con_du = hat_giong % moi_luong',
        'bo_sung = int("3")',
        'tong_du = con_du + bo_sung',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    render(<IsoLabStage sceneType="variables" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('lab-var-so_luong')).toHaveTextContent('3');
    expect(screen.getByTestId('lab-var-tong_du')).toHaveTextContent('5');
  });

  it('renders ListScene 2D garden grid for ch4-l4 nested list', () => {
    const exec = runPython('vuon = [[2, 1, 3], [1, 4, 2]]\no_trung_tam = vuon[1][1]');
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    expect(last.variables.global.o_trung_tam).toBe(4);
    render(<IsoLabStage sceneType="list" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('lab-list-tray-0')).toBeInTheDocument();
    expect(screen.getByTestId('lab-list-tray-1')).toBeInTheDocument();
    expect(screen.getByTestId('iso-lab-stage')).toHaveTextContent('Lưới 2 chiều');
  });

  it('renders FunctionScene 2-level call stack for ch5-l3 helper function and tuple return', () => {
    const exec = runPython(
      [
        'def tinh_tong(ds):',
        '    return sum(ds)',
        'def thong_ke_vuon(ds):',
        '    tong = tinh_tong(ds)',
        '    trung_binh = tong // len(ds)',
        '    return (tong, trung_binh)',
        'tong_nuoc, muc_tb = thong_ke_vuon([10, 20, 30])',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const nestedStep = exec.steps.find((s) => s.callStack.length === 2);
    expect(nestedStep).toBeDefined();
    render(<IsoLabStage sceneType="function" step={nestedStep!} allSteps={exec.steps} />);
    const tower = screen.getByTestId('recursion-stack-tower');
    expect(tower).toHaveTextContent('thong_ke_vuon');
    expect(tower).toHaveTextContent('tinh_tong');

    const last = exec.steps[exec.steps.length - 1];
    expect(last.variables.global.tong_nuoc).toBe(60);
    expect(last.variables.global.muc_tb).toBe(20);
  });
});

describe('Stage 2-3 real-world lessons & upgraded 2.5D scenes (ch6-l4, ch7-l5, ch9-l5, ch10-l4)', () => {
  it('renders ch6-l4 sensor string parsing on upgraded StringScene', () => {
    const exec = runPython(
      [
        'ban_tin = " luong_3 | do_am:85% | tot "',
        'phan = ban_tin.strip().split("|")',
        'do_am_chu = phan[1].strip().replace("do_am:", "").replace("%", "")',
        'do_am = int(do_am_chu)',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    expect(last.variables.global.do_am).toBe(85);
    render(<IsoLabStage sceneType="string" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('lab-string-do_am_chu')).toBeInTheDocument();
    expect(screen.getByTestId('lab-str-char-0')).toHaveTextContent('8');
    expect(screen.getByTestId('lab-str-char-1')).toHaveTextContent('5');
  });

  it('renders ch7-l5 dict.items() unpacking on upgraded DictScene', () => {
    const exec = runPython(
      [
        'kho = {"sen": 12, "cuc": 5, "hong": 18}',
        'tong_hat = 0',
        'nhieu_nhat = ""',
        'muc_cao = 0',
        'for cap in kho.items():',
        '    ten, so = cap',
        '    tong_hat += so',
        '    if so > muc_cao:',
        '        muc_cao = so',
        '        nhieu_nhat = ten',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    expect(last.variables.global.tong_hat).toBe(35);
    expect(last.variables.global.nhieu_nhat).toBe('hong');
    render(<IsoLabStage sceneType="dict" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('scene-dict')).toBeInTheDocument();
    expect(screen.getByTestId('dict-entry-0')).toBeInTheDocument();
    expect(screen.getByTestId('dict-entry-2')).toHaveTextContent('hong');
  });

  it('renders ch9-l5 two-class CayXanh + RobotTuoi interaction on upgraded OopScene', () => {
    const exec = runPython(
      [
        'class CayXanh:',
        '    def __init__(self, ten, do_am):',
        '        self.ten = ten',
        '        self.do_am = do_am',
        'class RobotTuoi:',
        '    def __init__(self, nuoc):',
        '        self.nuoc = nuoc',
        '    def tuoi(self, cay, luong):',
        '        self.nuoc -= luong',
        '        cay.do_am += luong',
        'cay_sen = CayXanh("Sen Đá", 30)',
        'robot = RobotTuoi(50)',
        'robot.tuoi(cay_sen, 20)',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    render(<IsoLabStage sceneType="oop" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('oop-instance-0')).toHaveTextContent('CayXanh');
    expect(screen.getByTestId('oop-instance-0')).toHaveTextContent('50');
    expect(screen.getByTestId('oop-instance-1')).toHaveTextContent('RobotTuoi');
    expect(screen.getByTestId('oop-instance-1')).toHaveTextContent('30');
  });

  it('renders ch10-l4 min scan & safe average on upgraded AlgoScene', () => {
    const exec = runPython(
      [
        'do_am = [65, 20, 80, 15, 70]',
        'vi_tri_min = 0',
        'for i in range(1, len(do_am)):',
        '    if do_am[i] < do_am[vi_tri_min]:',
        '        vi_tri_min = i',
        'try:',
        '    tb = sum(do_am) // len(do_am)',
        'except ZeroDivisionError:',
        '    tb = 0',
      ].join('\n')
    );
    expect(exec.error).toBeUndefined();
    const last = exec.steps[exec.steps.length - 1];
    expect(last.variables.global.vi_tri_min).toBe(3);
    expect(last.variables.global.tb).toBe(50);
    render(<IsoLabStage sceneType="algo" step={last} allSteps={exec.steps} />);
    expect(screen.getByTestId('algo-bars')).toBeInTheDocument();
    expect(screen.getByTestId('algo-bar-3')).toHaveTextContent('min');
  });
});
