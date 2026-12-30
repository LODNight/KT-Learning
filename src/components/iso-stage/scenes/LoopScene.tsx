import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso, sortPainterOrder } from '../isoMath';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  ShadedCube,
  getTypeStyle,
  truncateText,
} from './labShared';

const LOOP_TRACK_COORDS: Array<{ x: number; y: number }> = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 2, y: 0 },
  { x: 2, y: 1 },
  { x: 2, y: 2 },
  { x: 1, y: 2 },
  { x: 0, y: 2 },
  { x: 0, y: 1 },
];

export interface LoopSceneArgs {
  step: TraceStep | null;
  allSteps?: TraceStep[];
  vars: LabVarEntry[];
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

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

export function renderLoopScene({
  step,
  allSteps,
  vars,
  changedSet,
  helpers,
}: LoopSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const loopInfo = resolveLoopInfo(step, allSteps);
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const activeIdx = iteration > 0 ? (iteration - 1) % LOOP_TRACK_COORDS.length : -1;
  const badgeText = loopInfo
    ? total !== undefined
      ? `${iteration}/${total}`
      : `Lần ${iteration}`
    : 'Chờ';

  const runnerVar = pickLoopRunnerVar(vars, loopInfo?.label);
  const stateVars = vars.filter((v) => v.name !== runnerVar?.name).slice(0, 3);
  const hasSideShelf = stateVars.length > 0;

  const centerProjected = projectIso(1, 1, 0);
  const offsetX = (hasSideShelf ? 245 : 320) - centerProjected.sx;
  const offsetY = 190 - centerProjected.sy;

  const trackItems = LOOP_TRACK_COORDS.map((coord, idx) => ({
    ...coord,
    z: 0,
    kind: 'tile' as const,
    idx,
  }));
  const ordered = sortPainterOrder([
    ...trackItems,
    { x: 1, y: 1, z: 0.2, kind: 'hub' as const, idx: -1 },
  ]);

  const hubTip: IsoTooltipInfo = {
    id: 'loop-hub',
    title: 'Bộ đếm vòng lặp',
    badge: badgeText,
    badgeTone: 'amber',
    valueText: loopInfo?.label ?? 'Chưa vào vòng lặp',
    detail: loopInfo
      ? `Đang thực hiện lần lặp ${iteration}${total !== undefined ? ` trên tổng ${total}` : ''}.`
      : 'Đường ray sẽ phát sáng theo từng lượt lặp khi code chạy vào for / while.',
  };

  // Position for the travelling 2.5D loop variable cube
  const runnerCoord =
    activeIdx >= 0 ? LOOP_TRACK_COORDS[activeIdx] : LOOP_TRACK_COORDS[0];
  const runnerProj = projectIso(runnerCoord.x, runnerCoord.y, 0);
  const runnerX = offsetX + runnerProj.sx;
  const runnerY = offsetY + runnerProj.sy;

  return (
    <g>
      {ordered.map((item) => {
        const p = projectIso(item.x, item.y, 0);
        const cx = offsetX + p.sx;
        const cy = offsetY + p.sy;

        if (item.kind === 'hub') {
          return (
            <g key="loop-hub" {...interactiveProps(hubTip)}>
              <ellipse cx={cx} cy={cy + 20} rx={44} ry={14} fill="rgba(15,23,42,0.1)" />
              <ShadedCube
                cx={cx}
                cy={cy - 18}
                w={68}
                h={34}
                depth={32}
                fill="var(--accent-amber)"
                stroke="rgba(255,255,255,0.5)"
                glowFilter={loopInfo ? `url(#${softGlowId})` : undefined}
              />
              <g transform={`translate(${cx}, ${cy - 34})`}>
                <rect
                  x={-34}
                  y={-13}
                  width={68}
                  height={26}
                  rx={13}
                  fill="var(--bg-elevated)"
                  stroke="var(--accent-amber)"
                  strokeWidth={1.8}
                />
                <text
                  x={0}
                  y={4.5}
                  textAnchor="middle"
                  fill="var(--text-ink)"
                  fontSize="13"
                  fontWeight="800"
                  className="font-mono"
                >
                  {badgeText}
                </text>
              </g>
            </g>
          );
        }

        const isCurrent = item.idx === activeIdx;
        const isLit =
          activeIdx >= 0 &&
          (iteration >= LOOP_TRACK_COORDS.length || item.idx <= activeIdx);

        const nodeTip: IsoTooltipInfo = {
          id: `loop-node-${item.idx}`,
          title: `Trạm lặp #${item.idx + 1}`,
          badge: isCurrent ? 'Đang chạy' : isLit ? 'Đã đi qua' : 'Chưa tới',
          badgeTone: isCurrent ? 'amber' : isLit ? 'emerald' : 'slate',
          detail: loopInfo
            ? `Vòng lặp: ${loopInfo.label} (nhịp hiện tại: ${badgeText}).`
            : 'Mỗi trạm đại diện cho một bước trên đường ray lặp.',
        };

        const slab = isoCubeFaces(cx, cy, 66, 33, 12);
        const nextCoord = LOOP_TRACK_COORDS[(item.idx + 1) % LOOP_TRACK_COORDS.length];
        const nextP = projectIso(nextCoord.x, nextCoord.y, 0);
        const vx = nextP.sx - p.sx;
        const vy = nextP.sy - p.sy;
        const len = Math.hypot(vx, vy) || 1;
        const ux = (vx / len) * 9;
        const uy = (vy / len) * 9;

        return (
          <g key={`tile-${item.idx}`} {...interactiveProps(nodeTip)}>
            <polygon
              points={slab.top}
              fill={
                isCurrent
                  ? 'var(--accent-amber-soft)'
                  : isLit
                    ? 'var(--accent-emerald-soft)'
                    : 'var(--iso-top)'
              }
              stroke={
                isCurrent
                  ? 'var(--accent-amber)'
                  : isLit
                    ? 'var(--accent-emerald)'
                    : 'var(--border-subtle)'
              }
              strokeWidth={isCurrent ? 1.8 : 1}
            />
            <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
            <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />

            <path
              d={`M ${cx - ux} ${cy - uy} L ${cx + ux} ${cy + uy}`}
              stroke={
                isCurrent
                  ? 'var(--accent-amber)'
                  : isLit
                    ? 'var(--accent-emerald)'
                    : 'var(--text-subtle)'
              }
              strokeWidth={2}
              strokeLinecap="round"
              opacity={0.75}
            />
            <circle
              cx={cx + ux}
              cy={cy + uy}
              r={2.5}
              fill={
                isCurrent
                  ? 'var(--accent-amber)'
                  : isLit
                    ? 'var(--accent-emerald)'
                    : 'var(--text-subtle)'
              }
            />
          </g>
        );
      })}

      {/* Travelling 2.5D Loop Variable Cube riding along the track */}
      {runnerVar ? (
        (() => {
          const style = getTypeStyle(runnerVar.value);
          const valText = formatPyValue(runnerVar.value);
          const isChanged = changedSet.has(runnerVar.name);
          return (
            <g
              data-testid="loop-runner-var"
              {...interactiveProps({
                id: `loop-runner-${runnerVar.name}`,
                title: `Biến chạy ${runnerVar.name}`,
                badge: style.typeName,
                badgeTone: style.badgeTone,
                valueText: valText,
                detail: `Khối biến '${runnerVar.name} = ${valText}' đang di chuyển qua từng trạm trên đường ray vòng lặp.`,
              })}
              style={{
                cursor: 'pointer',
                transform: `translate(${runnerX}px, ${runnerY - 22}px)`,
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <ShadedCube
                cx={0}
                cy={0}
                w={38}
                h={19}
                depth={22}
                fill={style.fill}
                stroke={isChanged ? 'var(--accent-amber)' : '#ffffff'}
                strokeWidth={1.6}
                glowFilter={`url(#${glowId})`}
              />
              <rect
                x={-34}
                y={-28}
                width={68}
                height={18}
                rx={9}
                fill="var(--bg-elevated)"
                stroke={style.fill}
                strokeWidth={1.4}
              />
              <text
                x={0}
                y={-16}
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {truncateText(`${runnerVar.name}=${valText}`, 10)}
              </text>
            </g>
          );
        })()
      ) : activeIdx >= 0 ? (
        <g filter={`url(#${glowId})`}>
          <circle
            cx={runnerX}
            cy={runnerY - 10}
            r={8}
            fill="var(--accent-amber)"
            stroke="var(--bg-elevated)"
            strokeWidth={2}
          />
        </g>
      ) : null}

      {/* Side 2.5D Accumulator / State Variable Pedestals */}
      {hasSideShelf && (
        <g data-testid="loop-var-shelf">
          <rect
            x={452}
            y={84}
            width={162}
            height={210}
            rx={16}
            fill="var(--bg-elevated)"
            fillOpacity={0.55}
            stroke="var(--border-subtle)"
            strokeDasharray="4 3"
          />
          <text
            x={533}
            y={104}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="var(--text-muted)"
          >
            BIẾN CẬP NHẬT
          </text>
          {stateVars.map((v, idx) => {
            const style = getTypeStyle(v.value);
            const valText = formatPyValue(v.value);
            const isChanged = changedSet.has(v.name);
            const sy = 148 + idx * 62;
            return (
              <g
                key={v.name}
                data-testid={`loop-var-cube-${v.name}`}
                transform={`translate(533, ${sy})`}
                {...interactiveProps({
                  id: `loop-state-${v.name}`,
                  title: `Biến ${v.name}`,
                  badge: style.typeName,
                  badgeTone: style.badgeTone,
                  valueText: valText,
                  detail: `Biến '${v.name}' đang có giá trị ${valText} và được cập nhật qua các lượt lặp.`,
                })}
              >
                <ShadedCube
                  cx={-42}
                  cy={-4}
                  w={34}
                  h={17}
                  depth={18}
                  fill={style.fill}
                  stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
                  strokeWidth={isChanged ? 1.8 : 1}
                  glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
                />
                <rect
                  x={-16}
                  y={-18}
                  width={84}
                  height={32}
                  rx={10}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                  strokeWidth={isChanged ? 1.6 : 1}
                />
                <text
                  x={26}
                  y={-5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                  fill="var(--text-muted)"
                >
                  {truncateText(v.name, 11)}
                </text>
                <text
                  x={26}
                  y={9}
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
      )}

      {/* Loop label banner */}
      {loopInfo && (
        <g transform="translate(320, 46)">
          <rect
            x={-Math.max(82, loopInfo.label.length * 4 + 24)}
            y={-13}
            width={Math.max(164, loopInfo.label.length * 8 + 48)}
            height={26}
            rx={13}
            fill="var(--bg-elevated)"
            stroke="var(--accent-amber)"
            strokeWidth={1.4}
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
            {truncateText(loopInfo.label, 28)}
          </text>
        </g>
      )}
    </g>
  );
}
