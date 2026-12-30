import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso } from '../isoMath';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  ShadedCube,
  getTypeStyle,
  truncateText,
} from './labShared';

export interface LoopSceneArgs {
  step: TraceStep | null;
  allSteps?: TraceStep[];
  vars: LabVarEntry[];
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

type LoopVisualMode = 'for-garden' | 'while-battery' | 'conveyor-control';

function resolveLoopInfo(step: TraceStep | null, allSteps?: TraceStep[]) {
  if (!step) return undefined;
  if (step.loopInfo) return step.loopInfo;
  if (allSteps && allSteps.length > 0) {
    for (let i = Math.min(step.stepIndex, allSteps.length - 1); i >= 0; i -= 1) {
      if (allSteps[i].loopInfo) {
        return allSteps[i].loopInfo;
      }
    }
  }
  return undefined;
}

function detectLoopVisualMode(
  step: TraceStep | null,
  allSteps?: TraceStep[],
  loopLabel?: string
): LoopVisualMode {
  if (loopLabel?.startsWith('while')) {
    return 'while-battery';
  }
  const stepsToScan = allSteps && allSteps.length > 0 ? allSteps : step ? [step] : [];
  const hasControlFlow = stepsToScan.some(
    (s) =>
      s.event === 'loop' &&
      (s.explanationVi.includes('continue') || s.explanationVi.includes('break'))
  );
  if (hasControlFlow) {
    return 'conveyor-control';
  }
  return 'for-garden';
}

function pickLoopRunnerVar(
  vars: LabVarEntry[],
  loopLabel?: string
): LabVarEntry | null {
  if (vars.length === 0) return null;
  if (loopLabel) {
    const forMatch = /^for\s+([a-zA-Z_]\w*)\s+in/.exec(loopLabel);
    if (forMatch) {
      const found = vars.find((v) => v.name === forMatch[1]);
      if (found) return found;
    }
    for (const v of vars) {
      const pattern = new RegExp(`\\b${v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (pattern.test(loopLabel)) return v;
    }
  }
  return vars[0];
}

/**
 * Renders 3 context-matched 2.5D Isometric loop models:
 * 1. `for-garden`: 2.5D garden beds blooming along an isometric row (why `for` replaces repetitive lines).
 * 2. `while-battery`: 2.5D charging station with rising battery tower + live condition beacon (why `while` stops on condition).
 * 3. `conveyor-control`: 2.5D inspection conveyor with amber skipped crates (`continue`) and rose emergency barrier (`break`).
 */
export function renderLoopScene({
  step,
  allSteps,
  vars,
  changedSet,
  helpers,
}: LoopSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const loopInfo = resolveLoopInfo(step, allSteps);
  const mode = detectLoopVisualMode(step, allSteps, loopInfo?.label);
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const runnerVar = pickLoopRunnerVar(vars, loopInfo?.label);
  const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);

  const badgeText = loopInfo
    ? total !== undefined
      ? `${iteration}/${total}`
      : `Lần ${iteration}`
    : 'Chờ';

  // Shared top loop header pill
  const renderLoopHeader = (subtitle: string) =>
    loopInfo ? (
      <g transform="translate(320, 44)">
        <rect
          x={-Math.max(108, loopInfo.label.length * 4.2 + 40)}
          y={-14}
          width={Math.max(216, loopInfo.label.length * 8.4 + 80)}
          height={28}
          rx={14}
          fill="var(--bg-elevated)"
          stroke="var(--accent-blue)"
          strokeWidth={1.5}
        />
        <text
          x={0}
          y={4}
          textAnchor="middle"
          fill="var(--text-ink)"
          fontSize="11.5"
          fontWeight="700"
          className="font-mono"
        >
          {`${truncateText(loopInfo.label, 24)} • ${badgeText}`}
        </text>
        <text
          x={0}
          y={28}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10.5"
          fontWeight="600"
        >
          {subtitle}
        </text>
      </g>
    ) : null;

  // Shared bottom/side 2.5D variable shelf for accumulators (da_tuoi, lan_sac, dat_chuan, tong...)
  const renderStateShelf = () =>
    stateVars.length > 0 ? (
      <g data-testid="loop-var-shelf">
        {stateVars.map((v, idx) => {
          const style = getTypeStyle(v.value);
          const valText = formatPyValue(v.value);
          const isChanged = changedSet.has(v.name);
          const spacing = 148;
          const sx = 320 - ((stateVars.length - 1) * spacing) / 2 + idx * spacing;
          const sy = 312;
          return (
            <g
              key={v.name}
              data-testid={`loop-var-cube-${v.name}`}
              transform={`translate(${sx}, ${sy})`}
              {...interactiveProps({
                id: `loop-state-${v.name}`,
                title: `Biến ${v.name}`,
                badge: style.typeName,
                badgeTone: style.badgeTone,
                valueText: valText,
                detail: `Biến '${v.name}' đang mang giá trị ${valText} và được cập nhật qua từng lượt lặp.`,
              })}
            >
              <ShadedCube
                cx={-42}
                cy={-2}
                w={30}
                h={15}
                depth={16}
                fill={style.fill}
                stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
                strokeWidth={isChanged ? 1.8 : 1}
                glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
              />
              <rect
                x={-18}
                y={-15}
                width={86}
                height={30}
                rx={10}
                fill="var(--bg-elevated)"
                stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                strokeWidth={isChanged ? 1.6 : 1}
              />
              <text
                x={25}
                y={-3}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                className="font-mono"
                fill="var(--text-muted)"
              >
                {truncateText(v.name, 11)}
              </text>
              <text
                x={25}
                y={10}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {truncateText(valText, 10)}
              </text>
            </g>
          );
        })}
      </g>
    ) : null;

  // ── MODE 2: `while` Battery Charging Station 2.5D ──
  if (mode === 'while-battery') {
    const numVal = typeof runnerVar?.value === 'number' ? runnerVar.value : 0;
    const condMatch = /<\s*(\d+(?:\.\d+)?)|<=\s*(\d+(?:\.\d+)?)/.exec(loopInfo?.label ?? '');
    const targetMax = condMatch ? Number(condMatch[1] ?? condMatch[2]) : 100;
    const ratio = targetMax > 0 ? Math.min(1, Math.max(0, numVal / targetMax)) : 0;
    const fillHeight = Math.max(8, Math.round(ratio * 78));
    const isFull = step?.conditionEval?.result === false || ratio >= 1;
    const barColor = isFull ? 'var(--accent-emerald)' : 'var(--accent-blue)';
    const condText = step?.conditionEval
      ? `${step.conditionEval.expr} → ${step.conditionEval.result ? 'Đúng ✓' : 'Sai (Dừng)'}`
      : loopInfo?.label ?? 'while';

    return (
      <g data-testid="loop-scene-root" data-loop-mode="while-battery">
        {renderLoopHeader('Trạm sạc năng lượng — lặp chừng nào điều kiện còn Đúng')}

        {/* Isometric Charging Station Platform */}
        <g transform="translate(270, 224)">
          <ellipse cx={0} cy={22} rx={86} ry={24} fill="rgba(15,23,42,0.09)" />
          <ShadedCube
            cx={0}
            cy={0}
            w={146}
            h={73}
            depth={16}
            fill="var(--iso-top)"
            stroke={barColor}
            strokeWidth={1.4}
          />

          {/* Outer glass battery shell (height 84) */}
          <ShadedCube
            cx={0}
            cy={-84}
            w={72}
            h={36}
            depth={84}
            fill="var(--bg-subtle)"
            stroke="var(--border-strong)"
            strokeWidth={1.2}
            highlightTop={false}
          />

          {/* Dynamic 2.5D rising energy core */}
          {runnerVar && (
            <g
              data-testid="loop-runner-var"
              {...interactiveProps({
                id: `loop-runner-${runnerVar.name}`,
                title: `Trụ năng lượng: ${runnerVar.name}`,
                badge: `${numVal}/${targetMax}`,
                badgeTone: isFull ? 'emerald' : 'blue',
                valueText: formatPyValue(runnerVar.value),
                detail: isFull
                  ? `Đã đạt mục tiêu (${numVal} ≥ ${targetMax}) — điều kiện while trở thành Sai và dừng sạc!`
                  : `Đang sạc: ${runnerVar.name} = ${numVal} (còn nhỏ hơn ${targetMax} nên tiếp tục lặp).`,
              })}
            >
              <ShadedCube
                cx={0}
                cy={-fillHeight}
                w={64}
                h={32}
                depth={fillHeight}
                fill={barColor}
                stroke="rgba(255,255,255,0.55)"
                strokeWidth={1.3}
                glowFilter={`url(#${softGlowId})`}
              />
              {/* Floating value plaque above battery */}
              <rect
                x={-48}
                y={-118}
                width={96}
                height={24}
                rx={12}
                fill="var(--bg-elevated)"
                stroke={barColor}
                strokeWidth={1.8}
              />
              <text
                x={0}
                y={-102}
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {`${runnerVar.name} = ${numVal}`}
              </text>
            </g>
          )}
        </g>

        {/* Condition Sensor Tower on the right */}
        <g transform="translate(468, 194)">
          <ShadedCube
            cx={0}
            cy={18}
            w={88}
            h={44}
            depth={14}
            fill="var(--iso-top)"
            stroke="var(--border-subtle)"
          />
          <circle
            cx={0}
            cy={-22}
            r={16}
            fill={isFull ? 'var(--accent-emerald)' : 'var(--accent-amber)'}
            stroke="var(--bg-elevated)"
            strokeWidth={2.5}
            filter={`url(#${glowId})`}
          />
          <text
            x={0}
            y={-18}
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#ffffff"
          >
            {isFull ? '✓' : '⚡'}
          </text>
          <rect
            x={-72}
            y={-64}
            width={144}
            height={24}
            rx={12}
            fill="var(--bg-elevated)"
            stroke={isFull ? 'var(--accent-emerald)' : 'var(--accent-amber)'}
            strokeWidth={1.4}
          />
          <text
            x={0}
            y={-48}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            className="font-mono"
            fill="var(--text-ink)"
          >
            {truncateText(condText, 20)}
          </text>
          <text
            x={0}
            y={56}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="var(--text-muted)"
          >
            {isFull ? 'Điều kiện Sai → Dừng!' : `Nhịp sạc #${iteration}`}
          </text>
        </g>

        {renderStateShelf()}
      </g>
    );
  }

  // ── MODE 1 (`for-garden`) & MODE 3 (`conveyor-control`) share a clean 2:1 Isometric Linear Belt ──
  const slotCount = Math.min(Math.max(total ?? 5, 4), 7);
  const currentSlotIdx = iteration > 0 ? Math.min(iteration - 1, slotCount - 1) : -1;

  // Analyze skipped (`continue`) and stopped (`break`) slots up to current step
  const skippedSlots = new Set<number>();
  let breakSlotIdx: number | null = null;

  if (mode === 'conveyor-control' && step && allSteps) {
    let lastIter = 0;
    const upto = allSteps.slice(0, Math.min(step.stepIndex + 1, allSteps.length));
    for (const s of upto) {
      if (s.loopInfo) lastIter = s.loopInfo.iteration;
      if (s.event === 'loop' && s.explanationVi.includes('continue') && lastIter > 0) {
        skippedSlots.add(lastIter - 1);
      }
      if (s.event === 'loop' && s.explanationVi.includes('break') && lastIter > 0) {
        breakSlotIdx = lastIter - 1;
      }
    }
  }

  // Project linear row along isometric X-axis, centered cleanly at (320, 186)
  const stepX = slotCount >= 6 ? 1.12 : 1.24;
  const midIso = projectIso(((slotCount - 1) * stepX) / 2, 0, 0);
  const originX = 320 - midIso.sx;
  const originY = 186 - midIso.sy;

  const slotPositions = Array.from({ length: slotCount }, (_, idx) => {
    const p = projectIso(idx * stepX, 0, 0);
    return { sx: originX + p.sx, sy: originY + p.sy };
  });

  const runnerPos =
    currentSlotIdx >= 0 ? slotPositions[currentSlotIdx] : slotPositions[0];

  return (
    <g data-testid="loop-scene-root" data-loop-mode={mode}>
      {renderLoopHeader(
        mode === 'conveyor-control'
          ? 'Băng chuyền kiểm định — bỏ qua lỗi (continue) & dừng khẩn cấp (break)'
          : 'Luống cây tự động — 1 vòng lặp for xử lý lần lượt từng ô'
      )}

      {/* Isometric Linear Track Tiles (Garden Beds or Conveyor Belt) */}
      {slotPositions.map((pt, idx) => {
        const isCurrent = idx === currentSlotIdx;
        const isSkipped = skippedSlots.has(idx);
        const isBreak = breakSlotIdx === idx;
        const isBlockedAfterBreak = breakSlotIdx !== null && idx > breakSlotIdx;
        const isDone =
          !isSkipped &&
          !isBreak &&
          !isBlockedAfterBreak &&
          currentSlotIdx >= 0 &&
          idx < currentSlotIdx;

        const tileTop = isBreak
          ? 'var(--accent-rose-soft)'
          : isSkipped
            ? 'var(--accent-amber-soft)'
            : isCurrent
              ? 'var(--accent-blue-soft)'
              : isDone
                ? 'var(--accent-emerald-soft)'
                : 'var(--iso-top)';

        const tileStroke = isBreak
          ? 'var(--accent-rose)'
          : isSkipped
            ? 'var(--accent-amber)'
            : isCurrent
              ? 'var(--accent-blue)'
              : isDone
                ? 'var(--accent-emerald)'
                : 'var(--border-subtle)';

        const slab = isoCubeFaces(pt.sx, pt.sy, 62, 31, 12);

        const tip: IsoTooltipInfo = {
          id: `loop-slot-${idx}`,
          title:
            mode === 'conveyor-control'
              ? `Kiện hàng #${idx + 1}`
              : `Luống cây #${idx + 1}`,
          badge: isBreak
            ? 'Dừng (break)'
            : isSkipped
              ? 'Bỏ qua (continue)'
              : isCurrent
                ? 'Đang xử lý'
                : isDone
                  ? 'Hoàn tất'
                  : isBlockedAfterBreak
                    ? 'Bị chặn'
                    : 'Chờ',
          badgeTone: isBreak
            ? 'rose'
            : isSkipped
              ? 'amber'
              : isCurrent
                ? 'blue'
                : isDone
                  ? 'emerald'
                  : 'slate',
          detail: isBreak
            ? 'Gặp lệnh break — rào chắn bật lên, dừng toàn bộ vòng lặp ngay tại ô này!'
            : isSkipped
              ? 'Gặp lệnh continue — bỏ qua ô này và chuyển thẳng sang ô kế tiếp.'
              : isBlockedAfterBreak
                ? 'Không bao giờ được chạy tới vì vòng lặp đã thoát sớm bằng break.'
                : `Lượt thứ ${idx + 1} trên tổng ${slotCount} lượt.`,
        };

        return (
          <g
            key={`slot-${idx}`}
            data-testid={`loop-slot-${idx}`}
            data-state={
              isBreak
                ? 'break'
                : isSkipped
                  ? 'continue'
                  : isBlockedAfterBreak
                    ? 'blocked'
                    : isCurrent
                      ? 'active'
                      : isDone
                        ? 'done'
                        : 'pending'
            }
            opacity={isBlockedAfterBreak ? 0.35 : 1}
            {...interactiveProps(tip)}
          >
            <polygon
              points={slab.top}
              fill={tileTop}
              stroke={tileStroke}
              strokeWidth={isCurrent || isBreak || isSkipped ? 1.8 : 1}
            />
            <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
            <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />

            {/* Context 2.5D Object on the tile */}
            {mode === 'for-garden' && (isDone || isCurrent) && (
              <ShadedCube
                cx={pt.sx}
                cy={pt.sy - 14}
                w={22}
                h={11}
                depth={isDone ? 18 : 11}
                fill="var(--accent-emerald)"
                stroke="#ffffff"
                strokeWidth={1.1}
                glowFilter={isCurrent ? `url(#${softGlowId})` : undefined}
              />
            )}

            {mode === 'conveyor-control' && !isBreak && (
              <ShadedCube
                cx={pt.sx + (isSkipped ? -10 : 0)}
                cy={pt.sy - (isSkipped ? 26 : 12)}
                w={26}
                h={13}
                depth={16}
                fill={
                  isSkipped
                    ? 'var(--accent-amber)'
                    : isDone
                      ? 'var(--accent-emerald)'
                      : isCurrent
                        ? 'var(--accent-blue)'
                        : 'var(--iso-wall-top)'
                }
                stroke="#ffffff"
                strokeWidth={1.1}
              />
            )}

            {/* Emergency 2.5D Barrier for `break` */}
            {isBreak && (
              <g>
                <ShadedCube
                  cx={pt.sx}
                  cy={pt.sy - 20}
                  w={36}
                  h={18}
                  depth={26}
                  fill="var(--accent-rose)"
                  stroke="#ffffff"
                  strokeWidth={1.4}
                  glowFilter={`url(#${glowId})`}
                />
                <text
                  x={pt.sx}
                  y={pt.sy - 36}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="var(--accent-rose)"
                >
                  break!
                </text>
              </g>
            )}

            {isSkipped && (
              <text
                x={pt.sx - 10}
                y={pt.sy - 42}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="800"
                fill="var(--accent-amber)"
              >
                continue ↷
              </text>
            )}

            {/* Slot index number below tile */}
            <text
              x={pt.sx - 4}
              y={pt.sy + 34}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              className="font-mono"
              fill={isCurrent ? 'var(--accent-blue)' : 'var(--text-muted)'}
            >
              #{idx + 1}
            </text>
          </g>
        );
      })}

      {/* Travelling 2.5D Loop Runner Variable Cube gliding above active slot */}
      {runnerVar && currentSlotIdx >= 0 && (() => {
        const style = getTypeStyle(runnerVar.value);
        const valText = formatPyValue(runnerVar.value);
        return (
          <g
            data-testid="loop-runner-var"
            {...interactiveProps({
              id: `loop-runner-${runnerVar.name}`,
              title: `Biến chạy ${runnerVar.name}`,
              badge: style.typeName,
              badgeTone: style.badgeTone,
              valueText: valText,
              detail: `Biến lặp '${runnerVar.name} = ${valText}' đang đứng tại ô #${currentSlotIdx + 1}.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${runnerPos.sx}px, ${runnerPos.sy - 48}px)`,
              transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect
              x={-38}
              y={-14}
              width={76}
              height={22}
              rx={11}
              fill="var(--bg-elevated)"
              stroke="var(--accent-blue)"
              strokeWidth={1.6}
            />
            <text
              x={0}
              y={0.5}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="800"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {truncateText(`${runnerVar.name}=${valText}`, 11)}
            </text>
          </g>
        );
      })()}

      {renderStateShelf()}
    </g>
  );
}
