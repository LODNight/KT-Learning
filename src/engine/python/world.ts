import type { Direction, PyValue, WorldState } from '@/types/trace';
import { clonePyValue, formatPyValue, pyValuesEqual } from './builtins';
import { createFriendlyError } from './errors';

export const WORLD_ACTIONS = new Set<string>([
  'move',
  'turn_left',
  'turn_right',
  'pick',
  'drop',
  'use_switch',
  'is_blocked',
  'has_item',
  'scan_tile',
  'send_code',
  'get_crates',
]);

export function isWorldAction(name: string): boolean {
  return WORLD_ACTIONS.has(name);
}

const DIRECTION_DELTAS: Record<Direction, { dx: number; dy: number; labelVi: string }> = {
  N: { dx: 0, dy: -1, labelVi: 'Bắc' },
  E: { dx: 1, dy: 0, labelVi: 'Đông' },
  S: { dx: 0, dy: 1, labelVi: 'Nam' },
  W: { dx: -1, dy: 0, labelVi: 'Tây' },
};

const TURN_LEFT_MAP: Record<Direction, Direction> = {
  N: 'W',
  W: 'S',
  S: 'E',
  E: 'N',
};

const TURN_RIGHT_MAP: Record<Direction, Direction> = {
  N: 'E',
  E: 'S',
  S: 'W',
  W: 'N',
};

/**
 * Produces an immutable deep copy of a WorldState so earlier trace snapshots
 * are never mutated by subsequent robot actions.
 */
export function cloneWorld(world: WorldState): WorldState {
  return {
    width: world.width,
    height: world.height,
    tiles: world.tiles.map((row) => [...row]),
    robot: {
      x: world.robot.x,
      y: world.robot.y,
      facing: world.robot.facing,
      inventory: world.robot.inventory.map((item) => clonePyValue(item)),
    },
    items: world.items.map((item) => ({
      ...item,
      value: clonePyValue(item.value),
    })),
    switches: world.switches.map((sw) => ({ ...sw })),
    gates: world.gates.map((gate) => ({
      ...gate,
      ...(gate.requiredCode !== undefined
        ? { requiredCode: clonePyValue(gate.requiredCode) }
        : {}),
    })),
    terminals: world.terminals.map((terminal) => ({
      ...terminal,
      value: clonePyValue(terminal.value),
      ...(terminal.receivedCode !== undefined
        ? { receivedCode: clonePyValue(terminal.receivedCode) }
        : {}),
    })),
    crates: world.crates.map((crate) => clonePyValue(crate)),
  };
}

function getBlockedReason(world: WorldState, x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) {
    return 'biên bản đồ';
  }
  const tile = world.tiles[y]?.[x];
  if (!tile || tile === 'wall') {
    return 'bức tường';
  }
  if (tile === 'void') {
    return 'hố trống';
  }
  const gatesAtTile = world.gates.filter((gate) => gate.x === x && gate.y === y);
  if (gatesAtTile.some((gate) => !gate.open)) {
    return 'cổng đang đóng';
  }
  if (tile === 'gate' && gatesAtTile.length === 0) {
    return 'cổng đang đóng';
  }
  return null;
}

function assertNoArgs(action: string, args: PyValue[], line: number): void {
  if (args.length !== 0) {
    throw createFriendlyError(
      'WORLD_INVALID_ARG',
      line,
      `Lệnh '${action}()' không nhận đối số nhưng bạn truyền ${args.length} (dòng ${line}).`,
      `Hãy viết đúng cú pháp: ${action}().`
    );
  }
}

export interface WorldActionResult {
  world: WorldState;
  result: PyValue;
  explanationVi: string;
  mutated: boolean;
}

/**
 * Applies a single Robot World API action immutably on a cloned world state.
 * Throws PythonFriendlyError with specific WORLD_* codes for invalid actions.
 */
