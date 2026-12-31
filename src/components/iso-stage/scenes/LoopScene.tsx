import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { LoopVisualMode } from '@/types/content';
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
  visualMode?: LoopVisualMode;
  helpers: LabSceneHelpers;
}

/** Strict time-travel slice: never inspect steps after the current stepIndex. */
function getPastSteps(step: TraceStep | null, allSteps?: TraceStep[]): TraceStep[] {
  if (!step) return [];
  if (!allSteps || allSteps.length === 0) return [step];
  const end = Math.min(step.stepIndex + 1, allSteps.length);
  return allSteps.slice(0, Math.max(1, end));
}

function getLatestLoopInfo(pastSteps: TraceStep[]): TraceStep['loopInfo'] | undefined {
  for (let i = pastSteps.length - 1; i >= 0; i -= 1) {
    if (pastSteps[i].loopInfo) return pastSteps[i].loopInfo;
  }
  return undefined;
}

function isIncreasingWhile(label?: string): boolean {
  if (!label || !label.startsWith('while')) return false;
  return /<\s*\d|<=/.test(label);
}

function resolveVisualMode(
  requested: LoopVisualMode | undefined,
  pastSteps: TraceStep[]
): LoopVisualMode {
  if (!requested || requested === 'loop-fallback') return 'loop-fallback';

  const loopSteps = pastSteps.filter((s) => s.loopInfo);
  if (loopSteps.length === 0) return requested;

  const latest = loopSteps[loopSteps.length - 1].loopInfo!;
  const maxDepth = Math.max(...loopSteps.map((s) => s.loopInfo?.depth ?? 1));
  const kinds = new Set(
    loopSteps
      .map((s) => s.loopInfo?.kind)
      .filter((k): k is 'for' | 'while' => k === 'for' || k === 'while')
  );
  const inferKind = (info: NonNullable<TraceStep['loopInfo']>): 'for' | 'while' | undefined => {
    if (info.kind) return info.kind;
    if (info.label.startsWith('for ')) return 'for';
    if (info.label.startsWith('while ')) return 'while';
    return undefined;
  };
  const latestKind = inferKind(latest);

  switch (requested) {
    case 'tea-cups':
    case 'tea-orders':
      if (maxDepth > 1 || latestKind === 'while' || kinds.has('while')) {
        return 'loop-fallback';
      }
      return requested;
    case 'tea-pearls':
      if (maxDepth > 1 || latestKind === 'for' || kinds.has('for')) {
        return 'loop-fallback';
      }
      if (latestKind === 'while' && !isIncreasingWhile(latest.label)) {
        return 'loop-fallback';
      }
      return 'tea-pearls';
    case 'tea-tray': {
      // Allow before inner loop starts as long as outer is `for`
      const outerSteps = loopSteps.filter((s) => (s.loopInfo?.depth ?? 1) === 1);
      const latestOuter = outerSteps[outerSteps.length - 1]?.loopInfo;
      if (latestOuter && inferKind(latestOuter) === 'while' && maxDepth === 1) {
        return 'loop-fallback';
      }
      if (maxDepth > 2) return 'loop-fallback';
      return 'tea-tray';
    }
  }
}

