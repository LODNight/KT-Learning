import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso } from '../isoMath';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  ShadedCube,
  truncateText,
} from './labShared';

export interface BranchingSceneArgs {
  step: TraceStep | null;
  vars: LabVarEntry[];
  helpers: LabSceneHelpers;
}

export function renderBranchingScene({
  step,
  vars,
  helpers,
}: BranchingSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const cond = step?.conditionEval;
  const isTrue = cond?.result === true;
  const isFalse = cond?.result === false;
  const exprLabel = truncateText(cond?.expr ?? 'điều kiện', 24);

  const originX = 320;
  const originY = 172;
  const toScreen = (x: number, y: number, z = 0) => {
    const p = projectIso(x, y, z);
    return { sx: originX + p.sx, sy: originY + p.sy };
  };

  const gatePos = toScreen(0, 0);
  const inputTiles = [toScreen(-1.7, 0), toScreen(-0.85, 0)];
  const trueTiles = [toScreen(1.05, 0), toScreen(2.0, 0)];
  const falseTiles = [toScreen(0, 1.05), toScreen(0, 2.0)];

  const signalColor = isTrue
    ? 'var(--accent-emerald)'
    : isFalse
      ? 'var(--accent-rose)'
      : 'var(--accent-amber)';
  const signalText = isTrue ? 'True' : isFalse ? 'False' : 'Chờ';

  const gateTip: IsoTooltipInfo = {
    id: 'branch-gate',
    title: 'Cổng logic kiểm tra',
    badge: signalText,
    badgeTone: isTrue ? 'emerald' : isFalse ? 'rose' : 'amber',
    valueText: cond?.expr ?? 'Chưa đánh giá điều kiện',
    detail: cond
      ? `Biểu thức '${cond.expr}' cho kết quả ${signalText} → năng lượng chảy sang nhánh ${
          isTrue ? 'Đúng' : 'Sai'
        }.`
      : 'Khi gặp câu lệnh if / elif, cổng logic sẽ kiểm tra điều kiện tại đây.',
  };

  const trueTip: IsoTooltipInfo = {
    id: 'branch-true',
    title: 'Nhánh Đúng (True)',
    badge: isTrue ? 'Đang mở' : 'Đang tắt',
    badgeTone: 'emerald',
    detail: isTrue
      ? 'Điều kiện đúng! Chương trình thực thi khối lệnh bên trong if.'
      : 'Cầu năng lượng nhánh Đúng đang tạm ngắt ở bước này.',
  };

  const falseTip: IsoTooltipInfo = {
    id: 'branch-false',
    title: 'Nhánh Sai (False)',
    badge: isFalse ? 'Đang mở' : 'Đang tắt',
    badgeTone: 'rose',
    detail: isFalse
      ? 'Điều kiện sai! Chương trình bỏ qua if và rẽ sang elif / else.'
      : 'Cầu năng lượng nhánh Sai đang tạm ngắt ở bước này.',
  };

  return (
    <g>
      {/* Input track */}
      {inputTiles.map((pt, i) => {
        const slab = isoCubeFaces(pt.sx, pt.sy, 64, 32, 12);
        return (
          <g key={`in-${i}`}>
            <polygon points={slab.top} fill="var(--iso-top)" stroke="var(--border-subtle)" />
            <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
            <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
            <line
              x1={pt.sx - 12}
              y1={pt.sy - 6}
              x2={pt.sx + 12}
              y2={pt.sy + 6}
              stroke="var(--accent-blue)"
              strokeWidth={3}
              strokeLinecap="round"
              opacity={0.75}
            />
          </g>
        );
      })}

      {/* True Bridge (East / lower-right) */}
      <g {...interactiveProps(trueTip)} opacity={isFalse ? 0.42 : 1}>
        {trueTiles.map((pt, i) => (
          <g
            key={`true-${i}`}
            style={{
              transform: `translateY(${isTrue ? -4 : 0}px)`,
              transition: 'transform 260ms ease',
            }}
          >
            <ShadedCube
              cx={pt.sx}
              cy={pt.sy}
              w={64}
              h={32}
              depth={12}
              fill={isTrue ? 'var(--accent-emerald)' : 'var(--iso-top)'}
              stroke={isTrue ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
              glowFilter={isTrue ? `url(#${softGlowId})` : undefined}
            />
          </g>
        ))}
        <g transform={`translate(${trueTiles[1].sx + 8}, ${trueTiles[1].sy + 32})`}>
          <rect
            x={-42}
            y={-10}
            width={84}
            height={20}
            rx={10}
            fill={isTrue ? 'var(--accent-emerald)' : 'var(--bg-elevated)'}
            stroke="var(--accent-emerald)"
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill={isTrue ? '#FFFFFF' : 'var(--accent-emerald)'}
          >
            Đúng (True)
          </text>
        </g>
      </g>

      {/* False Bridge (South / lower-left) */}
      <g {...interactiveProps(falseTip)} opacity={isTrue ? 0.42 : 1}>
        {falseTiles.map((pt, i) => (
          <g
            key={`false-${i}`}
            style={{
              transform: `translateY(${isFalse ? -4 : 0}px)`,
              transition: 'transform 260ms ease',
            }}
          >
            <ShadedCube
              cx={pt.sx}
              cy={pt.sy}
              w={64}
              h={32}
              depth={12}
              fill={isFalse ? 'var(--accent-rose)' : 'var(--iso-top)'}
              stroke={isFalse ? 'var(--accent-rose)' : 'var(--border-subtle)'}
              glowFilter={isFalse ? `url(#${softGlowId})` : undefined}
            />
          </g>
        ))}
        <g transform={`translate(${falseTiles[1].sx - 8}, ${falseTiles[1].sy + 32})`}>
          <rect
            x={-38}
            y={-10}
            width={76}
            height={20}
            rx={10}
            fill={isFalse ? 'var(--accent-rose)' : 'var(--bg-elevated)'}
            stroke="var(--accent-rose)"
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill={isFalse ? '#FFFFFF' : 'var(--accent-rose)'}
          >
            Sai (False)
          </text>
        </g>
      </g>

      {/* Central Logic Gate */}
      <g
        data-testid="lab-logic-gate"
        data-result={cond ? String(cond.result) : 'idle'}
        {...interactiveProps(gateTip)}
      >
        <ellipse cx={gatePos.sx} cy={gatePos.sy + 20} rx={52} ry={16} fill="rgba(15,23,42,0.1)" />
        <ShadedCube
          cx={gatePos.sx}
          cy={gatePos.sy}
          w={82}
          h={41}
          depth={15}
          fill="var(--iso-top)"
          stroke="var(--border-strong)"
        />
        {/* Twin pillars */}
        <ShadedCube
          cx={gatePos.sx - 24}
          cy={gatePos.sy - 40}
          w={18}
          h={9}
          depth={42}
          fill="var(--iso-wall-top)"
          stroke="var(--border-strong)"
        />
        <ShadedCube
          cx={gatePos.sx + 24}
          cy={gatePos.sy - 40}
          w={18}
          h={9}
          depth={42}
          fill="var(--iso-wall-top)"
          stroke="var(--border-strong)"
        />
        {/* Top signal arch */}
        <ShadedCube
          cx={gatePos.sx}
          cy={gatePos.sy - 56}
          w={64}
          h={24}
          depth={14}
          fill={signalColor}
          stroke="rgba(255,255,255,0.5)"
          glowFilter={`url(#${glowId})`}
        />
        {/* Glowing beacon orb */}
        <circle
          cx={gatePos.sx}
          cy={gatePos.sy - 74}
          r={9}
          fill={signalColor}
          stroke="var(--bg-elevated)"
          strokeWidth={2}
          filter={`url(#${glowId})`}
        />

        {/* Expression plaque */}
        <g transform={`translate(${gatePos.sx}, ${gatePos.sy - 102})`}>
          <rect
            x={-Math.max(62, exprLabel.length * 4 + 34)}
            y={-14}
            width={Math.max(124, exprLabel.length * 8 + 68)}
            height={26}
            rx={13}
            fill="var(--bg-elevated)"
            stroke={signalColor}
            strokeWidth={1.6}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fill="var(--text-ink)"
            fontSize="11.5"
            fontWeight="700"
            className="font-mono"
          >
            {exprLabel} → {signalText}
          </text>
        </g>
      </g>

      {/* Compact variable snapshot */}
      {vars.slice(0, 3).map((v, idx) => (
        <g key={v.name} transform={`translate(${110 + idx * 116}, 318)`}>
          <rect
            x={-52}
            y={-11}
            width={104}
            height={22}
            rx={8}
            fill="var(--bg-elevated)"
            stroke="var(--border-subtle)"
          />
          <text
            x={0}
            y={3.5}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10.5"
            fontWeight="600"
            className="font-mono"
          >
            {truncateText(`${v.name}=${formatPyValue(v.value)}`, 14)}
          </text>
        </g>
      ))}
    </g>
  );
}
