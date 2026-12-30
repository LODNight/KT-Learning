/**
 * Core Python-subset execution trace and 2.5D Isometric World contracts.
 * Intentionally framework-agnostic (zero React/DOM dependencies).
 */

export interface PyDict {
  __pyType: 'dict';
  entries: Array<[PyValue, PyValue]>;
}

export interface PyTuple {
  __pyType: 'tuple';
  items: PyValue[];
}

export interface PySet {
  __pyType: 'set';
  items: PyValue[];
}

export interface PyInstance {
  __pyType: 'instance';
  className: string;
  fields: Record<string, PyValue>;
}

export type PyValue =
  | number
  | string
  | boolean
  | null
  | PyValue[]
  | PyDict
  | PyTuple
  | PySet
  | PyInstance;

export function isPyDict(value: PyValue): value is PyDict {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && value.__pyType === 'dict';
}

export function isPyTuple(value: PyValue): value is PyTuple {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && value.__pyType === 'tuple';
}

export function isPySet(value: PyValue): value is PySet {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && value.__pyType === 'set';
}

export function isPyInstance(value: PyValue): value is PyInstance {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && value.__pyType === 'instance';
}

export type TraceEvent =
  | 'assign'
  | 'branch'
  | 'loop'
  | 'call'
  | 'return'
  | 'print'
  | 'world_action';

export interface VariableSnapshot {
  global: Record<string, PyValue>;
  local?: Record<string, PyValue>;
}

export interface CallFrameSnapshot {
  functionName: string;
  args: Record<string, PyValue>;
  locals: Record<string, PyValue>;
  callLine: number;
}

export type Direction = 'N' | 'E' | 'S' | 'W';

export type TileType =
  | 'floor'
  | 'wall'
  | 'void'
  | 'goal'
  | 'switch'
  | 'gate'
  | 'terminal'
  | 'conveyor';

export interface WorldRobotState {
  x: number;
  y: number;
  facing: Direction;
  inventory: PyValue[];
}

export interface WorldItem {
  id: string;
  x: number;
  y: number;
  value: PyValue;
  picked?: boolean;
}

export interface WorldSwitch {
  id: string;
  x: number;
  y: number;
  active: boolean;
  targetGateId?: string;
}

export interface WorldGate {
  id: string;
  x: number;
  y: number;
  open: boolean;
  requiredCode?: PyValue;
}

export interface WorldTerminal {
  id: string;
  x: number;
  y: number;
  value: PyValue;
  receivedCode?: PyValue;
}

export interface WorldState {
  width: number;
  height: number;
  tiles: TileType[][];
  robot: WorldRobotState;
  items: WorldItem[];
  switches: WorldSwitch[];
  gates: WorldGate[];
  terminals: WorldTerminal[];
  crates: PyValue[];
}

export interface TraceStep {
  stepIndex: number;
  line: number;
  event: TraceEvent;
  explanationVi: string;
  conditionEval?: { expr: string; result: boolean };
  loopInfo?: {
    label: string;
    iteration: number;
    total?: number;
    action?: 'iter' | 'continue' | 'break' | 'exit';
    depth?: number;
    kind?: 'for' | 'while';
    varName?: string;
    items?: PyValue[];
    rangeStop?: number;
  };
  variables: VariableSnapshot;
  changedVars: string[];
  callStack: CallFrameSnapshot[];
  output: string[];
  worldState: WorldState;
}

export interface FriendlyError {
  code: string;
  line: number;
  messageVi: string;
  hintVi?: string;
  rawCode?: string;
}

export interface ExecutionResult {
  steps: TraceStep[];
  error?: FriendlyError;
}

/**
 * Creates a clean default isometric world grid with all floor tiles
 * and the robot positioned at (0, 0) facing East.
 */
export function createEmptyWorldState(width: number, height: number): WorldState {
  const safeWidth = Math.max(1, Math.floor(width));
  const safeHeight = Math.max(1, Math.floor(height));

  const tiles: TileType[][] = Array.from({ length: safeHeight }, () =>
    Array.from({ length: safeWidth }, (): TileType => 'floor')
  );

  return {
    width: safeWidth,
    height: safeHeight,
    tiles,
    robot: {
      x: 0,
      y: 0,
      facing: 'E',
      inventory: [],
    },
    items: [],
    switches: [],
    gates: [],
    terminals: [],
    crates: [],
  };
}
