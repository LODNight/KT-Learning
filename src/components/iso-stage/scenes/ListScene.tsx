import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { PyValue } from '@/types/trace';
import { projectIso, sortPainterOrder } from '../isoMath';
import {
  HardShadowPill,
  ISO_INK,
  type IsoTone,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  getTypeStyle,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  truncateText,
} from './labShared';

export interface ListSceneArgs {
  primaryList: { name: string; value: PyValue[]; scope: 'global' | 'local' } | null;
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

function toneForValue(val: PyValue): IsoTone {
  if (typeof val === 'number') return 'blue';
  if (typeof val === 'string') return 'amber';
  if (typeof val === 'boolean') return 'green';
  if (val === null) return 'soil';
  return 'cyan';
}

export function renderListScene({
  primaryList,
  changedSet,
  helpers,
}: ListSceneArgs): React.ReactNode {
  const { defsPrefix, interactiveProps } = helpers;

  if (!primaryList) {
    return (
      <g>
        <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={176} rx={62} h={14} tone="soil" />
        <RobotEmblem cx={320} cy={156} scale={0.92} />
        <text
          x={320}
          y={242}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="600"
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
  const headerText = `${truncateText(primaryList.name, 14)} • len = ${elements.length}`;

  const headerBanner = (
    <HardShadowPill
      cx={320}
      cy={42}
      text={headerText}
      bg="#EAF4FE"
      color="#1D4ED8"
      width={Math.max(160, headerText.length * 6.8 + 26)}
    />
  );

  if (visibleItems.length === 0) {
    return (
      <g>
        {headerBanner}
        <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={176} rx={58} h={14} tone="soil" />
        <RobotEmblem cx={320} cy={156} scale={0.9} />
        <HardShadowPill cx={320} cy={222} text="[ ]" bg="#FBF7F0" color={ISO_INK} width={54} />
        <text
          x={320}
          y={254}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="600"
        >
          Danh sách đang rỗng
        </text>
      </g>
    );
  }

  // 2D Garden Grid Mode when every visible element is itself a list (e.g., vuon = [[2,1,3],[1,4,2]])
  const is2D = visibleItems.every((item) => Array.isArray(item));
  if (is2D) {
    const rows = visibleItems.slice(0, 4) as PyValue[][];
    const maxCols = Math.min(5, Math.max(1, ...rows.map((r) => r.length)));
    const gridScale = rows.length >= 3 || maxCols >= 4 ? 0.8 : 0.94;
    const colStep = 1.28;
    const rowStep = 1.72;

    const allCells: Array<{ r: number; c: number; sx: number; sy: number }> = [];
    rows.forEach((row, r) => {
      row.slice(0, maxCols).forEach((_, c) => {
        const p = projectIso(c * colStep, r * rowStep, 0);
        allCells.push({ r, c, sx: p.sx, sy: p.sy });
      });
    });

    const minSx = Math.min(...allCells.map((p) => p.sx));
    const maxSx = Math.max(...allCells.map((p) => p.sx));
    const minSy = Math.min(...allCells.map((p) => p.sy));
    const maxSy = Math.max(...allCells.map((p) => p.sy));
    const offsetX = 328 - ((minSx + maxSx) / 2) * gridScale;
    const offsetY = 202 - ((minSy + maxSy) / 2) * gridScale;

    return (
      <g>
        {headerBanner}
        <g transform={`translate(${offsetX}, ${offsetY}) scale(${gridScale})`}>
          {/* Pass 1: Isometric garden tiles & plants */}
          {rows.map((row, r) => {
            const cols = row.slice(0, maxCols);
            const rowTip: IsoTooltipInfo = {
              id: `list-row-${r}`,
              title: `${primaryList.name}[${r}]`,
              badge: `hàng ${r}`,
              badgeTone: 'blue',
              valueText: formatPyValue(row),
              detail: `Hàng ${r} gồm ${row.length} cột. Truy cập từng ô bằng ${primaryList.name}[${r}][cot].`,
            };

            return (
              <g
                key={r}
                data-testid={`lab-list-tray-${r}`}
                {...interactiveProps(rowTip)}
              >
                {sortPainterOrder(
                  cols.map((cell, c) => ({ cell, c, x: c * colStep, y: r * rowStep, z: 0 }))
                ).map(({ cell, c, x, y }) => {
                  const p = projectIso(x, y, 0);
                  const numericVal = typeof cell === 'number' ? cell : null;
                  const cellTone: IsoTone =
                    numericVal !== null && numericVal > 0 ? 'green' : toneForValue(cell);
                  return (
                    <g key={`${r}-${c}`}>
                      <RoundedIsoBlock
                        prefix={defsPrefix}
                        cx={p.sx}
                        cy={p.sy}
                        rx={34}
                        h={14}
                        tone={cellTone}
                        activeRing={isListChanged}
                        ringColor="#10B981"
                      />
                      {numericVal !== null && numericVal > 0 && (
                        <PlantGrowth
                          cx={p.sx}
                          cy={p.sy - 2}
                          stage={Math.min(3, numericVal)}
                          scale={0.56}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Pass 2 (Layer 6): Crisp row badges & cell values above all plant canopies */}
          <g pointerEvents="none">
            {rows.map((row, r) => {
              const cols = row.slice(0, maxCols);
              const rowAnchor = projectIso(0, r * rowStep, 0);
              return (
                <g key={`labels-${r}`}>
                  {cols.map((cell, c) => {
                    const p = projectIso(c * colStep, r * rowStep, 0);
                    const cellLabel = truncateText(formatPyValue(cell), 5);
                    return (
                      <g key={`lbl-${r}-${c}`}>
                        <rect
                          x={p.sx - 13}
                          y={p.sy + 14}
                          width={26}
                          height={15}
                          rx={5}
                          fill="#FBF7F0"
                          stroke={ISO_INK}
                          strokeWidth={1.15}
                        />
                        <text
                          x={p.sx}
                          y={p.sy + 24.5}
                          textAnchor="middle"
                          fill={ISO_INK}
                          fontSize="9.5"
                          fontWeight="800"
                          className="font-mono"
                        >
                          {cellLabel}
                        </text>
                      </g>
                    );
                  })}
                  <g transform={`translate(${rowAnchor.sx - 46}, ${rowAnchor.sy + 8})`}>
                    <rect x={-14} y={-9} width={28} height={18} rx={5} fill={ISO_INK} />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="800"
                      className="font-mono"
                    >
                      [{r}]
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </g>

        <text
          x={320}
          y={330}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="600"
        >
          Lưới 2 chiều: truy cập từng ô theo [hàng][cột]
        </text>
      </g>
    );
  }

  // 1D Indexed Tray Mode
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
  const offsetY = 200 - midSy * scale;

  return (
    <g>
      {headerBanner}
      <g transform={`translate(${offsetX}, ${offsetY}) scale(${scale})`}>
        {sortPainterOrder(coords).map(({ el, idx, x, y }) => {
          const p = projectIso(x, y, 0);
          const style = getTypeStyle(el);
          const tone = toneForValue(el);
          const formatted = formatPyValue(el);
          const shortVal = truncateText(formatted, 8);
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
              {/* Rounded soil tray pedestal */}
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={p.sx}
                cy={p.sy - 2}
                rx={36}
                h={12}
                tone="soil"
                activeRing={isListChanged}
                ringColor="#2563EB"
              />

              {/* Lifted element block */}
              <g
                style={{
                  transform: `translateY(${-lift}px)`,
                  transition: 'transform 260ms ease',
                }}
              >
                <RoundedIsoBlock
                  prefix={defsPrefix}
                  cx={p.sx}
                  cy={p.sy - 24}
                  rx={24}
                  h={18}
                  tone={tone}
                />
                <HardShadowPill
                  cx={p.sx}
                  cy={p.sy - 27}
                  text={shortVal}
                  bg="#FBF7F0"
                  color={ISO_INK}
                  width={Math.max(40, shortVal.length * 6.8 + 16)}
                />
              </g>

              {/* Crisp dark ink index badge [idx] */}
              <g transform={`translate(${p.sx - 18}, ${p.sy + 24})`}>
                <rect x={-14} y={-9} width={28} height={18} rx={5} fill={ISO_INK} />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="800"
                  className="font-mono"
                >
                  [{idx}]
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