export function applyWorldAction(
  world: WorldState,
  action: string,
  args: PyValue[],
  line: number
): WorldActionResult {
  const nextWorld = cloneWorld(world);
  const { robot } = nextWorld;
  const dir = DIRECTION_DELTAS[robot.facing];

  switch (action) {
    case 'move': {
      if (args.length > 1) {
        throw createFriendlyError(
          'WORLD_INVALID_ARG',
          line,
          `Lệnh 'move()' nhận tối đa 1 đối số là số bước nguyên dương (dòng ${line}).`,
          'Ví dụ đúng: move() hoặc move(2).'
        );
      }
      const rawSteps = args.length === 0 ? 1 : args[0];
      if (typeof rawSteps !== 'number' || !Number.isInteger(rawSteps) || rawSteps <= 0) {
        throw createFriendlyError(
          'WORLD_INVALID_ARG',
          line,
          `Số bước trong 'move(${formatPyValue(rawSteps)})' phải là số nguyên dương lớn hơn 0 (dòng ${line}).`,
          'Hãy truyền số nguyên dương như move(1) hoặc move(2).'
        );
      }

      for (let step = 0; step < rawSteps; step += 1) {
        const nx = robot.x + dir.dx;
        const ny = robot.y + dir.dy;
        const blockedReason = getBlockedReason(nextWorld, nx, ny);
        if (blockedReason) {
          throw createFriendlyError(
            'WORLD_BLOCKED',
            line,
            `Robot bị chặn bởi ${blockedReason} tại ô (${nx}, ${ny}) ở dòng ${line} nên không thể hoàn thành move(${rawSteps}) và giữ nguyên tại (${world.robot.x}, ${world.robot.y}).`,
            'Hãy dùng is_blocked() để kiểm tra hoặc xoay hướng bằng turn_left() / turn_right() trước khi đi.'
          );
        }
        robot.x = nx;
        robot.y = ny;
      }

      return {
        world: nextWorld,
        result: null,
        explanationVi: `Robot di chuyển ${rawSteps} bước về hướng ${dir.labelVi} đến ô (${robot.x}, ${robot.y}).`,
        mutated: true,
      };
    }

    case 'turn_left': {
      assertNoArgs('turn_left', args, line);
      robot.facing = TURN_LEFT_MAP[robot.facing];
      const nextLabel = DIRECTION_DELTAS[robot.facing].labelVi;
      return {
        world: nextWorld,
        result: null,
        explanationVi: `Robot xoay trái 90° sang hướng ${nextLabel}.`,
        mutated: true,
      };
    }

    case 'turn_right': {
      assertNoArgs('turn_right', args, line);
      robot.facing = TURN_RIGHT_MAP[robot.facing];
      const nextLabel = DIRECTION_DELTAS[robot.facing].labelVi;
      return {
        world: nextWorld,
        result: null,
        explanationVi: `Robot xoay phải 90° sang hướng ${nextLabel}.`,
        mutated: true,
      };
    }

    case 'pick': {
      assertNoArgs('pick', args, line);
      const item = nextWorld.items.find(
        (candidate) => !candidate.picked && candidate.x === robot.x && candidate.y === robot.y
      );
      if (!item) {
        throw createFriendlyError(
          'WORLD_NO_ITEM',
          line,
          `Không có vật phẩm nào tại ô (${robot.x}, ${robot.y}) để nhặt (dòng ${line}).`,
          'Hãy di chuyển robot đến ô có vật phẩm trước khi gọi pick().'
        );
      }
      item.picked = true;
      const pickedValue = clonePyValue(item.value);
      robot.inventory.push(pickedValue);
      return {
        world: nextWorld,
        result: clonePyValue(item.value),
        explanationVi: `Robot nhặt vật phẩm ${formatPyValue(item.value)} tại ô (${robot.x}, ${robot.y}).`,
        mutated: true,
      };
    }

    case 'drop': {
      assertNoArgs('drop', args, line);
      if (robot.inventory.length === 0) {
        throw createFriendlyError(
          'WORLD_EMPTY_INVENTORY',
          line,
          `Túi đồ của robot đang trống, không thể thả vật phẩm ở dòng ${line}.`,
          'Hãy kiểm tra has_item() hoặc nhặt vật phẩm bằng pick() trước khi gọi drop().'
        );
      }
      const dropped = robot.inventory.pop() as PyValue;
      nextWorld.items.push({
        id: `dropped-${nextWorld.items.length + 1}`,
        x: robot.x,
        y: robot.y,
        value: clonePyValue(dropped),
        picked: false,
      });
      return {
        world: nextWorld,
        result: clonePyValue(dropped),
        explanationVi: `Robot thả vật phẩm ${formatPyValue(dropped)} xuống ô (${robot.x}, ${robot.y}).`,
        mutated: true,
      };
    }

    case 'use_switch': {
      assertNoArgs('use_switch', args, line);
      const sw = nextWorld.switches.find(
        (candidate) => candidate.x === robot.x && candidate.y === robot.y
      );
      if (!sw) {
        throw createFriendlyError(
          'WORLD_NO_SWITCH',
          line,
          `Không có công tắc nào tại ô (${robot.x}, ${robot.y}) để kích hoạt (dòng ${line}).`,
          'Hãy đưa robot đứng ngay trên ô công tắc trước khi gọi use_switch().'
        );
      }
      sw.active = !sw.active;
      let gateNote = '';
      if (sw.targetGateId) {
        const gate = nextWorld.gates.find((g) => g.id === sw.targetGateId);
        if (gate) {
          gate.open = sw.active;
          gateNote = sw.active
            ? ` và mở cổng '${gate.id}'`
            : ` và đóng cổng '${gate.id}'`;
        }
      }
      return {
        world: nextWorld,
        result: sw.active,
        explanationVi: `Robot ${sw.active ? 'bật' : 'tắt'} công tắc '${sw.id}'${gateNote}.`,
        mutated: true,
      };
    }

    case 'is_blocked': {
      assertNoArgs('is_blocked', args, line);
      const aheadX = robot.x + dir.dx;
      const aheadY = robot.y + dir.dy;
      const blockedReason = getBlockedReason(nextWorld, aheadX, aheadY);
      const blocked = blockedReason !== null;
      return {
        world: nextWorld,
        result: blocked,
        explanationVi: blocked
          ? `Kiểm tra ô phía trước (${aheadX}, ${aheadY}): bị chặn bởi ${blockedReason} → True.`
          : `Kiểm tra ô phía trước (${aheadX}, ${aheadY}): đường trống → False.`,
        mutated: false,
      };
    }

    case 'has_item': {
      assertNoArgs('has_item', args, line);
      const has = robot.inventory.length > 0;
      return {
        world: nextWorld,
        result: has,
        explanationVi: has
          ? `Kiểm tra túi đồ: robot đang mang ${robot.inventory.length} vật phẩm → True.`
          : 'Kiểm tra túi đồ: túi đồ trống → False.',
        mutated: false,
      };
    }

    case 'scan_tile': {
      assertNoArgs('scan_tile', args, line);
      const terminalHere = nextWorld.terminals.find(
        (t) => t.x === robot.x && t.y === robot.y
      );
      if (terminalHere) {
        return {
          world: nextWorld,
          result: clonePyValue(terminalHere.value),
          explanationVi: `Quét trạm dữ liệu tại (${robot.x}, ${robot.y}) nhận được giá trị ${formatPyValue(terminalHere.value)}.`,
          mutated: false,
        };
      }
      const itemHere = nextWorld.items.find(
        (i) => !i.picked && i.x === robot.x && i.y === robot.y
      );
      if (itemHere) {
        return {
          world: nextWorld,
          result: clonePyValue(itemHere.value),
          explanationVi: `Quét vật phẩm tại (${robot.x}, ${robot.y}) nhận được giá trị ${formatPyValue(itemHere.value)}.`,
          mutated: false,
        };
      }
      const aheadX = robot.x + dir.dx;
      const aheadY = robot.y + dir.dy;
      const terminalAhead = nextWorld.terminals.find(
        (t) => t.x === aheadX && t.y === aheadY
      );
      if (terminalAhead) {
        return {
          world: nextWorld,
          result: clonePyValue(terminalAhead.value),
          explanationVi: `Quét trạm dữ liệu phía trước (${aheadX}, ${aheadY}) nhận được giá trị ${formatPyValue(terminalAhead.value)}.`,
          mutated: false,
        };
      }
      return {
        world: nextWorld,
        result: null,
        explanationVi: `Quét ô (${robot.x}, ${robot.y}): không phát hiện dữ liệu hay vật phẩm → None.`,
        mutated: false,
      };
    }

    case 'send_code': {
      if (args.length !== 1) {
        throw createFriendlyError(
          'WORLD_INVALID_ARG',
          line,
          `Lệnh 'send_code()' cần đúng 1 giá trị mã để gửi (dòng ${line}).`,
          'Ví dụ đúng: send_code(ma_so).'
        );
      }
      const aheadX = robot.x + dir.dx;
      const aheadY = robot.y + dir.dy;
      const terminal =
        nextWorld.terminals.find((t) => t.x === robot.x && t.y === robot.y) ??
        nextWorld.terminals.find((t) => t.x === aheadX && t.y === aheadY);
      if (!terminal) {
        throw createFriendlyError(
          'WORLD_NO_TERMINAL',
          line,
          `Không có trạm dữ liệu nào tại ô robot đứng hoặc ngay phía trước để gửi mã (dòng ${line}).`,
          'Hãy đưa robot đến cạnh hoặc đứng lên trạm dữ liệu trước khi gọi send_code().'
        );
      }
      const code = clonePyValue(args[0]);
      terminal.receivedCode = code;
      let openedCount = 0;
      for (const gate of nextWorld.gates) {
        if (
          gate.requiredCode !== undefined &&
          pyValuesEqual(gate.requiredCode, code)
        ) {
          gate.open = true;
          openedCount += 1;
        }
      }
      return {
        world: nextWorld,
        result: openedCount > 0,
        explanationVi:
          openedCount > 0
            ? `Gửi mã ${formatPyValue(code)} đến trạm '${terminal.id}' và mở ${openedCount} cổng tương ứng.`
            : `Gửi mã ${formatPyValue(code)} đến trạm '${terminal.id}' nhưng chưa có cổng nào khớp mã.`,
        mutated: true,
      };
    }

    case 'get_crates': {
      assertNoArgs('get_crates', args, line);
      const copy = nextWorld.crates.map((crate) => clonePyValue(crate));
      return {
        world: nextWorld,
        result: copy,
        explanationVi: `Lấy danh sách kiện hàng hiện tại: ${formatPyValue(copy)}.`,
        mutated: false,
      };
    }

    default:
      throw createFriendlyError(
        'WORLD_UNKNOWN_ACTION',
        line,
        `Lệnh robot '${action}' không tồn tại (dòng ${line}).`
      );
  }
}
