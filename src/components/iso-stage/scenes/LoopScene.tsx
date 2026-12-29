import React from 'react';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso, sortPainterOrder } from '../isoMath';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  ShadedCube,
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
  helpers: LabSceneHelpers;
}

export function renderLoopScene({ step, helpers }: LoopSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const loopInfo = step?.loopInfo;
  const iteration = loopInfo?.iteration ?? 0;
  const total = loopInfo?.total;
  const activeIdx = iteration > 0 ? (iteration - 1) % LOOP_TRACK_COORDS.length : -1;
  const badgeText = loopInfo
    ? total !== undefined
      ? `${iteration}/${total}`
      : `Lần ${iteration}`
    : 'Chờ';

  const centerProjected = projectIso(1, 1, 0);
  const offsetX = 320 - centerProjected.sx;
  const offsetY = 188 - centerProjected.sy;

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

            {/* Direction chevron */}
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

            {/* Active progress orb */}
            {isCurrent && (
              <g filter={`url(#${glowId})`}>
                <circle
                  cx={cx}
                  cy={cy - 10}
                  r={8}
                  fill="var(--accent-amber)"
                  stroke="var(--bg-elevated)"
                  strokeWidth={2}
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Loop label banner */}
      {loopInfo && (
        <g transform="translate(320, 48)">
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
