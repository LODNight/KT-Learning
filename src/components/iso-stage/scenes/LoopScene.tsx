import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { LoopVisualMode } from '@/types/content';
import type { TraceStep } from '@/types/trace';
import { projectIso } from '../isoMath';
import {
  HardShadowPill,
  ISO_INK,
  ISO_MUTED,
  IsoCylinder,
  IsoPacketLayer,
  type IsoPacketSpec,
  type IsoTone,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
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
  const inferKind = (info: NonNullable<TraceStep['loopInfo']>): 'for' | 'while' | undefined => {
    if (info.kind) return info.kind;
    if (info.label.startsWith('for ')) return 'for';
    if (info.label.startsWith('while ')) return 'while';
    return undefined;
  };
  const kinds = new Set(
    loopSteps
      .map((s) => inferKind(s.loopInfo!))
      .filter((k): k is 'for' | 'while' => k === 'for' || k === 'while')
  );
  const latestKind = inferKind(latest);

  switch (requested) {
    case 'garden-for':
    case 'garden-orders':
      if (maxDepth > 1 || latestKind === 'while' || kinds.has('while')) {
        return 'loop-fallback';
      }
      return requested;
    case 'garden-while':
      if (maxDepth > 1 || latestKind === 'for' || kinds.has('for')) {
        return 'loop-fallback';
      }
      if (latestKind === 'while' && !isIncreasingWhile(latest.label)) {
        return 'loop-fallback';
      }
      return 'garden-while';
    case 'garden-nested': {
      const outerSteps = loopSteps.filter((s) => (s.loopInfo?.depth ?? 1) === 1);
      const latestOuter = outerSteps[outerSteps.length - 1]?.loopInfo;
      if (latestOuter && inferKind(latestOuter) === 'while' && maxDepth === 1) {
        return 'loop-fallback';
      }
      if (maxDepth > 2) return 'loop-fallback';
      return 'garden-nested';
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

function renderStateShelf(
  shelfVars: LabVarEntry[],
  changedSet: Set<string>,
  helpers: LabSceneHelpers
) {
  if (shelfVars.length === 0) return null;
  const { softGlowId, interactiveProps } = helpers;
  return (
    <g data-testid="loop-var-shelf">
      {shelfVars.map((v, idx) => {
        const style = getTypeStyle(v.value);
        const valText = formatPyValue(v.value);
        const isChanged = changedSet.has(v.name);
        const spacing = shelfVars.length >= 4 ? 132 : 148;
        const sx = 320 - ((shelfVars.length - 1) * spacing) / 2 + idx * spacing;
        const sy = 326;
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
              w={24}
              h={12}
              depth={13}
              fill={style.fill}
              stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
              strokeWidth={isChanged ? 1.8 : 1}
              glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
            />
            <rect
              x={-18}
              y={-14}
              width={80}
              height={28}
              rx={10}
              fill="var(--bg-elevated)"
              stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
              strokeWidth={isChanged ? 1.6 : 1.1}
            />
            <text
              x={22}
              y={-2.5}
              textAnchor="middle"
              fontSize="9"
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
              fontSize="11"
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
  );
}

function renderRangeStrip(
  loopInfo: TraceStep['loopInfo'] | undefined,
  activeItem: string | number | undefined,
  iteration: number
) {
  if (!loopInfo?.items || loopInfo.items.length === 0) return null;
  const shown = loopInfo.items.slice(0, 7);
  const hasStop = loopInfo.rangeStop !== undefined;
  const pillCount = shown.length + (hasStop ? 1 : 0);
  const spacing = 34;
  const width = Math.max(150, pillCount * spacing + (hasStop ? 68 : 26));
  const startX = -width / 2 + 22;

  return (
    <g data-testid="loop-range-strip" transform="translate(320, 76)">
      <rect
        x={-width / 2}
        y={-12}
        width={width}
        height={24}
        rx={12}
        fill="var(--bg-elevated)"
        stroke={ISO_INK}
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
              x={-12}
              y={-8.5}
              width={24}
              height={17}
              rx={5.5}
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
              y={3.5}
              textAnchor="middle"
              fontSize="10"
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
        <g transform={`translate(${startX + shown.length * spacing + 20}, 0)`}>
          <line
            x1={-14}
            y1={0}
            x2={-3}
            y2={0}
            stroke="var(--accent-rose)"
            strokeWidth={1.4}
            strokeDasharray="2 2"
          />
          <text
            x={14}
            y={3.5}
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
            y={20}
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
}

function renderLoopHeader(
  loopInfo: TraceStep['loopInfo'] | undefined,
  badgeText: string,
  subtitle: string,
  currentAction: ReturnType<typeof readLoopAction>,
  showLoopBack = true
) {
  const labelLen = Math.min(loopInfo?.label.length ?? 12, 26);
  const halfW = Math.max(116, labelLen * 4 + 42);
  const stroke =
    currentAction === 'break'
      ? 'var(--accent-rose)'
      : currentAction === 'continue'
        ? 'var(--accent-amber)'
        : currentAction === 'exit'
          ? 'var(--accent-emerald)'
          : 'var(--accent-blue)';
  return (
    <g transform="translate(320, 36)">
      <rect
        x={-halfW}
        y={-13}
        width={halfW * 2}
        height={26}
        rx={13}
        fill="var(--bg-elevated)"
        stroke={stroke}
        strokeWidth={1.5}
      />
      <text
        x={0}
        y={3.5}
        textAnchor="middle"
        fill="var(--text-ink)"
        fontSize="11"
        fontWeight="700"
        className="font-mono"
      >
        {loopInfo ? `${truncateText(loopInfo.label, 26)} • ${badgeText}` : 'Sẵn sàng lặp'}
      </text>
      {showLoopBack && loopInfo && currentAction !== 'break' && currentAction !== 'exit' && (
        <text
          x={halfW + 10}
          y={3.5}
          textAnchor="start"
          fontSize="9.5"
          fontWeight="700"
          fill="var(--accent-blue)"
        >
          ↺ quay lại đầu
        </text>
      )}
      <text
        x={0}
        y={23}
        textAnchor="middle"
        fill="var(--text-muted)"
        fontSize="9.5"
        fontWeight="600"
      >
        {subtitle}
      </text>
    </g>
  );
}

/**
 * MODE 5: `loop-fallback` — Clean 9-layer Robot counter station when custom code
 * diverges from the structured garden scenario (e.g. `while so_buoc > 0`).
 */
function renderLoopFallbackScene(
  step: TraceStep | null,
  loopInfo: TraceStep['loopInfo'] | undefined,
  vars: LabVarEntry[],
  changedSet: Set<string>,
  runnerVar: LabVarEntry | null,
  badgeText: string,
  currentAction: ReturnType<typeof readLoopAction>,
  helpers: LabSceneHelpers
) {
  const { defsPrefix, interactiveProps } = helpers;
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const condEval = step?.conditionEval;
  const isStopped =
    currentAction === 'break' || currentAction === 'exit' || condEval?.result === false;
  const tone: IsoTone =
    currentAction === 'break'
      ? 'rose'
      : currentAction === 'continue'
        ? 'amber'
        : isStopped
          ? 'green'
          : 'blue';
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
      {renderLoopHeader(
        loopInfo,
        badgeText,
        'Trạm điều khiển tổng quát — theo dõi điều kiện và biến trực tiếp',
        currentAction,
        !isStopped
      )}

      <g
        data-testid="loop-runner-var"
        {...interactiveProps({
          id: 'loop-fallback-counter',
          title: 'Trạm đếm vòng lặp',
          badge: statusLabel,
          badgeTone:
            tone === 'rose'
              ? 'rose'
              : tone === 'amber'
                ? 'amber'
                : tone === 'green'
                  ? 'emerald'
                  : 'blue',
          valueText: badgeText,
          detail: loopInfo
            ? `Vòng '${loopInfo.label}' đang ở ${badgeText}.`
            : 'Chưa bước vào vòng lặp.',
        })}
      >
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={260}
          cy={186}
          rx={56}
          h={24}
          tone={tone}
          activeRing={!isStopped}
        >
          <RobotEmblem cx={260} cy={176} scale={0.95} />
        </RoundedIsoBlock>

        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={418}
          cy={186}
          rx={54}
          h={20}
          tone={isStopped ? 'green' : 'soil'}
        >
          <text
            x={418}
            y={184}
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill={ISO_INK}
          >
            LƯỢT
          </text>
          <text
            x={418}
            y={199}
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            className="font-mono"
            fill={ISO_INK}
          >
            {total !== undefined ? `${iteration}/${total}` : `${iteration}`}
          </text>
        </RoundedIsoBlock>

        <HardShadowPill
          cx={338}
          cy={256}
          text={
            condEval
              ? truncateText(`${condEval.expr} → ${condEval.result ? 'Đúng' : 'Sai'}`, 26)
              : runnerVar
                ? truncateText(`${runnerVar.name} = ${formatPyValue(runnerVar.value)}`, 22)
                : statusLabel
          }
          bg={isStopped ? '#DCFCE7' : '#DBEAFE'}
          color={isStopped ? '#047857' : '#1D4ED8'}
        />
      </g>

      {renderStateShelf(vars.slice(0, 4), changedSet, helpers)}
    </g>
  );
}

/**
 * MODE 2: `garden-while` (B.2) — 2.5D Water Tank Cylinder + Growing Plant + Condition Sensor.
 */
function renderGardenWhileScene(
  step: TraceStep | null,
  loopInfo: TraceStep['loopInfo'] | undefined,
  vars: LabVarEntry[],
  changedSet: Set<string>,
  runnerVar: LabVarEntry | null,
  badgeText: string,
  currentAction: ReturnType<typeof readLoopAction>,
  helpers: LabSceneHelpers
) {
  const { defsPrefix, interactiveProps } = helpers;
  const targetMax = Math.max(1, Math.min(8, Math.round(extractNumericTarget(loopInfo?.label))));
  const isLeq = /<=/.test(loopInfo?.label ?? '');
  const effectiveMax = isLeq ? targetMax + 1 : targetMax;
  const numVal = typeof runnerVar?.value === 'number' ? runnerVar.value : 0;
  const ratio = Math.min(1, Math.max(0.08, numVal / effectiveMax));
  const isFull = step?.conditionEval
    ? step.conditionEval.result === false
    : currentAction === 'exit' || numVal >= effectiveMax;
  const plantStage = isFull ? 3 : Math.min(2, Math.round((numVal / effectiveMax) * 3));
  const condExpr =
    step?.conditionEval?.expr ?? loopInfo?.label?.replace(/^while\s+/, '') ?? 'nuoc < 3';
  const condResult = step?.conditionEval?.result;
  const condText =
    condResult !== undefined
      ? `${condExpr} → ${condResult ? 'Đúng ✓' : 'Sai ■'}`
      : `${numVal} < ${targetMax} → ${!isFull ? 'Đúng ✓' : 'Sai ■'}`;
  const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);
  const pipeId = `${defsPrefix}-while-pipe`;
  const packets: IsoPacketSpec[] =
    !isFull && numVal > 0 ? [{ pathId: pipeId, kind: 'water', phase: 0 }] : [];

  return (
    <g data-testid="loop-scene-root" data-loop-mode="garden-while">
      {renderLoopHeader(
        loopInfo,
        badgeText,
        'Bơm nước theo điều kiện while — còn chưa đủ vạch thì còn bơm tiếp',
        currentAction,
        !isFull
      )}

      {/* Layer 3: 2:1 Pipe from Cylinder Tank to Plant Bed */}
      <g>
        <path
          id={pipeId}
          d="M 222 204 L 318 204"
          fill="none"
          stroke={isFull ? '#10B981' : '#2563EB'}
          strokeWidth={2.4}
          strokeLinecap="round"
          markerEnd={`url(#${defsPrefix}-arrow-ink)`}
        />
        <path
          d="M 416 196 L 468 196"
          fill="none"
          stroke={isFull ? '#10B981' : ISO_MUTED}
          strokeWidth={1.6}
          strokeDasharray={isFull ? undefined : '5 4'}
          markerEnd={`url(#${defsPrefix}-${isFull ? 'arrow-ink' : 'arrow-muted'})`}
        />
      </g>

      {/* Layer 4: rAF Water Droplets */}
      <IsoPacketLayer packets={packets} />

      {/* Layer 5: 2.5D Cylinder Tank + Plant Bed + Condition Sensor */}
      <g>
        {/* Left: Water Tank Cylinder */}
        <g
          data-testid="loop-runner-var"
          data-stopped={isFull ? 'true' : 'false'}
          {...interactiveProps({
            id: `loop-runner-${runnerVar?.name ?? 'nuoc'}`,
            title: `Bình nước: ${runnerVar?.name ?? 'nuoc'}`,
            badge: `${numVal}/${effectiveMax}`,
            badgeTone: isFull ? 'emerald' : 'blue',
            valueText: runnerVar ? formatPyValue(runnerVar.value) : String(numVal),
            detail: isFull
              ? `Đã đủ nước (${numVal}/${effectiveMax}) — điều kiện while thành Sai và dừng bơm!`
              : `Đang bơm: ${runnerVar?.name ?? 'nuoc'} = ${numVal} — điều kiện còn Đúng nên tiếp tục lặp.`,
          })}
        >
          <IsoCylinder
            prefix={defsPrefix}
            cx={176}
            cy={142}
            rx={42}
            h={78}
            waterRatio={ratio}
          />
        </g>

        {/* Center: Growing Plant Bed */}
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={366}
          cy={196}
          rx={50}
          h={20}
          tone={isFull ? 'green' : numVal > 0 ? 'amber' : 'soil'}
          activeRing={!isFull && numVal > 0}
        >
          <PlantGrowth cx={366} cy={200} stage={plantStage} />
        </RoundedIsoBlock>

        {/* Right: Condition Sensor Station */}
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={522}
          cy={192}
          rx={48}
          h={20}
          tone={isFull ? 'rose' : 'blue'}
        >
          <RobotEmblem cx={522} cy={180} scale={0.85} />
        </RoundedIsoBlock>
      </g>

      {/* Layer 6: Hard-Shadow Pills */}
      <g>
        <HardShadowPill
          cx={176}
          cy={256}
          text={`${runnerVar?.name ?? 'nuoc'} = ${numVal}/${effectiveMax}`}
          bg={isFull ? '#DCFCE7' : '#E8F7F9'}
          color={isFull ? '#047857' : '#0E7490'}
        />
        <HardShadowPill
          cx={366}
          cy={256}
          text={isFull ? 'Cây đủ nước ✓' : 'Đang tưới…'}
          bg={isFull ? '#DCFCE7' : '#FEF3C7'}
          color={isFull ? '#047857' : '#B45309'}
        />
        <HardShadowPill
          cx={522}
          cy={256}
          text={truncateText(condText, 20)}
          bg={isFull ? '#FFE4E6' : '#DBEAFE'}
          color={isFull ? '#BE123C' : '#1D4ED8'}
          width={144}
        />
      </g>

      {renderStateShelf(stateVars, changedSet, helpers)}
    </g>
  );
}

/**
 * MODE 4: `garden-nested` (B.4) — Approved 9-layer Robot & Garden Nested Loop:
 * 2.5D Water Tank Cylinder -> 2.5D Robot Coordinator -> 3 Growing Garden Beds + rAF droplets!
 */
function renderGardenNestedScene(
  pastSteps: TraceStep[],
  vars: LabVarEntry[],
  changedSet: Set<string>,
  helpers: LabSceneHelpers
) {
  const { defsPrefix, interactiveProps } = helpers;

  let outerLabel = 'for luong in range(1, 4)';
  let outerTotal = 3;
  let outerIter = 0;
  let activeBedIdx = -1;
  let innerLabel = 'while nuoc < 3';
  let innerCondEval: { expr: string; result: boolean } | undefined;
  let innerAction: 'iter' | 'continue' | 'break' | 'exit' | undefined;
  let inInnerBody = false;

  const MAX_BEDS = 4;
  const waterAssignPerBed = Array.from({ length: MAX_BEDS }, () => 0);
  const innerIterPerBed = Array.from({ length: MAX_BEDS }, () => 0);
  const bedDone = Array.from({ length: MAX_BEDS }, () => false);
  let sawAnyInnerAssign = false;

  for (const s of pastSteps) {
    const info = s.loopInfo;
    if (info) {
      const depth = info.depth ?? 1;
      if (depth === 1) {
        outerLabel = info.label;
        if (info.total !== undefined && info.total >= 1) {
          outerTotal = Math.min(Math.max(info.total, 2), MAX_BEDS);
        }
        if (info.action === 'exit' || info.action === 'break') {
          if (activeBedIdx >= 0 && activeBedIdx < MAX_BEDS) bedDone[activeBedIdx] = true;
          inInnerBody = false;
        } else {
          if (activeBedIdx >= 0 && activeBedIdx < MAX_BEDS) bedDone[activeBedIdx] = true;
          outerIter = info.iteration;
          activeBedIdx = info.iteration > 0 ? Math.min(MAX_BEDS - 1, info.iteration - 1) : -1;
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
          if (activeBedIdx >= 0 && activeBedIdx < MAX_BEDS) innerIterPerBed[activeBedIdx] += 1;
        } else if (info.action === 'exit' || info.action === 'break') {
          inInnerBody = false;
          if (activeBedIdx >= 0 && activeBedIdx < MAX_BEDS) bedDone[activeBedIdx] = true;
        } else if (info.action === 'continue') {
          inInnerBody = false;
        }
      }
    } else if (s.event === 'assign' && inInnerBody && activeBedIdx >= 0 && activeBedIdx < MAX_BEDS) {
      sawAnyInnerAssign = true;
      waterAssignPerBed[activeBedIdx] += 1;
    }
  }

  const bedCount = outerTotal;
  const targetWater = Math.max(1, Math.min(6, Math.round(extractNumericTarget(innerLabel))));
  const waterPerBed = Array.from({ length: bedCount }, (_, i) =>
    sawAnyInnerAssign ? waterAssignPerBed[i] : innerIterPerBed[i]
  );
  const totalWaterDone = waterPerBed.reduce((sum, n) => sum + n, 0);
  const totalWaterTarget = bedCount * targetWater;
  const allBedsDone = activeBedIdx >= bedCount - 1 && activeBedIdx >= 0 && bedDone[activeBedIdx];
  const tankRatio = Math.max(0.18, 0.92 - (totalWaterDone / Math.max(1, totalWaterTarget)) * 0.72);

  const innerStatusText = innerCondEval
    ? `${innerCondEval.expr} → ${innerCondEval.result ? 'Đúng ✓' : 'Sai (xong)'}`
    : innerAction === 'exit'
      ? 'Xong luống ✓'
      : innerAction === 'break'
        ? '■ Thoát vòng trong'
        : 'Chờ tới lượt luống';
  const innerToneColor =
    innerCondEval?.result === false || innerAction === 'exit'
      ? 'var(--accent-emerald)'
      : innerAction === 'break'
        ? 'var(--accent-rose)'
        : inInnerBody
          ? 'var(--accent-blue)'
          : 'var(--text-muted)';

  // Coordinates for 3 (or 2..4) beds cleanly fitted in 640x360
  const bedCoords = Array.from({ length: bedCount }, (_, idx) => {
    const startY = bedCount === 2 ? 154 : bedCount === 4 ? 120 : 128;
    const stepY = bedCount === 2 ? 92 : bedCount === 4 ? 54 : 72;
    return { cx: 438 + idx * 14, cy: startY + idx * stepY, idx };
  });

  const tankLinkId = `${defsPrefix}-nested-tank-robot`;
  const bedLinkIds = bedCoords.map((b) => `${defsPrefix}-nested-r-b${b.idx}`);
  const activeBed = activeBedIdx >= 0 && activeBedIdx < bedCount ? bedCoords[activeBedIdx] : null;
  const isActivelyWatering = Boolean(activeBed && !bedDone[activeBedIdx] && inInnerBody);

  const packets: IsoPacketSpec[] = [];
  if (isActivelyWatering && activeBed) {
    packets.push(
      { pathId: tankLinkId, kind: 'water', phase: 0 },
      { pathId: bedLinkIds[activeBed.idx], kind: 'water', phase: 0.45 }
    );
  } else if (activeBed && !bedDone[activeBedIdx]) {
    packets.push({ pathId: bedLinkIds[activeBed.idx], kind: 'cmd', phase: 0 });
  }

  return (
    <g data-testid="loop-scene-root" data-loop-mode="garden-nested">
      {/* Compact 2-Level Nested Header */}
      <g transform="translate(320, 22)">
        <rect
          x={-206}
          y={-12}
          width={412}
          height={24}
          rx={12}
          fill="var(--bg-elevated)"
          stroke={allBedsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
          strokeWidth={1.5}
        />
        <text
          x={-190}
          y={3.5}
          textAnchor="start"
          fontSize="9"
          fontWeight="800"
          fill={allBedsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
        >
          VÒNG NGOÀI
        </text>
        <text
          x={10}
          y={3.5}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          className="font-mono"
          fill="var(--text-ink)"
        >
          {`${truncateText(outerLabel, 24)} • Luống ${outerIter}/${bedCount}`}
        </text>
        <text
          x={194}
          y={3.5}
          textAnchor="end"
          fontSize="9.5"
          fontWeight="800"
          fill={allBedsDone ? 'var(--accent-emerald)' : 'var(--accent-blue)'}
        >
          {allBedsDone ? '✓ Xong' : '▶ Đang tưới'}
        </text>

        <g transform="translate(0, 28)">
          <rect
            x={-206}
            y={-11}
            width={300}
            height={22}
            rx={11}
            fill="var(--bg-elevated)"
            stroke={innerToneColor}
            strokeWidth={1.25}
          />
          <text
            x={-192}
            y={3}
            textAnchor="start"
            fontSize="9"
            fontWeight="800"
            fill={innerToneColor}
          >
            ↳ VÒNG TRONG
          </text>
          <text
            x={-110}
            y={3}
            textAnchor="start"
            fontSize="9.5"
            fontWeight="700"
            className="font-mono"
            fill="var(--text-ink)"
          >
            {truncateText(innerStatusText, 28)}
          </text>

          <rect
            x={102}
            y={-11}
            width={104}
            height={22}
            rx={11}
            fill={
              totalWaterDone >= totalWaterTarget
                ? 'var(--accent-emerald-soft)'
                : 'var(--accent-blue-soft)'
            }
            stroke={
              totalWaterDone >= totalWaterTarget
                ? 'var(--accent-emerald)'
                : 'var(--accent-blue)'
            }
            strokeWidth={1.2}
          />
          <text
            x={154}
            y={3}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            className="font-mono"
            fill={
              totalWaterDone >= totalWaterTarget
                ? 'var(--accent-emerald)'
                : 'var(--accent-blue)'
            }
          >
            {`Tổng: ${totalWaterDone}/${totalWaterTarget}`}
          </text>
        </g>
      </g>

      {/* Layer 2: Floor Garden Zone */}
      <g>
        <path
          d="M 380 86 L 566 138 Q 578 142 570 152 L 490 318 Q 480 326 468 320 L 348 264 Q 338 258 346 248 L 368 94 Q 371 84 380 86 Z"
          fill="var(--bg-subtle)"
          fillOpacity={0.42}
          stroke="var(--border-strong)"
          strokeOpacity={0.45}
          strokeWidth={1.2}
          strokeDasharray="6 4"
        />
      </g>

      {/* Layer 3: 2:1 Isometric Pipes */}
      <g>
        <path
          id={tankLinkId}
          d="M 118 214 L 204 176"
          fill="none"
          stroke={isActivelyWatering ? '#2563EB' : totalWaterDone > 0 ? '#10B981' : ISO_MUTED}
          strokeWidth={isActivelyWatering ? 2.4 : 1.7}
          strokeDasharray={totalWaterDone === 0 && !isActivelyWatering ? '5 4' : undefined}
          strokeLinecap="round"
          markerEnd={`url(#${defsPrefix}-${isActivelyWatering || totalWaterDone > 0 ? 'arrow-ink' : 'arrow-muted'})`}
        />
        {bedCoords.map((b) => {
          const isAct = b.idx === activeBedIdx && !bedDone[b.idx];
          const isDone = bedDone[b.idx] && waterPerBed[b.idx] > 0;
          const midX = 326;
          const d = `M 282 178 L ${midX} ${b.cy} L ${b.cx - 42} ${b.cy}`;
          return (
            <path
              key={`pipe-${b.idx}`}
              id={bedLinkIds[b.idx]}
              d={d}
              fill="none"
              stroke={isAct ? '#2563EB' : isDone ? '#10B981' : ISO_MUTED}
              strokeWidth={isAct ? 2.4 : isDone ? 1.9 : 1.4}
              strokeDasharray={isAct || isDone ? undefined : '5 4'}
              strokeLinecap="round"
              strokeLinejoin="round"
              markerEnd={`url(#${defsPrefix}-${isAct || isDone ? 'arrow-ink' : 'arrow-muted'})`}
            />
          );
        })}
      </g>

      {/* Layer 4: rAF Moving Water Droplets */}
      <IsoPacketLayer packets={packets} />

      {/* Layer 5: Water Tank Cylinder + Robot Station + Growing Garden Beds */}
      <g>
        <IsoCylinder prefix={defsPrefix} cx={84} cy={176} rx={32} h={54} waterRatio={tankRatio} />

        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={236}
          cy={176}
          rx={44}
          h={20}
          tone="blue"
          activeRing={activeBedIdx >= 0 && !allBedsDone}
        >
          <RobotEmblem cx={236} cy={168} scale={0.86} />
        </RoundedIsoBlock>

        {bedCoords.map((b) => {
          const sc = waterPerBed[b.idx];
          const isDone = bedDone[b.idx];
          const isEmptyDone = isDone && sc === 0;
          const isAct = b.idx === activeBedIdx && !isDone;
          const bedState = isDone ? 'done' : isAct ? 'active' : 'pending';
          const tone: IsoTone = isEmptyDone
            ? 'amber'
            : isDone
              ? 'green'
              : isAct
                ? 'amber'
                : 'soil';
          const plantStage = isEmptyDone
            ? 0
            : isDone
              ? 3
              : Math.min(3, Math.round((sc / targetWater) * 3));

          return (
            <g
              key={`bed-${b.idx}`}
              data-testid={`loop-slot-${b.idx}`}
              data-state={bedState}
              data-scoops={sc}
              {...interactiveProps({
                id: `garden-bed-${b.idx}`,
                title: `Luống cây #${b.idx + 1}`,
                badge: isEmptyDone
                  ? 'Bỏ sót (0)'
                  : isDone
                    ? 'Đủ nước ✓'
                    : isAct
                      ? 'Đang tưới ▶'
                      : 'Chờ',
                badgeTone: isEmptyDone
                  ? 'amber'
                  : isDone
                    ? 'emerald'
                    : isAct
                      ? 'blue'
                      : 'slate',
                valueText: `${sc}/${targetWater} lượt`,
                detail: isEmptyDone
                  ? `Luống #${b.idx + 1} chưa được tưới lượt nào — hãy kiểm tra xem biến đếm có được reset về 0 bên trong vòng for không!`
                  : isDone
                    ? `Luống #${b.idx + 1} đã tưới đủ ${sc}/${targetWater} lượt và cây đã trổ hoa.`
                    : `Vòng ngoài ở luống #${b.idx + 1}, vòng trong đã tưới ${sc}/${targetWater} lượt.`,
              })}
            >
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={b.cx}
                cy={b.cy}
                rx={38}
                h={15}
                tone={tone}
                activeRing={isAct}
                opacity={!isDone && !isAct ? 0.72 : 1}
              >
                <PlantGrowth cx={b.cx} cy={b.cy + 3} stage={plantStage} scale={0.78} />
              </RoundedIsoBlock>
            </g>
          );
        })}
      </g>

      {/* Layer 6: Hard-Shadow Pills & Runner Pill */}
      <g>
        <HardShadowPill cx={84} cy={262} text="Bình nước" bg="#E8F7F9" color="#0E7490" width={82} />
        <HardShadowPill cx={236} cy={226} text="Robot" bg="#DBEAFE" color="#1D4ED8" width={64} />

        {bedCoords.map((b) => {
          const sc = waterPerBed[b.idx];
          const isDone = bedDone[b.idx];
          const isEmptyDone = isDone && sc === 0;
          const isAct = b.idx === activeBedIdx && !isDone;
          const bg = isEmptyDone
            ? '#FEF3C7'
            : isDone
              ? '#DCFCE7'
              : isAct
                ? '#DBEAFE'
                : '#FBF7F0';
          const color = isEmptyDone
            ? '#B45309'
            : isDone
              ? '#047857'
              : isAct
                ? '#1D4ED8'
                : '#5C574F';
          const txt = isEmptyDone
            ? `L${b.idx + 1} • 0/${targetWater}!`
            : isDone
              ? `L${b.idx + 1} ✓ ${sc}/${targetWater}`
              : `L${b.idx + 1} • ${sc}/${targetWater}`;
          return (
            <HardShadowPill
              key={`pill-${b.idx}`}
              cx={b.cx + 82}
              cy={b.cy + 6}
              text={txt}
              bg={bg}
              color={color}
              width={88}
            />
          );
        })}

        {activeBed && (
          <g
            data-testid="loop-runner-var"
            style={{
              cursor: 'pointer',
              transform: `translate(236px, 114px)`,
              transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <HardShadowPill
              cx={0}
              cy={0}
              text={`luống=${activeBed.idx + 1} • nước=${waterPerBed[activeBed.idx]}/${targetWater}`}
              bg={allBedsDone ? '#DCFCE7' : '#FFFFFF'}
              color={allBedsDone ? '#047857' : ISO_INK}
              width={136}
            />
          </g>
        )}
      </g>

      {renderStateShelf(vars.slice(0, 3), changedSet, helpers)}
    </g>
  );
}

/**
 * MODE 1 (`garden-for`) & MODE 3 (`garden-orders`) — Linear 2:1 Isometric Garden Row
 * with RoundedIsoBlock beds, PlantGrowth, range strip, and continue/break badges.
 */
function renderGardenLinearScene(
  resolvedMode: 'garden-for' | 'garden-orders',
  step: TraceStep | null,
  pastSteps: TraceStep[],
  loopInfo: TraceStep['loopInfo'] | undefined,
  vars: LabVarEntry[],
  changedSet: Set<string>,
  runnerVar: LabVarEntry | null,
  badgeText: string,
  currentAction: ReturnType<typeof readLoopAction>,
  helpers: LabSceneHelpers
) {
  const { defsPrefix, interactiveProps } = helpers;
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const slotCount = Math.min(Math.max(total ?? (resolvedMode === 'garden-orders' ? 6 : 5), 3), 7);
  const currentSlotIdx = iteration > 0 ? Math.min(iteration - 1, slotCount - 1) : -1;

  const skippedSlots = new Set<number>();
  let breakSlotIdx: number | null = null;
  if (resolvedMode === 'garden-orders') {
    let lastIter = 0;
    for (const s of pastSteps) {
      if (s.loopInfo) lastIter = s.loopInfo.iteration;
      const act = readLoopAction(s);
      if (act === 'continue' && lastIter > 0) skippedSlots.add(lastIter - 1);
      if (act === 'break' && lastIter > 0) breakSlotIdx = lastIter - 1;
    }
  }

  // Detect when we have exited the `for` loop onto a trailing line (e.g. final `print`)
  const lastLoopStep = [...pastSteps].reverse().find((s) => s.loopInfo);
  const loopFinishedNormally =
    total !== undefined &&
    iteration >= total &&
    breakSlotIdx === null &&
    Boolean(step && lastLoopStep && step.event === 'print' && step.line > lastLoopStep.line + 2);

  const stepX = slotCount >= 6 ? 1.08 : 1.24;
  const midIso = projectIso(((slotCount - 1) * stepX) / 2, 0, 0);
  const originX = 320 - midIso.sx;
  const originY = 198 - midIso.sy;

  const slotPositions = Array.from({ length: slotCount }, (_, idx) => {
    const p = projectIso(idx * stepX, 0, 0);
    return { sx: originX + p.sx, sy: originY + p.sy };
  });

  const runnerPos = currentSlotIdx >= 0 ? slotPositions[currentSlotIdx] : slotPositions[0];
  const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);
  const railId = `${defsPrefix}-garden-linear-rail`;
  const railPath =
    slotPositions.length >= 2
      ? `M ${slotPositions[0].sx} ${slotPositions[0].sy + 14} L ${slotPositions[slotPositions.length - 1].sx} ${slotPositions[slotPositions.length - 1].sy + 14}`
      : '';
  const packets: IsoPacketSpec[] =
    currentSlotIdx >= 0 && breakSlotIdx === null && !loopFinishedNormally && railPath
      ? [{ pathId: railId, kind: 'water', phase: 0 }]
      : [];

  return (
    <g data-testid="loop-scene-root" data-loop-mode={resolvedMode}>
      {renderLoopHeader(
        loopInfo,
        badgeText,
        resolvedMode === 'garden-orders'
          ? 'Kiểm tra từng luống — bỏ qua (continue) & dừng khẩn cấp (break)'
          : 'Vườn cây tự động — 1 vòng lặp for tưới lần lượt từng luống',
        loopFinishedNormally ? 'exit' : currentAction,
        breakSlotIdx === null && !loopFinishedNormally
      )}

      {renderRangeStrip(loopInfo, runnerVar ? formatPyValue(runnerVar.value) : undefined, iteration)}

      {/* Layer 3: Irrigation Rail */}
      {railPath && (
        <path
          id={railId}
          d={railPath}
          fill="none"
          stroke={breakSlotIdx !== null ? '#E11D48' : '#2563EB'}
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      )}

      {/* Layer 4: rAF Water Packet */}
      <IsoPacketLayer packets={packets} />

      {/* Layer 5: Rounded 2.5D Garden Beds + Growing Plants */}
      {slotPositions.map((pt, idx) => {
        const isSkipped = skippedSlots.has(idx);
        const isBreak = breakSlotIdx === idx;
        const isBlockedAfterBreak = breakSlotIdx !== null && idx > breakSlotIdx;
        const isCurrent = !loopFinishedNormally && idx === currentSlotIdx;
        const isDone =
          !isSkipped &&
          !isBreak &&
          !isBlockedAfterBreak &&
          currentSlotIdx >= 0 &&
          (idx < currentSlotIdx || (loopFinishedNormally && idx <= currentSlotIdx));

        const tone: IsoTone = isBreak
          ? 'rose'
          : isSkipped
            ? 'amber'
            : isDone
              ? 'green'
              : isCurrent
                ? 'blue'
                : 'soil';

        const plantStage = isBreak || isSkipped || isBlockedAfterBreak
          ? 0
          : isDone
            ? 3
            : isCurrent
              ? 2
              : 0;

        const tip: IsoTooltipInfo = {
          id: `loop-slot-${idx}`,
          title: `Luống cây #${idx + 1}`,
          badge: isBreak
            ? '■ Dừng hẳn'
            : isSkipped
              ? '↷ Bỏ qua'
              : isCurrent
                ? '▶ Đang tưới'
                : isDone
                  ? '✓ Đã tưới'
                  : isBlockedAfterBreak
                    ? 'Chưa tưới'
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
            ? 'Gặp lệnh break — dừng hẳn hệ thống tưới ngay tại luống này!'
            : isSkipped
              ? 'Gặp lệnh continue — bỏ qua luống này và chuyển thẳng sang luống tiếp theo.'
              : isBlockedAfterBreak
                ? 'Không chạy tới vì vòng lặp đã dừng sớm bằng break.'
                : `Luống số ${idx + 1} trên tổng ${slotCount} luống.`,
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
            <RoundedIsoBlock
              prefix={defsPrefix}
              cx={pt.sx}
              cy={pt.sy}
              rx={30}
              h={13}
              tone={tone}
              activeRing={isCurrent}
            >
              <PlantGrowth cx={pt.sx} cy={pt.sy + 2} stage={plantStage} scale={0.72} />
            </RoundedIsoBlock>

            {isBreak && (
              <text
                x={pt.sx}
                y={pt.sy - 26}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="800"
                fill="var(--accent-rose)"
              >
                ■ Dừng hẳn
              </text>
            )}
            {isSkipped && (
              <text
                x={pt.sx}
                y={pt.sy - 26}
                textAnchor="middle"
                fontSize="9"
                fontWeight="800"
                fill="var(--accent-amber)"
              >
                ↷ Bỏ qua
              </text>
            )}

            <text
              x={pt.sx}
              y={pt.sy + 34}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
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

      {resolvedMode === 'garden-orders' && (
        <g transform="translate(320, 290)">
          <text x={-78} y={0} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent-amber)">
            ↷ continue: Bỏ qua
          </text>
          <text x={78} y={0} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--accent-rose)">
            ■ break: Dừng hẳn
          </text>
        </g>
      )}

      {/* Gliding runner pill above active garden bed */}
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
              detail: `Biến lặp '${runnerVar.name} = ${valText}' đang ở luống #${currentSlotIdx + 1}.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${runnerPos.sx}px, ${runnerPos.sy - 46}px)`,
              transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <HardShadowPill
              cx={0}
              cy={0}
              text={truncateText(`${runnerVar.name}=${valText}`, 12)}
              bg="#FFFFFF"
              color={ISO_INK}
              width={86}
            />
          </g>
        );
      })()}

      {renderStateShelf(stateVars, changedSet, helpers)}
    </g>
  );
}

/**
 * Renders 5 context-matched 9-layer 2.5D Isometric "Robot & Cây xanh" loop models.
 */
export function renderLoopScene({
  step,
  allSteps,
  vars,
  changedSet,
  visualMode,
  helpers,
}: LoopSceneArgs): React.ReactNode {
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

  switch (resolvedMode) {
    case 'loop-fallback':
      return renderLoopFallbackScene(
        step,
        loopInfo,
        vars,
        changedSet,
        runnerVar,
        badgeText,
        currentAction,
        helpers
      );
    case 'garden-while':
      return renderGardenWhileScene(
        step,
        loopInfo,
        vars,
        changedSet,
        runnerVar,
        badgeText,
        currentAction,
        helpers
      );
    case 'garden-nested':
      return renderGardenNestedScene(pastSteps, vars, changedSet, helpers);
    case 'garden-for':
    case 'garden-orders':
      return renderGardenLinearScene(
        resolvedMode,
        step,
        pastSteps,
        loopInfo,
        vars,
        changedSet,
        runnerVar,
        badgeText,
        currentAction,
        helpers
      );
  }
}