function pickLoopRunnerVar(
  vars: LabVarEntry[],
  loopInfo?: TraceStep['loopInfo']
): LabVarEntry | null {
  if (vars.length === 0) return null;
  if (loopInfo?.varName) {
    const exact = vars.find((v) => v.name === loopInfo.varName);
    if (exact) return exact;
  }
  const label = loopInfo?.label;
  if (label) {
    const forMatch = /^for\s+([a-zA-Z_]\w*)\s+in/.exec(label);
    if (forMatch) {
      const found = vars.find((v) => v.name === forMatch[1]);
      if (found) return found;
    }
    for (const v of vars) {
      const pattern = new RegExp(`\\b${v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (pattern.test(label)) return v;
    }
  }
  return vars[0];
}

function extractNumericTarget(label?: string): number {
  if (!label) return 3;
  const match = /<=?\s*(\d+(?:\.\d+)?)/.exec(label);
  const parsed = match ? Number(match[1]) : 3;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
}

function readLoopAction(s: TraceStep): 'iter' | 'continue' | 'break' | 'exit' | undefined {
  if (s.loopInfo?.action) return s.loopInfo.action;
  if (s.event === 'loop') {
    if (s.explanationVi.includes('continue')) return 'continue';
    if (s.explanationVi.includes('break')) return 'break';
  }
  return undefined;
}

/**
 * Renders 5 context-matched 2.5D Isometric Tea Shop loop models:
 * 1. `tea-cups` (B.1): Row of milk-tea cups for `for` + `range` strip with excluded stop struck through.
 * 2. `tea-pearls` (B.2): Large cup with pearl scoops & graduated marks for increasing `while`.
 * 3. `tea-orders` (B.3): Counter order tickets with `continue` (↷ Bỏ qua) and `break` (■ Dừng hẳn).
 * 4. `tea-tray` (B.4): Nested tray of cups × pearl slots for `for` + `while`.
 * 5. `loop-fallback`: Clean general-purpose loop counter & condition readout for custom/edited code.
 */
export function renderLoopScene({
  step,
  allSteps,
  vars,
  changedSet,
  visualMode,
  helpers,
}: LoopSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const pastSteps = getPastSteps(step, allSteps);
  const resolvedMode = resolveVisualMode(visualMode, pastSteps);
  const loopInfo = getLatestLoopInfo(pastSteps);
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const runnerVar = pickLoopRunnerVar(vars, loopInfo);
  const currentAction = step ? readLoopAction(step) : undefined;

  const badgeText = loopInfo
    ? total !== undefined
      ? `${iteration}/${total}`
      : `Lượt ${iteration}`
    : 'Chờ';

  const renderRangeStrip = (activeItem: string | number | undefined) => {
    if (!loopInfo?.items || loopInfo.items.length === 0) return null;
    const shown = loopInfo.items.slice(0, 7);
    const hasStop = loopInfo.rangeStop !== undefined;
    const pillCount = shown.length + (hasStop ? 1 : 0);
    const spacing = 36;
    const width = Math.max(150, pillCount * spacing + (hasStop ? 70 : 28));
    const startX = -width / 2 + 24;

    return (
      <g data-testid="loop-range-strip" transform="translate(320, 78)">
        <rect
          x={-width / 2}
          y={-13}
          width={width}
          height={26}
          rx={13}
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth={1.2}
        />
        {shown.map((val, idx) => {
          const valStr = formatPyValue(val);
          const isCurrent = activeItem !== undefined && String(activeItem) === valStr;
          const isDone = idx + 1 < iteration;
          const cx = startX + idx * spacing;
          return (
            <g key={`rng-${idx}`} transform={`translate(${cx}, 0)`}>
              <rect
                x={-13}
                y={-9.5}
                width={26}
                height={19}
                rx={6}
                fill={
                  isCurrent
                    ? 'var(--accent-blue)'
                    : isDone
                      ? 'var(--accent-emerald-soft)'
                      : 'var(--bg-subtle)'
                }
              />
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="800"
                className="font-mono"
                fill={
                  isCurrent
                    ? '#ffffff'
                    : isDone
                      ? 'var(--accent-emerald)'
                      : 'var(--text-ink)'
                }
              >
                {truncateText(valStr, 3)}
              </text>
            </g>
          );
        })}
        {hasStop && (
          <g transform={`translate(${startX + shown.length * spacing + 22}, 0)`}>
            <line
              x1={-16}
              y1={0}
              x2={-4}
              y2={0}
              stroke="var(--accent-rose)"
              strokeWidth={1.5}
              strokeDasharray="2 2"
            />
            <text
              x={14}
              y={4}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              className="font-mono"
              fill="var(--accent-rose)"
              textDecoration="line-through"
            >
              {`${loopInfo.rangeStop}`}
            </text>
            <text
              x={14}
              y={22}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="700"
              fill="var(--accent-rose)"
            >
              {`dừng trước ${loopInfo.rangeStop}`}
            </text>
          </g>
        )}
      </g>
    );
  };

  const renderLoopHeader = (subtitle: string, showLoopBack = true) => {
    const labelLen = Math.min(loopInfo?.label.length ?? 12, 26);
    const halfW = Math.max(118, labelLen * 4 + 44);
    return (
      <g transform="translate(320, 38)">
        <rect
          x={-halfW}
          y={-14}
          width={halfW * 2}
          height={28}
          rx={14}
          fill="var(--bg-elevated)"
          stroke={
            currentAction === 'break'
              ? 'var(--accent-rose)'
              : currentAction === 'continue'
                ? 'var(--accent-amber)'
                : currentAction === 'exit'
                  ? 'var(--accent-emerald)'
                  : 'var(--accent-blue)'
          }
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
          {loopInfo ? `${truncateText(loopInfo.label, 26)} • ${badgeText}` : 'Sẵn sàng lặp'}
        </text>
        {showLoopBack && loopInfo && currentAction !== 'break' && currentAction !== 'exit' && (
          <text
            x={halfW + 12}
            y={4}
            textAnchor="start"
            fontSize="10"
            fontWeight="700"
            fill="var(--accent-blue)"
          >
            ↺ quay lại đầu
          </text>
        )}
        <text
          x={0}
          y={25}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10"
          fontWeight="600"
        >
          {subtitle}
        </text>
      </g>
    );
  };

  const renderStateShelf = (shelfVars: LabVarEntry[]) =>
    shelfVars.length > 0 ? (
      <g data-testid="loop-var-shelf">
        {shelfVars.map((v, idx) => {
          const style = getTypeStyle(v.value);
          const valText = formatPyValue(v.value);
          const isChanged = changedSet.has(v.name);
          const spacing = shelfVars.length >= 4 ? 132 : 148;
          const sx = 320 - ((shelfVars.length - 1) * spacing) / 2 + idx * spacing;
          const sy = 318;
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
                detail: `Biến '${v.name}' đang mang giá trị ${valText} và cập nhật qua từng lượt lặp.`,
              })}
            >
              <ShadedCube
                cx={-40}
                cy={-2}
                w={26}
                h={13}
                depth={14}
                fill={style.fill}
                stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
                strokeWidth={isChanged ? 1.8 : 1}
                glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
              />
              <rect
                x={-18}
                y={-15}
                width={80}
                height={30}
                rx={10}
                fill="var(--bg-elevated)"
                stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                strokeWidth={isChanged ? 1.6 : 1}
              />
              <text
                x={22}
                y={-3}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                className="font-mono"
                fill="var(--text-muted)"
              >
                {truncateText(v.name, 10)}
              </text>
              <text
                x={22}
                y={10}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {truncateText(valText, 9)}
              </text>
            </g>
          );
        })}
      </g>
    ) : null;

  // ── MODE 5: FALLBACK (custom/edited code that diverges from the Tea Shop scenario) ──
  if (resolvedMode === 'loop-fallback') {
    const condEval = step?.conditionEval;
    const isStopped = currentAction === 'break' || currentAction === 'exit' || condEval?.result === false;
    const statusColor =
      currentAction === 'break'
        ? 'var(--accent-rose)'
        : currentAction === 'continue'
          ? 'var(--accent-amber)'
          : isStopped
            ? 'var(--accent-emerald)'
            : 'var(--accent-blue)';
    const statusLabel =
      currentAction === 'break'
        ? '■ Dừng hẳn (break)'
        : currentAction === 'continue'
          ? '↷ Bỏ qua (continue)'
          : isStopped
            ? '✓ Đã kết thúc'
            : '▶ Đang lặp';

    return (
      <g data-testid="loop-scene-root" data-loop-mode="loop-fallback">
        {renderLoopHeader('Bộ đếm vòng lặp tổng quát — theo dõi điều kiện và biến trực tiếp', false)}

        <g transform="translate(320, 186)">
          <ellipse cx={0} cy={38} rx={124} ry={28} fill="rgba(15,23,42,0.08)" />
          <ShadedCube
            cx={0}
            cy={12}
            w={208}
            h={90}
            depth={18}
            fill="var(--iso-top)"
            stroke={statusColor}
            strokeWidth={1.6}
          />

          {/* Loop iteration counter disc */}
          <g
            data-testid="loop-runner-var"
            transform="translate(-44, -22)"
            {...interactiveProps({
              id: 'loop-fallback-counter',
              title: 'Bộ đếm lượt lặp',
              badge: statusLabel,
              badgeTone:
                currentAction === 'break'
                  ? 'rose'
                  : currentAction === 'continue'
                    ? 'amber'
                    : isStopped
                      ? 'emerald'
                      : 'blue',
              valueText: badgeText,
              detail: loopInfo
                ? `Vòng '${loopInfo.label}' đang ở ${badgeText}.`
                : 'Chưa bước vào vòng lặp.',
            })}
          >
            <circle
              cx={0}
              cy={0}
              r={32}
              fill="var(--bg-elevated)"
              stroke={statusColor}
              strokeWidth={3}
              filter={currentAction === 'iter' ? `url(#${softGlowId})` : undefined}
            />
            <text
              x={0}
              y={-5}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              LƯỢT
            </text>
            <text
              x={0}
              y={12}
              textAnchor="middle"
              fontSize="16"
              fontWeight="800"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {total !== undefined ? `${iteration}/${total}` : `${iteration}`}
            </text>
          </g>

          {/* Status & live condition pill */}
          <g transform="translate(56, -24)">
            <rect
              x={-68}
              y={-22}
              width={136}
              height={46}
              rx={12}
              fill="var(--bg-elevated)"
              stroke={statusColor}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={-4}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="800"
              fill={statusColor}
            >
              {statusLabel}
            </text>
            <text
              x={0}
              y={14}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {condEval
                ? truncateText(`${condEval.expr} → ${condEval.result ? 'Đúng' : 'Sai'}`, 20)
                : runnerVar
                  ? truncateText(`${runnerVar.name} = ${formatPyValue(runnerVar.value)}`, 18)
                  : 'Chờ điều kiện'}
            </text>
          </g>

          {/* Loop-back curved arrow hint when still looping */}
          {!isStopped && (
            <path
              d="M -44 -56 C -10 -78, 36 -78, 56 -50"
              fill="none"
              stroke="var(--accent-blue)"
              strokeWidth={1.8}
              strokeDasharray="4 3"
            />
          )}
        </g>

        {renderStateShelf(vars.slice(0, 4))}
      </g>
    );
  }

  // ── MODE 2: `tea-pearls` (B.2 — Múc trân châu theo điều kiện `while`) ──
  if (resolvedMode === 'tea-pearls') {
    const targetMax = Math.max(1, Math.min(8, Math.round(extractNumericTarget(loopInfo?.label))));
    const numVal = typeof runnerVar?.value === 'number' ? runnerVar.value : 0;
    const ratio = Math.min(1, Math.max(0, numVal / targetMax));
    const fillHeight = numVal > 0 ? Math.max(10, Math.round(ratio * 76)) : 0;
    const isLeq = /<=/.test(loopInfo?.label ?? '');
    const effectiveMax = isLeq ? targetMax + 1 : targetMax;
    const isFull = step?.conditionEval
      ? step.conditionEval.result === false
      : numVal >= effectiveMax;
    const cupColor = isFull ? 'var(--accent-emerald)' : 'var(--accent-blue)';
    const condExpr = step?.conditionEval?.expr ?? loopInfo?.label?.replace(/^while\s+/, '') ?? 'so_va < 3';
    const condResult = step?.conditionEval?.result;
    const condText =
      condResult !== undefined
        ? `${condExpr} → ${condResult ? 'Đúng ✓' : 'Sai ■'}`
        : `${numVal} < ${targetMax} → ${numVal < targetMax ? 'Đúng ✓' : 'Sai ■'}`;
    const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);

    return (
      <g data-testid="loop-scene-root" data-loop-mode="tea-pearls">
        {renderLoopHeader('Quầy múc trân châu — còn chưa đủ vạch thì còn múc tiếp', !isFull)}

        {/* Left: Pearl Jar */}
        <g transform="translate(152, 226)">
          <ellipse cx={0} cy={18} rx={42} ry={13} fill="rgba(15,23,42,0.08)" />
          <ShadedCube
            cx={0}
            cy={-28}
            w={54}
            h={27}
            depth={40}
            fill="var(--iso-wall-top)"
            stroke="var(--border-strong)"
            strokeWidth={1.1}
          />
          <circle cx={-8} cy={-26} r={4.5} fill="#334155" />
          <circle cx={6} cy={-24} r={4.5} fill="#1E293B" />
          <circle cx={0} cy={-32} r={4.5} fill="#475569" />
          <text
            x={0}
            y={38}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="var(--text-muted)"
          >
            Hũ trân châu
          </text>
        </g>

        {/* Center: Large Graduated Milk-Tea Cup */}
        <g transform="translate(298, 228)">
          <ellipse cx={0} cy={22} rx={78} ry={22} fill="rgba(15,23,42,0.09)" />
          <ShadedCube
            cx={0}
            cy={0}
            w={136}
            h={68}
            depth={14}
            fill="var(--iso-top)"
            stroke={cupColor}
            strokeWidth={1.4}
          />

          {/* Outer glass cup shell */}
          <ShadedCube
            cx={0}
            cy={-82}
            w={78}
            h={39}
            depth={82}
            fill="var(--bg-subtle)"
            stroke="var(--border-strong)"
            strokeWidth={1.2}
            highlightTop={false}
          />

          {/* Graduated mark lines up to targetMax */}
          {Array.from({ length: targetMax }, (_, idx) => {
            const level = idx + 1;
            const y = -Math.round((level / targetMax) * 76);
            const reached = numVal >= level;
            return (
              <g key={`mark-${level}`}>
                <line
                  x1={-46}
                  y1={y}
                  x2={-32}
                  y2={y}
                  stroke={reached ? 'var(--accent-emerald)' : 'var(--border-strong)'}
                  strokeWidth={level === targetMax ? 2.2 : 1.3}
                />
                <text
                  x={-52}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                  fill={reached ? 'var(--accent-emerald)' : 'var(--text-muted)'}
                >
                  {level}
                </text>
              </g>
            );
          })}

          {/* Dynamic pearl/tea stack inside cup */}
          {runnerVar && (
            <g
              data-testid="loop-runner-var"
              data-stopped={isFull ? 'true' : 'false'}
              {...interactiveProps({
                id: `loop-runner-${runnerVar.name}`,
                title: `Ly lớn: ${runnerVar.name}`,
                badge: `${numVal}/${targetMax} vá`,
                badgeTone: isFull ? 'emerald' : 'blue',
                valueText: formatPyValue(runnerVar.value),
                detail: isFull
                  ? `Đã đủ vạch (${numVal} ≥ ${targetMax}) — điều kiện while thành Sai và dừng múc!`
                  : `Đang ở vá ${numVal}/${targetMax} — điều kiện còn Đúng nên tiếp tục múc.`,
              })}
            >
              {fillHeight > 0 && (
                <ShadedCube
                  cx={0}
                  cy={-fillHeight}
                  w={68}
                  h={34}
                  depth={fillHeight}
                  fill={cupColor}
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth={1.3}
                  glowFilter={`url(#${softGlowId})`}
                />
              )}
              <rect
                x={-52}
                y={-122}
                width={104}
                height={24}
                rx={12}
                fill="var(--bg-elevated)"
                stroke={cupColor}
                strokeWidth={1.8}
              />
              <text
                x={0}
                y={-106}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {`${runnerVar.name} = ${numVal}`}
              </text>
            </g>
          )}

          {/* Ladle cue when actively scooping */}
          {!isFull && iteration > 0 && (
            <g
              style={{
                transform: 'translate(34px, -96px) rotate(-18deg)',
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <line x1={0} y1={0} x2={34} y2={-16} stroke="#92400E" strokeWidth={3.5} strokeLinecap="round" />
              <circle cx={-4} cy={3} r={7} fill="#334155" stroke="#FFFFFF" strokeWidth={1.2} />
            </g>
          )}
        </g>

        {/* Right: Condition Check Tower */}
        <g transform="translate(486, 198)">
          <ShadedCube
            cx={0}
            cy={18}
            w={92}
            h={46}
            depth={14}
            fill="var(--iso-top)"
            stroke="var(--border-subtle)"
          />
          <circle
            cx={0}
            cy={-22}
            r={16}
            fill={isFull ? 'var(--accent-rose)' : 'var(--accent-emerald)'}
            stroke="var(--bg-elevated)"
            strokeWidth={2.5}
            filter={`url(#${glowId})`}
          />
          <text x={0} y={-18} textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffffff">
            {isFull ? '■' : '▶'}
          </text>
          <rect
            x={-76}
            y={-64}
            width={152}
            height={25}
            rx={12}
            fill="var(--bg-elevated)"
            stroke={isFull ? 'var(--accent-rose)' : 'var(--accent-emerald)'}
            strokeWidth={1.5}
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
            {truncateText(condText, 22)}
          </text>
          <text
            x={0}
            y={54}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill={isFull ? 'var(--accent-rose)' : 'var(--text-muted)'}
          >
            {isFull ? 'Điều kiện Sai → Dừng hẳn' : `Còn múc tiếp (vá ${numVal + 1})`}
          </text>
        </g>

        {renderStateShelf(stateVars)}
      </g>
    );
  }

  // ── MODE 4: `tea-tray` (B.4 — Khay ly lồng `for` + `while`) ──
  if (resolvedMode === 'tea-tray') {
    let outerLabel = 'for ly in range(1, 4)';
    let outerTotal = 3;
    let outerIter = 0;
    let activeCupIdx = -1;
    let innerLabel = 'while so_va < 3';
    let innerCondEval: { expr: string; result: boolean } | undefined;
    let innerAction: 'iter' | 'continue' | 'break' | 'exit' | undefined;
    let inInnerBody = false;

    const MAX_CUPS = 4;
    const scoopsAssignPerCup = Array.from({ length: MAX_CUPS }, () => 0);
    const innerIterPerCup = Array.from({ length: MAX_CUPS }, () => 0);
    const cupDone = Array.from({ length: MAX_CUPS }, () => false);
    let sawAnyInnerAssign = false;

    for (const s of pastSteps) {
      const info = s.loopInfo;
      if (info) {
        const depth = info.depth ?? 1;
        if (depth === 1) {
          outerLabel = info.label;
          if (info.total !== undefined && info.total >= 1) {
            outerTotal = Math.min(Math.max(info.total, 2), MAX_CUPS);
          }
          if (info.action === 'exit' || info.action === 'break') {
            if (activeCupIdx >= 0 && activeCupIdx < MAX_CUPS) {
              cupDone[activeCupIdx] = true;
            }
            inInnerBody = false;
          } else {
            if (activeCupIdx >= 0 && activeCupIdx < MAX_CUPS) {
              cupDone[activeCupIdx] = true;
            }
            outerIter = info.iteration;
            activeCupIdx =
              info.iteration > 0
                ? Math.min(MAX_CUPS - 1, info.iteration - 1)
                : -1;
            inInnerBody = false;
            innerCondEval = undefined;
            innerAction = undefined;
          }
        } else if (depth >= 2) {
          innerLabel = info.label;
          innerAction = info.action;
          if (s.conditionEval) innerCondEval = s.conditionEval;
          if (info.action === 'iter') {
            inInnerBody = true;
            if (activeCupIdx >= 0 && activeCupIdx < MAX_CUPS) {
              innerIterPerCup[activeCupIdx] += 1;
            }
          } else if (info.action === 'exit' || info.action === 'break') {
            inInnerBody = false;
            if (activeCupIdx >= 0 && activeCupIdx < MAX_CUPS) {
              cupDone[activeCupIdx] = true;
            }
          } else if (info.action === 'continue') {
            inInnerBody = false;
          }
        }
      } else if (s.event === 'assign' && inInnerBody && activeCupIdx >= 0 && activeCupIdx < MAX_CUPS) {
        sawAnyInnerAssign = true;
        scoopsAssignPerCup[activeCupIdx] += 1;
      }
    }

    const cupCount = outerTotal;
    const targetScoops = Math.max(1, Math.min(6, Math.round(extractNumericTarget(innerLabel))));
    const scoopsPerCup = Array.from({ length: cupCount }, (_, i) =>
      sawAnyInnerAssign ? scoopsAssignPerCup[i] : innerIterPerCup[i]
    );
    const totalScoopsDone = scoopsPerCup.reduce((sum, n) => sum + n, 0);
    const totalScoopsTarget = cupCount * targetScoops;
    const allCupsDone =
      activeCupIdx >= cupCount - 1 &&
      activeCupIdx >= 0 &&
      cupDone[activeCupIdx];

    const innerStatusText = innerCondEval
      ? `${innerCondEval.expr} → ${innerCondEval.result ? 'Đúng ✓' : 'Sai (xong)'}`
      : innerAction === 'exit'
        ? 'Xong ly ✓'
        : innerAction === 'break'
          ? '■ Thoát vòng trong'
          : 'Chờ tới lượt ly';
    const innerToneColor =
      innerCondEval?.result === false || innerAction === 'exit'
        ? 'var(--accent-emerald)'
        : innerAction === 'break'
          ? 'var(--accent-rose)'
          : inInnerBody
            ? 'var(--accent-blue)'
            : 'var(--text-muted)';

    const spacing = cupCount >= 4 ? 116 : 148;
    const startX = 320 - ((cupCount - 1) * spacing) / 2;
    const trayTopW = cupCount * spacing + 56;
    const cupY = 212;
    const cupHeight = 64;
    const slotSpacing = Math.min(18, Math.floor(48 / targetScoops));
    const slotH = Math.max(8, slotSpacing - 4);

    return (
      <g data-testid="loop-scene-root" data-loop-mode="tea-tray">
        {/* 2-Level Nested Loop Header */}
        <g transform="translate(320, 28)">
          {/* Outer Loop Pill */}
          <rect
            x={-205}
            y={-13}
            width={410}
            height={26}
            rx={13}
            fill="var(--bg-elevated)"
            stroke={allCupsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
            strokeWidth={1.6}
          />
          <text
            x={-188}
            y={4}
            textAnchor="start"
            fontSize="9.5"
            fontWeight="800"
            fill={allCupsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
          >
            VÒNG NGOÀI
          </text>
          <text
            x={10}
            y={4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            className="font-mono"
            fill="var(--text-ink)"
          >
            {`${truncateText(outerLabel, 24)} • Ly ${outerIter}/${cupCount}`}
          </text>
          <text
            x={192}
            y={4}
            textAnchor="end"
            fontSize="10"
            fontWeight="800"
            fill={allCupsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
          >
            {allCupsDone ? '✓ Xong' : '▶ Đang chạy'}
          </text>

          {/* Inner Loop Pill + Total Scoops Badge */}
          <g transform="translate(0, 31)">
            <rect
              x={-205}
              y={-12}
              width={296}
              height={24}
              rx={12}
              fill="var(--bg-elevated)"
              stroke={innerToneColor}
              strokeWidth={1.3}
            />
            <text
              x={-190}
              y={3.5}
              textAnchor="start"
              fontSize="9.5"
              fontWeight="800"
              fill={innerToneColor}
            >
              ↳ VÒNG TRONG
            </text>
            <text
              x={-106}
              y={3.5}
              textAnchor="start"
              fontSize="10"
              fontWeight="700"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {truncateText(innerStatusText, 28)}
            </text>

            <rect
              x={101}
              y={-12}
              width={104}
              height={24}
              rx={12}
              fill={
                totalScoopsDone >= totalScoopsTarget
                  ? 'var(--accent-emerald-soft)'
                  : 'var(--accent-blue-soft)'
              }
              stroke={
                totalScoopsDone >= totalScoopsTarget
                  ? 'var(--accent-emerald)'
                  : 'var(--accent-blue)'
              }
              strokeWidth={1.2}
            />
            <text
              x={153}
              y={3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              className="font-mono"
              fill={
                totalScoopsDone >= totalScoopsTarget
                  ? 'var(--accent-emerald)'
                  : 'var(--accent-blue)'
              }
            >
              {`Tổng: ${totalScoopsDone}/${totalScoopsTarget}`}
            </text>
          </g>
        </g>

        {/* Isometric Serving Tray Base */}
        <g transform="translate(320, 224)">
          <ellipse cx={0} cy={30} rx={trayTopW * 0.52} ry={22} fill="rgba(15,23,42,0.08)" />
          <ShadedCube
            cx={0}
            cy={12}
            w={trayTopW}
            h={72}
            depth={14}
            fill="var(--iso-top)"
            stroke="var(--border-subtle)"
            strokeWidth={1.3}
          />
        </g>

        {Array.from({ length: cupCount }, (_, cupIdx) => {
          const cx = startX + cupIdx * spacing;
          const scoops = scoopsPerCup[cupIdx];
          const isDoneCup = cupDone[cupIdx];
          const isEmptyDone = isDoneCup && scoops === 0;
          const isActiveCup = cupIdx === activeCupIdx && !isDoneCup;
          const cupState = isDoneCup ? 'done' : isActiveCup ? 'active' : 'pending';
          const cupStroke = isEmptyDone
            ? 'var(--accent-amber)'
            : isDoneCup
              ? 'var(--accent-emerald)'
              : isActiveCup
                ? 'var(--accent-blue)'
                : 'var(--border-strong)';
          const cupFill = isEmptyDone
            ? 'var(--accent-amber-soft)'
            : isDoneCup
              ? 'var(--accent-emerald-soft)'
              : isActiveCup
                ? 'var(--accent-blue-soft)'
                : 'var(--bg-subtle)';
          const pillText = isEmptyDone
            ? `Ly ${cupIdx + 1} • 0/${targetScoops} (trống!)`
            : isDoneCup
              ? `Ly ${cupIdx + 1} ✓ • ${scoops}/${targetScoops} vá`
              : isActiveCup
                ? `▶ Ly ${cupIdx + 1} • ${scoops}/${targetScoops} vá`
                : `Ly ${cupIdx + 1} • Chờ`;

          return (
            <g
              key={`tray-cup-${cupIdx}`}
              data-testid={`loop-slot-${cupIdx}`}
              data-state={cupState}
              data-scoops={scoops}
              transform={`translate(${cx}, ${cupY})`}
              opacity={!isDoneCup && !isActiveCup ? 0.65 : 1}
              {...interactiveProps({
                id: `tray-cup-${cupIdx}`,
                title: `Ly trà sữa #${cupIdx + 1}`,
                badge: isEmptyDone
                  ? 'Bỏ sót (trống)'
                  : isDoneCup
                    ? 'Xong ✓'
                    : isActiveCup
                      ? 'Đang múc ▶'
                      : 'Chờ lượt',
                badgeTone: isEmptyDone
                  ? 'amber'
                  : isDoneCup
                    ? 'emerald'
                    : isActiveCup
                      ? 'blue'
                      : 'slate',
                valueText: `${scoops}/${targetScoops} vá`,
                detail: isEmptyDone
                  ? `Ly #${cupIdx + 1} không được múc vá nào — hãy kiểm tra xem biến đếm có được reset về 0 bên trong vòng for không!`
                  : isDoneCup
                    ? `Ly #${cupIdx + 1} đã hoàn tất với ${scoops}/${targetScoops} vá trân châu.`
                    : isActiveCup
                      ? `Vòng ngoài ở ly #${cupIdx + 1}, vòng trong đã múc ${scoops}/${targetScoops} vá.`
                      : `Đang chờ vòng lặp ngoài chuyển tới ly #${cupIdx + 1}.`,
              })}
            >
              {/* Active spotlight ring under current cup */}
              {isActiveCup && (
                <ellipse
                  cx={0}
                  cy={6}
                  rx={38}
                  ry={15}
                  fill="none"
                  stroke="var(--accent-blue)"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
              )}

              {/* Translucent 2.5D cup shell */}
              <ShadedCube
                cx={0}
                cy={-cupHeight + 8}
                w={58}
                h={29}
                depth={cupHeight}
                fill={cupFill}
                stroke={cupStroke}
                strokeWidth={isActiveCup ? 2.2 : 1.4}
                highlightTop={false}
                glowFilter={isActiveCup ? `url(#${softGlowId})` : undefined}
              />

              {/* Stacked milk-tea + tapioca pearl layers (1..targetScoops) */}
              {Array.from({ length: targetScoops }, (_, sIdx) => {
                const isSlotFilled = sIdx < scoops;
                const sy = -4 - sIdx * slotSpacing;
                const bandFill = isEmptyDone
                  ? 'var(--bg-elevated)'
                  : isSlotFilled
                    ? isDoneCup
                      ? 'var(--accent-emerald)'
                      : 'var(--accent-blue)'
                    : 'var(--bg-elevated)';
                return (
                  <g key={`scoop-${sIdx}`}>
                    <rect
                      x={-19}
                      y={sy - slotH}
                      width={38}
                      height={slotH}
                      rx={4}
                      fill={bandFill}
                      fillOpacity={isSlotFilled ? 0.92 : 0.75}
                      stroke={cupStroke}
                      strokeWidth={isSlotFilled ? 1 : 0.9}
                      strokeDasharray={isSlotFilled ? undefined : '2 2'}
                      style={{ transition: 'fill 280ms ease, fill-opacity 280ms ease' }}
                    />
                    {isSlotFilled && (
                      <>
                        <circle cx={-9} cy={sy - slotH / 2} r={2.4} fill="#1E293B" fillOpacity={0.75} />
                        <circle cx={0} cy={sy - slotH / 2 + 1} r={2.5} fill="#0F172A" fillOpacity={0.8} />
                        <circle cx={9} cy={sy - slotH / 2} r={2.4} fill="#1E293B" fillOpacity={0.75} />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Active scooping cue above cup */}
              {isActiveCup && inInnerBody && (
                <text
                  x={0}
                  y={-cupHeight - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="var(--accent-blue)"
                >
                  ↓ +1 vá
                </text>
              )}

              {/* High-contrast label pill below cup (no overlap with tray lines) */}
              <rect
                x={-54}
                y={26}
                width={108}
                height={24}
                rx={12}
                fill="var(--bg-elevated)"
                stroke={cupStroke}
                strokeWidth={isActiveCup ? 1.6 : 1.1}
              />
              <text
                x={0}
                y={41.5}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="800"
                className="font-mono"
                fill={
                  isEmptyDone
                    ? 'var(--accent-amber)'
                    : isDoneCup
                      ? 'var(--accent-emerald)'
                      : isActiveCup
                        ? 'var(--accent-blue)'
                        : 'var(--text-muted)'
                }
              >
                {pillText}
              </text>
            </g>
          );
        })}

        {/* Gliding active outer/inner badge cleanly positioned below header */}
        {activeCupIdx >= 0 && activeCupIdx < cupCount && (
          <g
            data-testid="loop-runner-var"
            style={{
              cursor: 'pointer',
              transform: `translate(${startX + activeCupIdx * spacing}px, 102px)`,
              transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect
              x={-58}
              y={-12}
              width={116}
              height={24}
              rx={12}
              fill="var(--bg-elevated)"
              stroke={allCupsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
              strokeWidth={1.6}
            />
            <text
              x={0}
              y={3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {`ly=${activeCupIdx + 1} • vá=${scoopsPerCup[activeCupIdx]}/${targetScoops}`}
            </text>
          </g>
        )}

        {renderStateShelf(vars.slice(0, 3))}
      </g>
    );
  }

  // ── MODE 1 (`tea-cups`) & MODE 3 (`tea-orders`) — Linear 2:1 Isometric Counter ──
  const slotCount = Math.min(Math.max(total ?? (resolvedMode === 'tea-orders' ? 6 : 5), 3), 7);
  const currentSlotIdx = iteration > 0 ? Math.min(iteration - 1, slotCount - 1) : -1;

  const skippedSlots = new Set<number>();
  let breakSlotIdx: number | null = null;

  if (resolvedMode === 'tea-orders') {
    let lastIter = 0;
    for (const s of pastSteps) {
      if (s.loopInfo) lastIter = s.loopInfo.iteration;
      const action = readLoopAction(s);
      if (action === 'continue' && lastIter > 0) skippedSlots.add(lastIter - 1);
      if (action === 'break' && lastIter > 0) breakSlotIdx = lastIter - 1;
    }
  }

  const stepX = slotCount >= 6 ? 1.1 : 1.24;
  const midIso = projectIso(((slotCount - 1) * stepX) / 2, 0, 0);
  const originX = 320 - midIso.sx;
  const originY = 200 - midIso.sy;

  const slotPositions = Array.from({ length: slotCount }, (_, idx) => {
    const p = projectIso(idx * stepX, 0, 0);
    return { sx: originX + p.sx, sy: originY + p.sy };
  });

  const runnerPos =
    currentSlotIdx >= 0 ? slotPositions[currentSlotIdx] : slotPositions[0];
  const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);

  return (
    <g data-testid="loop-scene-root" data-loop-mode={resolvedMode}>
      {renderLoopHeader(
        resolvedMode === 'tea-orders'
          ? 'Quầy phiếu đơn — đơn 3 bỏ qua (continue), đơn 5 dừng hẳn (break)'
          : 'Quầy pha trà sữa — 1 vòng lặp for tự động pha lần lượt từng ly',
        breakSlotIdx === null
      )}

      {renderRangeStrip(runnerVar ? formatPyValue(runnerVar.value) : undefined)}

      {resolvedMode === 'tea-orders' && (
        <g transform="translate(320, 286)">
          <text x={-76} y={0} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent-amber)">
            ↷ continue: Bỏ qua
          </text>
          <text x={76} y={0} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent-rose)">
            ■ break: Dừng hẳn
          </text>
        </g>
      )}

      {/* Isometric Tea Counter Slots */}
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

        const slab = isoCubeFaces(pt.sx, pt.sy, 60, 30, 12);

        const tip: IsoTooltipInfo = {
          id: `loop-slot-${idx}`,
          title: resolvedMode === 'tea-orders' ? `Phiếu đơn #${idx + 1}` : `Ly trà sữa #${idx + 1}`,
          badge: isBreak
            ? '■ Dừng hẳn'
            : isSkipped
              ? '↷ Bỏ qua'
              : isCurrent
                ? '▶ Đang pha'
                : isDone
                  ? '✓ Đã xong'
                  : isBlockedAfterBreak
                    ? 'Chưa làm'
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
            ? 'Gặp lệnh break — tắt đèn dừng hẳn quầy pha ngay tại đơn này!'
            : isSkipped
              ? 'Gặp lệnh continue — gạch bỏ đơn này và chuyển thẳng sang đơn tiếp theo.'
              : isBlockedAfterBreak
                ? 'Không chạy tới vì vòng lặp đã dừng sớm bằng break.'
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

            {/* Tea Cup object on tile */}
            {resolvedMode === 'tea-cups' && (
              <ShadedCube
                cx={pt.sx}
                cy={pt.sy - (isDone ? 24 : isCurrent ? 18 : 10)}
                w={24}
                h={12}
                depth={isDone ? 24 : isCurrent ? 18 : 10}
                fill={
                  isDone
                    ? 'var(--accent-emerald)'
                    : isCurrent
                      ? 'var(--accent-blue)'
                      : 'var(--bg-subtle)'
                }
                stroke="#ffffff"
                strokeWidth={1.1}
                glowFilter={isCurrent ? `url(#${softGlowId})` : undefined}
              />
            )}

            {/* Order Ticket / Cup on tile */}
            {resolvedMode === 'tea-orders' && !isBreak && (
              <ShadedCube
                cx={pt.sx + (isSkipped ? -10 : 0)}
                cy={pt.sy - (isSkipped ? 26 : 14)}
                w={26}
                h={13}
                depth={18}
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

            {/* Break barrier */}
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
                  fontSize="9.5"
                  fontWeight="800"
                  fill="var(--accent-rose)"
                >
                  ■ Dừng hẳn
                </text>
              </g>
            )}

            {isSkipped && (
              <text
                x={pt.sx - 10}
                y={pt.sy - 42}
                textAnchor="middle"
                fontSize="9"
                fontWeight="800"
                fill="var(--accent-amber)"
              >
                ↷ Bỏ qua
              </text>
            )}

            <text
              x={pt.sx - 2}
              y={pt.sy + 33}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              className="font-mono"
              fill={
                isBreak
                  ? 'var(--accent-rose)'
                  : isSkipped
                    ? 'var(--accent-amber)'
                    : isCurrent
                      ? 'var(--accent-blue)'
                      : isDone
                        ? 'var(--accent-emerald)'
                        : 'var(--text-muted)'
              }
            >
              {isBlockedAfterBreak
                ? 'Chưa làm'
                : `#${idx + 1} ${isDone ? '✓' : isCurrent ? '▶' : ''}`}
            </text>
          </g>
        );
      })}

      {/* Gliding runner pill above active slot */}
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
              detail: `Biến lặp '${runnerVar.name} = ${valText}' đang ở ô #${currentSlotIdx + 1}.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${runnerPos.sx}px, ${runnerPos.sy - 52}px)`,
              transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect
              x={-40}
              y={-13}
              width={80}
              height={22}
              rx={11}
              fill="var(--bg-elevated)"
              stroke="var(--accent-blue)"
              strokeWidth={1.6}
            />
            <text
              x={0}
              y={1.5}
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

      {renderStateShelf(stateVars)}
    </g>
  );
}
