import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { PyValue } from '@/types/trace';
import {
  isoCubeFaces,
  isoDiamondPoints,
  projectIso,
  sortPainterOrder,
} from '../isoMath';
import {
  getTypeStyle,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  ShadedCube,
  truncateText,
} from './labShared';

export interface ListSceneArgs {
  primaryList: { name: string; value: PyValue[]; scope: 'global' | 'local' } | null;
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

export function renderListScene({
  primaryList,
  changedSet,
  helpers,
}: ListSceneArgs): React.ReactNode {
  const { softGlowId, interactiveProps } = helpers;

  if (!primaryList) {
    return (
      <g>
        <ellipse cx={320} cy={204} rx={88} ry={20} fill="rgba(15,23,42,0.08)" />
        <ShadedCube
          cx={320}
          cy={180}
          w={136}
          h={68}
          depth={14}
          fill="var(--iso-top)"
          stroke="var(--border-subtle)"
        />
        <polygon
          points={isoDiamondPoints(320, 180, 96, 48)}
          fill="none"
          stroke="#8B5CF6"
          strokeDasharray="4 4"
          opacity={0.7}
        />
        <text
          x={320}
          y={238}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="500"
        >
          Chưa có danh sách (list) nào trong bước này
        </text>
      </g>
    );
  }

  const elements = primaryList.value;
  const isListChanged = changedSet.has(primaryList.name);
  const maxVisible = 8;
  const visibleItems = elements.slice(0, maxVisible);
  const overflow = elements.length - visibleItems.length;

  const headerBanner = (
    <g transform="translate(320, 52)">
      <rect
        x={-110}
        y={-13}
        width={220}
        height={26}
        rx={13}
        fill="var(--bg-elevated)"
        stroke="#8B5CF6"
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
        {truncateText(primaryList.name, 14)} • len = {elements.length}
      </text>
    </g>
  );

  if (visibleItems.length === 0) {
    return (
      <g>
        {headerBanner}
        <ShadedCube
          cx={320}
          cy={186}
          w={120}
          h={60}
          depth={14}
          fill="var(--iso-top)"
          stroke="#8B5CF6"
        />
        <text
          x={320}
          y={190}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="13"
          fontWeight="700"
          className="font-mono"
        >
          [ ]
        </text>
        <text
          x={320}
          y={246}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="500"
        >
          Danh sách đang rỗng
        </text>
      </g>
    );
  }

  const count = visibleItems.length;
  const stepX = count > 5 ? 0.96 : 1.15;
  const scale = count > 6 ? 0.8 : count > 4 ? 0.9 : 1;

  const coords = visibleItems.map((el, idx) => ({
    el,
    idx,
    x: idx * stepX,
    y: 0,
    z: isListChanged ? 0.2 : 0,
  }));
  const pts = coords.map((c) => projectIso(c.x, c.y, 0));
  const midSx = (pts[0].sx + pts[pts.length - 1].sx) / 2;
  const midSy = (pts[0].sy + pts[pts.length - 1].sy) / 2;
  const offsetX = 320 - midSx * scale;
  const offsetY = 196 - midSy * scale;

  return (
    <g>
      {headerBanner}
      <g transform={`translate(${offsetX}, ${offsetY}) scale(${scale})`}>
        {sortPainterOrder(coords).map(({ el, idx, x, y }) => {
          const p = projectIso(x, y, 0);
          const style = getTypeStyle(el);
          const formatted = formatPyValue(el);
          const shortVal = truncateText(formatted, 8);
          const tray = isoCubeFaces(p.sx, p.sy, 68, 34, 14);
          const lift = isListChanged ? 5 : 0;

          const tip: IsoTooltipInfo = {
            id: `list-tray-${idx}`,
            title: `${primaryList.name}[${idx}]`,
            badge: style.typeName,
            badgeTone: style.badgeTone,
            valueText: formatted,
            detail: `Phần tử ở chỉ số ${idx} trong danh sách '${primaryList.name}' (kiểu ${style.labelVi}).`,
          };

          return (
            <g
              key={idx}
              data-testid={`lab-list-tray-${idx}`}
              {...interactiveProps(tip)}
            >
              <ellipse cx={p.sx} cy={p.sy + 22} rx={42} ry={12} fill="rgba(15,23,42,0.09)" />
              <polygon
                points={tray.top}
                fill="var(--iso-top)"
                stroke={isListChanged ? '#8B5CF6' : 'var(--border-subtle)'}
                strokeWidth={isListChanged ? 1.5 : 1}
              />
              <polygon points={tray.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
              <polygon points={tray.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />

              {/* Recessed compartment */}
              <polygon
                points={isoDiamondPoints(p.sx, p.sy, 52, 26)}
                fill="var(--bg-subtle)"
                stroke="var(--border-strong)"
                strokeOpacity={0.55}
              />

              {/* Element cube */}
              <g
                style={{
                  transform: `translateY(${-lift}px)`,
                  transition: 'transform 260ms ease',
                }}
              >
                <ShadedCube
                  cx={p.sx}
                  cy={p.sy - 20}
                  w={44}
                  h={22}
                  depth={22}
                  fill={style.fill}
                  stroke="rgba(255,255,255,0.45)"
                  glowFilter={isListChanged ? `url(#${softGlowId})` : undefined}
                />
                <g transform={`translate(${p.sx}, ${p.sy - 21})`}>
                  <rect
                    x={-Math.max(18, shortVal.length * 4 + 8)}
                    y={-10}
                    width={Math.max(36, shortVal.length * 8 + 16)}
                    height={18}
                    rx={9}
                    fill="var(--bg-elevated)"
                    fillOpacity={0.95}
                    stroke="var(--border-subtle)"
                  />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    fill="var(--text-ink)"
                    fontSize="11"
                    fontWeight="700"
                    className="font-mono"
                  >
                    {shortVal}
                  </text>
                </g>
              </g>

              {/* Index badge */}
              <g transform={`translate(${p.sx - 18}, ${p.sy + 21})`}>
                <rect
                  x={-13}
                  y={-9}
                  width={26}
                  height={17}
                  rx={5}
                  fill="#8B5CF6"
                />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="800"
                  className="font-mono"
                >
                  {idx}
                </text>
              </g>
            </g>
          );
        })}
      </g>

      {overflow > 0 && (
        <text
          x={590}
          y={324}
          textAnchor="end"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="600"
        >
          +{overflow} phần tử khác
        </text>
      )}
    </g>
  );
}
