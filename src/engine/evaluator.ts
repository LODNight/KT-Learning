import type { LevelSpec, WinCondition } from '@/types/content';
import type { ExecutionResult, PyValue, WorldState } from '@/types/trace';
import { formatPyValue, pyValuesEqual } from '@/engine/python';

export interface EvaluationResult {
  passed: boolean;
  stars: 0 | 1 | 2 | 3;
  reasonsVi: string[];
  effectiveLines: number;
  stepCount: number;
}

/**
 * Counts non-empty, non-comment-only lines of Python source code.
 */
function countEffectiveLines(source: string): number {
  let count = 0;
  for (const rawLine of source.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed.length > 0 && !trimmed.startsWith('#')) {
      count += 1;
    }
  }
  return count;
}

function checkCollectedItems(
  world: WorldState,
  condition: NonNullable<WinCondition['collectedItems']>
): string | null {
  if (condition === false) {
    return null;
  }

  if (condition === true) {
    if (world.items.length > 0) {
      const remaining = world.items.filter((item) => item.picked !== true).length;
      if (remaining > 0) {
        return `Robot chưa nhặt hết các vật phẩm yêu cầu (còn ${remaining} vật phẩm).`;
      }
      return null;
    }
    if (world.robot.inventory.length === 0) {
      return 'Robot chưa nhặt được vật phẩm nào.';
    }
    return null;
  }

  if (typeof condition === 'number') {
    const pickedCount =
      world.items.length > 0
        ? world.items.filter((item) => item.picked === true).length
        : world.robot.inventory.length;
    if (pickedCount < condition) {
      return `Robot mới nhặt ${pickedCount}/${condition} vật phẩm yêu cầu.`;
    }
    return null;
  }

  const missingIds = condition.filter(
    (id) => !world.items.some((item) => item.id === id && item.picked === true)
  );
  if (missingIds.length > 0) {
    return `Robot chưa nhặt đủ các vật phẩm cần thiết (${missingIds.join(', ')}).`;
  }
  return null;
}

function checkUnlockedGates(
  world: WorldState,
  condition: NonNullable<WinCondition['unlockedGates']>
): string | null {
  if (condition === false) {
    return null;
  }

  if (condition === true) {
    const closedCount = world.gates.filter((gate) => gate.open !== true).length;
    if (closedCount > 0) {
      return `Vẫn còn ${closedCount} cổng chưa được mở.`;
    }
    return null;
  }

  const lockedIds = condition.filter(
    (id) => !world.gates.some((gate) => gate.id === id && gate.open === true)
  );
  if (lockedIds.length > 0) {
    return `Cổng ${lockedIds.join(', ')} vẫn chưa được mở.`;
  }
  return null;
}

function collectWinConditionFailures(
  winCondition: WinCondition,
  finalWorld: WorldState,
  finalOutput: string[],
  finalGlobals: Record<string, PyValue>
): string[] {
  const reasonsVi: string[] = [];

  if (winCondition.reachGoal === true) {
    const { x, y } = finalWorld.robot;
    if (finalWorld.tiles[y]?.[x] !== 'goal') {
      reasonsVi.push(`Robot hiện đang ở ô (${x}, ${y}) và chưa đi đến ô đích.`);
    }
  }

  if (winCondition.collectedItems !== undefined) {
    const itemReason = checkCollectedItems(finalWorld, winCondition.collectedItems);
    if (itemReason) {
      reasonsVi.push(itemReason);
    }
  }

  if (winCondition.unlockedGates !== undefined) {
    const gateReason = checkUnlockedGates(finalWorld, winCondition.unlockedGates);
    if (gateReason) {
      reasonsVi.push(gateReason);
    }
  }

  if (winCondition.expectedOutput !== undefined) {
    const expected = winCondition.expectedOutput;
    const matches =
      finalOutput.length === expected.length &&
      expected.every((line, idx) => finalOutput[idx] === line);
    if (!matches) {
      reasonsVi.push(
        `Kết quả in ra (print) chưa khớp với mong đợi (mong đợi ${expected.length} dòng, nhận được ${finalOutput.length} dòng).`
      );
    }
  }

  if (winCondition.expectedVariables !== undefined) {
    for (const [varName, expectedValue] of Object.entries(winCondition.expectedVariables)) {
      if (!Object.prototype.hasOwnProperty.call(finalGlobals, varName)) {
        reasonsVi.push(`Biến '${varName}' chưa được tạo.`);
        continue;
      }
      const actualValue = finalGlobals[varName];
      if (!pyValuesEqual(actualValue, expectedValue)) {
        reasonsVi.push(
          `Giá trị của biến '${varName}' chưa đúng (mong đợi ${formatPyValue(expectedValue)}, nhận được ${formatPyValue(actualValue)}).`
        );
      }
    }
  }

  if (winCondition.expectedCrates !== undefined) {
    if (!pyValuesEqual(finalWorld.crates, winCondition.expectedCrates)) {
      reasonsVi.push(
        `Danh sách kiện hàng chưa khớp với yêu cầu (${formatPyValue(winCondition.expectedCrates)}).`
      );
    }
  }

  if (winCondition.terminalCodes !== undefined) {
    for (const [terminalId, expectedCode] of Object.entries(winCondition.terminalCodes)) {
      const terminal = finalWorld.terminals.find((t) => t.id === terminalId);
      if (
        !terminal ||
        terminal.receivedCode === undefined ||
        !pyValuesEqual(terminal.receivedCode, expectedCode)
      ) {
        reasonsVi.push(
          `Trạm dữ liệu '${terminalId}' chưa nhận đúng mã yêu cầu (${formatPyValue(expectedCode)}).`
        );
      }
    }
  }

  return reasonsVi;
}

/**
 * Evaluates a user's Python submission and execution trace against a level's
 * win conditions, returning pass/fail status, 0-3 stars, and beginner-friendly
 * Vietnamese feedback.
 */
export function evaluateLevel(
  level: LevelSpec,
  source: string,
  execution: ExecutionResult,
  usedHints: boolean
): EvaluationResult {
  const effectiveLines = countEffectiveLines(source);
  const stepCount = execution.steps.length;

  if (effectiveLines === 0) {
    return {
      passed: false,
      stars: 0,
      reasonsVi: [
        'Bạn chưa viết lệnh nào. Hãy nhập mã Python để bắt đầu giải màn chơi nhé!',
      ],
      effectiveLines: 0,
      stepCount,
    };
  }

  if (execution.error) {
    return {
      passed: false,
      stars: 0,
      reasonsVi: [execution.error.messageVi],
      effectiveLines,
      stepCount,
    };
  }

  const lastStep = execution.steps[execution.steps.length - 1];
  const finalWorld = lastStep ? lastStep.worldState : level.initialWorld;
  const finalOutput = lastStep ? lastStep.output : [];
  const finalGlobals = lastStep ? lastStep.variables.global : {};

  const reasonsVi = collectWinConditionFailures(
    level.winCondition,
    finalWorld,
    finalOutput,
    finalGlobals
  );

  if (reasonsVi.length > 0) {
    return {
      passed: false,
      stars: 0,
      reasonsVi,
      effectiveLines,
      stepCount,
    };
  }

  let stars = 3;
  if (usedHints) {
    stars -= 1;
  }
  if (
    effectiveLines > level.starThresholds.parLines ||
    stepCount > level.starThresholds.maxSteps
  ) {
    stars -= 1;
  }

  return {
    passed: true,
    stars: Math.max(1, stars) as 1 | 2 | 3,
    reasonsVi: [],
    effectiveLines,
    stepCount,
  };
}
