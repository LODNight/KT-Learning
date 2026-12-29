import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import {
  isoCubeFaces,
  isoDiamondPoints,
  projectIso,
  sortPainterOrder,
} from '../isoMath';
import {
  DEFAULT_LAB_VIEWBOX,
  getTypeStyle,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  type LabViewBox,
  ShadedCube,
  truncateText,
} from './labShared';

export interface VariablesSceneArgs {
  step: TraceStep | null;
  vars: LabVarEntry[];
  changedSet: Set<string>;
  stableVarNames: string[];
  everHasOutput: boolean;
  layoutMode: 'grid' | 'row';
  helpers: LabSceneHelpers;
}

export function renderVariablesScene({
  step,
  vars,
  changedSet,
  stableVarNames,
  everHasOutput,
  layoutMode,
  helpers,
}: VariablesSceneArgs): {
  content: React.ReactNode;
  viewBox: LabViewBox;
} {
  const { glowId, softGlowId, beamPathId, interactiveProps } = helpers;

  if (vars.length === 0) {
    const cx = 320;
    const cy = 182;
    const slab = isoCubeFaces(cx, cy, 106, 53, 14);
    return {
      viewBox: DEFAULT_LAB_VIEWBOX,
      content: (
        <g>
          <ellipse cx={cx} cy={cy + 26} rx={68} ry={18} fill="rgba(15,23,42,0.08)" />
          <polygon points={slab.top} fill="var(--iso-top)" stroke="var(--border-subtle)" />
          <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
          <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
          <polygon
            points={isoDiamondPoints(cx, cy, 72, 36)}
            fill="none"
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
          />
          <text
            x={cx}
            y={cy + 64}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="12"
            fontWeight="500"
          >
            Chưa có biến nào được khởi tạo
          </text>
        </g>
      ),
    };
  }

  const visible = vars.slice(0, 8);
  const overflow = vars.length - visible.length;

  // Build permanent slot coordinates from stableVarNames so camera never jumps between steps
  const slotNames =
    stableVarNames.length >= visible.length
      ? stableVarNames
      : visible.map((v) => v.name);
  const totalSlots = Math.max(1, slotNames.length);
  const slotCoords = new Map<string, { cx: number; cy: number; x: number; y: number }>();

  if (layoutMode === 'row') {
    const stepX = 148;
    slotNames.forEach((name, idx) => {
      slotCoords.set(name, { cx: idx * stepX, cy: 0, x: idx, y: 0 });
    });
  } else {
    const cols =
      totalSlots <= 2 ? totalSlots : totalSlots <= 4 ? 2 : totalSlots <= 6 ? 3 : 4;
    const spacing = 3.25;
    slotNames.forEach((name, idx) => {
      const gx = (idx % cols) * spacing;
      const gy = Math.floor(idx / cols) * spacing;
      const pos = projectIso(gx, gy, 0);
      slotCoords.set(name, { cx: pos.sx, cy: pos.sy, x: gx, y: gy });
    });
  }

  const allSlotValues = Array.from(slotCoords.values());
  const rawMinCx = Math.min(...allSlotValues.map((p) => p.cx));
  const rawMaxCx = Math.max(...allSlotValues.map((p) => p.cx));
  const rawMinCy = Math.min(...allSlotValues.map((p) => p.cy));
  const rawMaxCy = Math.max(...allSlotValues.map((p) => p.cy));

  const positioned = sortPainterOrder(
    visible.map((item, idx) => {
      const slot = slotCoords.get(item.name) ?? { cx: idx * 148, cy: 0, x: idx, y: 0 };
      return {
        item,
        cx: slot.cx,
        cy: slot.cy,
        x: slot.x,
        y: slot.y,
        z: changedSet.has(item.name) ? 0.35 : 0,
      };
    })
  );

  const hasConsoleOutput = Boolean(step && step.output.length > 0);
  const isPrintEvent = step?.event === 'print';
  const lastOutputLine = hasConsoleOutput ? step!.output[step!.output.length - 1] : '';

  const consolePos =
    hasConsoleOutput || everHasOutput
      ? {
          cx: rawMaxCx + 156,
          cy: Math.round((rawMinCy + rawMaxCy) / 2),
        }
      : null;

  // Match the source variable cube being printed on print() steps
  const printSourceNode =
    isPrintEvent && consolePos
      ? positioned.find((p) => formatPyValue(p.item.value) === lastOutputLine) ??
        positioned.find((p) => changedSet.has(p.item.name)) ??
        positioned[positioned.length - 1]
      : null;

  const minCx = rawMinCx;
  const maxCx = consolePos ? Math.max(rawMaxCx, consolePos.cx) : rawMaxCx;
  const minCy = rawMinCy;
  const maxCy = consolePos ? Math.max(rawMaxCy, consolePos.cy) : rawMaxCy;

  const padX = 86;
  const padTop = 104;
  const padBottom = 64;

  const rawW = maxCx - minCx + padX * 2;
  const rawH = maxCy - minCy + padTop + padBottom;
  const targetAspect = 640 / 360;

  let viewW = Math.max(500, rawW);
  let viewH = Math.max(280, rawH);
  if (viewW / viewH < targetAspect) {
    viewW = Math.round(viewH * targetAspect);
  } else if (viewW / viewH > targetAspect * 1.45) {
    viewH = Math.round(viewW / (targetAspect * 1.45));
  }

  const centerX = (minCx + maxCx) / 2;
  const centerY = (minCy + maxCy) / 2 - (padTop - padBottom) / 2;
  const viewBox = {
    minX: Math.round(centerX - viewW / 2),
    minY: Math.round(centerY - viewH / 2),
    width: Math.round(viewW),
    height: Math.round(viewH),
  };

  const consoleTip: IsoTooltipInfo | null =
    hasConsoleOutput && consolePos
      ? {
          id: 'lab-console-station',
          title: 'Trạm Console (print)',
          badge: 'output',
          badgeTone: 'emerald',
          valueText: lastOutputLine || '(trống)',
          detail: `Đang hiển thị ${step!.output.length} dòng kết quả in ra màn hình.`,
        }
      : null;

  const beamD =
    isPrintEvent && printSourceNode && consolePos
      ? `M ${printSourceNode.cx + 24} ${printSourceNode.cy - 22} Q ${
          (printSourceNode.cx + consolePos.cx) / 2
        } ${Math.min(printSourceNode.cy, consolePos.cy) - 58} ${
          consolePos.cx - 38
        } ${consolePos.cy - 22}`
      : '';

  return {
    viewBox,
    content: (
      <g>
        {/* Subtle connecting rail in single-row mode */}
        {layoutMode === 'row' && positioned.length > 1 && (
          <line
            x1={positioned[0].cx}
            y1={6}
            x2={positioned[positioned.length - 1].cx}
            y2={6}
            stroke="var(--border-strong)"
            strokeWidth={2}
            strokeDasharray="6 6"
            opacity={0.55}
          />
        )}

        {positioned.map(({ item: node, cx, cy }) => {
          const isChanged = changedSet.has(node.name);
          const isPrintSource = printSourceNode?.item.name === node.name;
          const lift = isChanged ? 12 : isPrintSource ? 6 : 0;
          const style = getTypeStyle(node.value);
          const formatted = formatPyValue(node.value);
          const displayVal = truncateText(formatted, 11);
          const displayName = truncateText(node.name, 13);
          const pedestal = isoCubeFaces(0, 0, 80, 40, 12);

          const tip: IsoTooltipInfo = {
            id: `var-${node.name}`,
            title: `Biến ${node.name}`,
            badge: style.typeName,
            badgeTone: style.badgeTone,
            valueText: formatted,
            detail: `${style.labelVi} • Phạm vi: ${
              node.scope === 'local' ? 'cục bộ (trong hàm)' : 'toàn cục'
            }${isChanged ? ' • Vừa cập nhật ở bước này!' : ''}${
              isPrintSource ? ' • Đang gửi giá trị ra Console!' : ''
            }`,
          };

          return (
            <g
              key={node.name}
              data-testid={`lab-var-${node.name}`}
              data-changed={String(isChanged)}
              {...interactiveProps(tip)}
              style={{
                cursor: 'pointer',
                transform: `translate(${cx}px, ${cy}px)`,
                transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <g style={{ animation: 'isoCubeSpawn 380ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                {/* Soft base shadow */}
                <ellipse
                  cx={0}
                  cy={20}
                  rx={48}
                  ry={14}
                  fill="rgba(15,23,42,0.09)"
                />
                {/* Pedestal tile */}
                <polygon
                  points={pedestal.top}
                  fill="var(--iso-top)"
                  stroke={
                    isPrintSource
                      ? 'var(--accent-emerald)'
                      : isChanged
                        ? style.fill
                        : 'var(--border-subtle)'
                  }
                  strokeWidth={isChanged || isPrintSource ? 1.6 : 1}
                />
                <polygon
                  points={pedestal.left}
                  fill="var(--iso-left)"
                  stroke="var(--border-subtle)"
                />
                <polygon
                  points={pedestal.right}
                  fill="var(--iso-right)"
                  stroke="var(--border-subtle)"
                />

                {/* Socket ring */}
                <polygon
                  points={isoDiamondPoints(0, 0, 60, 30)}
                  fill={
                    isChanged || isPrintSource
                      ? 'var(--accent-emerald-soft)'
                      : 'var(--bg-subtle)'
                  }
                  stroke={
                    isChanged || isPrintSource
                      ? 'var(--accent-emerald)'
                      : 'var(--border-strong)'
                  }
                  strokeOpacity={isChanged || isPrintSource ? 0.9 : 0.55}
                />

                {/* Active glow halo */}
                {(isChanged || isPrintSource) && (
                  <ellipse
                    cx={0}
                    cy={-2}
                    rx={34}
                    ry={16}
                    fill="none"
                    stroke={isPrintSource ? 'var(--accent-emerald)' : style.fill}
                    strokeWidth={2}
                    opacity={0.8}
                    filter={`url(#${softGlowId})`}
                  />
                )}

                {/* Energy cube */}
                <g
                  style={{
                    transform: `translateY(${-lift}px)`,
                    transition: 'transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                  }}
                >
                  <ShadedCube
                    cx={0}
                    cy={-26}
                    w={50}
                    h={25}
                    depth={28}
                    fill={style.fill}
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={1}
                    glowFilter={isChanged || isPrintSource ? `url(#${glowId})` : undefined}
                  />

                  {/* Value badge floating sharply over cube top (pops softly when value changes) */}
                  <g transform="translate(0, -30)">
                    <g
                      key={`${node.name}-${formatted}`}
                      style={
                        isChanged
                          ? { animation: 'isoValuePop 320ms cubic-bezier(0.34, 1.56, 0.64, 1)' }
                          : undefined
                      }
                    >
                      <rect
                        x={-Math.max(24, displayVal.length * 4.4 + 10)}
                        y={-11}
                        width={Math.max(48, displayVal.length * 8.8 + 20)}
                        height={20}
                        rx={10}
                        fill="var(--bg-elevated)"
                        fillOpacity={0.96}
                        stroke={
                          isPrintSource
                            ? 'var(--accent-emerald)'
                            : isChanged
                              ? style.fill
                              : 'var(--border-subtle)'
                        }
                        strokeWidth={isChanged || isPrintSource ? 1.5 : 1}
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
                        {displayVal}
                      </text>
                    </g>
                  </g>

                  {(isChanged || isPrintSource) && (
                    <circle
                      cx={24}
                      cy={-40}
                      r={4.5}
                      fill="var(--accent-emerald)"
                      stroke="var(--bg-elevated)"
                      strokeWidth={1.5}
                    />
                  )}
                </g>

                {/* Variable name plaque clearly below pedestal */}
                <g transform="translate(0, 36)">
                  <rect
                    x={-Math.max(32, displayName.length * 4 + 14)}
                    y={-10}
                    width={Math.max(64, displayName.length * 8 + 28)}
                    height={20}
                    rx={7}
                    fill="var(--bg-elevated)"
                    stroke={
                      isPrintSource
                        ? 'var(--accent-emerald)'
                        : isChanged
                          ? style.fill
                          : 'var(--border-subtle)'
                    }
                    strokeWidth={isChanged || isPrintSource ? 1.4 : 1}
                  />
                  <circle cx={-Math.max(24, displayName.length * 4 + 6)} cy={0} r={3} fill={style.fill} />
                  <text
                    x={4}
                    y={3.5}
                    textAnchor="middle"
                    fill="var(--text-ink)"
                    fontSize="10.5"
                    fontWeight="600"
                    className="font-mono"
                  >
                    {displayName}
                  </text>
                </g>
              </g>
            </g>
          );
        })}

        {/* Energy beam + flying orb from printed variable cube -> 2.5D Console Monitor Station */}
        {isPrintEvent && printSourceNode && consolePos && beamD && (
          <g data-testid="lab-print-beam" pointerEvents="none">
            <path
              id={beamPathId}
              d={beamD}
              fill="none"
              stroke="var(--accent-emerald)"
              strokeWidth={2.5}
              strokeDasharray="6 5"
              strokeLinecap="round"
              style={{ animation: 'isoBeamFlow 0.85s linear infinite' }}
              filter={`url(#${softGlowId})`}
            />
            <circle
              data-testid="lab-print-orb"
              r={5}
              fill="var(--accent-emerald)"
              stroke="var(--bg-elevated)"
              strokeWidth={1.5}
              filter={`url(#${glowId})`}
            >
              <animateMotion dur="0.75s" repeatCount="indefinite" path={beamD} />
            </circle>
            <circle
              cx={consolePos.cx - 38}
              cy={consolePos.cy - 22}
              r={3.5}
              fill="var(--accent-emerald)"
            />
          </g>
        )}

        {/* 2.5D Mini Console Monitor Station */}
        {hasConsoleOutput && consolePos && consoleTip && (
          <g
            data-testid="lab-console-station"
            data-active={String(isPrintEvent)}
            {...interactiveProps(consoleTip)}
            style={{
              cursor: 'pointer',
              transform: `translate(${consolePos.cx}px, ${consolePos.cy}px)`,
              transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <g style={{ animation: 'isoCubeSpawn 360ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
              <ellipse
                cx={0}
                cy={20}
                rx={46}
                ry={13}
                fill="rgba(15,23,42,0.09)"
              />
              {(() => {
                const pad = isoCubeFaces(0, 0, 76, 38, 12);
                const screenVal = truncateText(lastOutputLine || '...', 12);
                return (
                  <>
                    <polygon
                      points={pad.top}
                      fill="var(--iso-top)"
                      stroke={isPrintEvent ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                      strokeWidth={isPrintEvent ? 1.6 : 1}
                    />
                    <polygon points={pad.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
                    <polygon points={pad.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />

                    {/* Console monitor chassis */}
                    <rect
                      x={-36}
                      y={-44}
                      width={72}
                      height={42}
                      rx={8}
                      fill="var(--bg-elevated)"
                      stroke={isPrintEvent ? 'var(--accent-emerald)' : 'var(--border-strong)'}
                      strokeWidth={isPrintEvent ? 2 : 1.3}
                      filter={isPrintEvent ? `url(#${softGlowId})` : undefined}
                    />
                    <rect
                      x={-30}
                      y={-38}
                      width={60}
                      height={30}
                      rx={5}
                      fill="#1E2430"
                    />
                    <text
                      key={`screen-${step!.output.length}-${lastOutputLine}`}
                      x={-24}
                      y={-20}
                      fill="#34D399"
                      fontSize="10"
                      fontWeight="700"
                      className="font-mono"
                    >
                      &gt; {screenVal}
                    </text>

                    {/* Station plaque */}
                    <g transform="translate(0, 36)">
                      <rect
                        x={-38}
                        y={-10}
                        width={76}
                        height={20}
                        rx={7}
                        fill="var(--bg-elevated)"
                        stroke={isPrintEvent ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                        strokeWidth={isPrintEvent ? 1.4 : 1}
                      />
                      <circle cx={-28} cy={0} r={3} fill="var(--accent-emerald)" />
                      <text
                        x={4}
                        y={3.5}
                        textAnchor="middle"
                        fill="var(--text-ink)"
                        fontSize="10.5"
                        fontWeight="600"
                        className="font-mono"
                      >
                        Console
                      </text>
                    </g>
                  </>
                );
              })()}
            </g>
          </g>
        )}

        {overflow > 0 && (
          <text
            x={viewBox.minX + viewBox.width - 16}
            y={viewBox.minY + viewBox.height - 14}
            textAnchor="end"
            fill="var(--text-muted)"
            fontSize="11"
            fontWeight="600"
          >
            +{overflow} biến khác đang ẩn
          </text>
        )}
      </g>
    ),
  };
}
