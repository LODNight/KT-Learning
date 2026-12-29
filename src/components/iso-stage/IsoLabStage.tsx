'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { formatPyValue, pyTypeName } from '@/engine/python/builtins';
import type { LabSceneType } from '@/types/content';
import type { PyValue, TraceStep } from '@/types/trace';
import {
  isoCubeFaces,
  isoDiamondPoints,
  projectIso,
  sortPainterOrder,
} from './isoMath';

interface IsoTooltipInfo {
  id: string;
  title: string;
  badge: string;
  badgeTone: 'blue' | 'amber' | 'emerald' | 'rose' | 'violet' | 'slate';
  valueText?: string;
  detail: string;
}

const SCENE_META: Record<
  LabSceneType,
  { titleVi: string; subtitleVi: string; emptyVi: string }
> = {
  variables: {
    titleVi: 'Khối năng lượng biến',
    subtitleVi: 'Biến số & Kiểu dữ liệu',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem các khối năng lượng biến xuất hiện.',
  },
  branching: {
    titleVi: 'Cổng logic rẽ nhánh',
    subtitleVi: 'if / elif / else',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem cổng logic bật đèn Đúng / Sai.',
  },
  loop: {
    titleVi: 'Đường ray vòng lặp',
    subtitleVi: 'for / while',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để theo dõi nhịp đếm trên đường ray lặp.',
  },
  list: {
    titleVi: 'Khay đánh chỉ số',
    subtitleVi: 'Danh sách (list)',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để quan sát các khay phần tử 0, 1, 2…',
  },
  function: {
    titleVi: 'Trạm hàm & Call Stack',
    subtitleVi: 'def / return',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem tham số đi vào và kết quả return.',
  },
};

const TYPE_STYLE: Record<
  string,
  { fill: string; labelVi: string; badgeTone: IsoTooltipInfo['badgeTone'] }
> = {
  int: { fill: 'var(--accent-blue)', labelVi: 'Số nguyên (int)', badgeTone: 'blue' },
  float: { fill: 'var(--accent-blue)', labelVi: 'Số thực (float)', badgeTone: 'blue' },
  str: { fill: 'var(--accent-amber)', labelVi: 'Chuỗi chữ (str)', badgeTone: 'amber' },
  bool: { fill: 'var(--accent-emerald)', labelVi: 'Logic (bool)', badgeTone: 'emerald' },
  list: { fill: '#8B5CF6', labelVi: 'Danh sách (list)', badgeTone: 'violet' },
  None: { fill: 'var(--iso-wall-top)', labelVi: 'Giá trị rỗng (None)', badgeTone: 'slate' },
};

const BADGE_CLASS: Record<IsoTooltipInfo['badgeTone'], string> = {
  blue: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  amber: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  emerald: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
  rose: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]',
  violet: 'bg-[#8B5CF6]/15 text-[#7C3AED] [[data-theme=dark]_&]:text-[#A78BFA]',
  slate: 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
};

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

function truncateText(text: string, max = 10): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function getTypeStyle(value: PyValue) {
  const typeName = pyTypeName(value);
  return {
    typeName,
    ...(TYPE_STYLE[typeName] ?? TYPE_STYLE.None),
  };
}

function mergeVariables(step: TraceStep | null): {
  all: Array<{ name: string; value: PyValue; scope: 'global' | 'local' }>;
  changedSet: Set<string>;
} {
  if (!step) return { all: [], changedSet: new Set() };
  const map = new Map<string, { value: PyValue; scope: 'global' | 'local' }>();
  for (const [name, value] of Object.entries(step.variables.global)) {
    map.set(name, { value, scope: 'global' });
  }
  if (step.variables.local) {
    for (const [name, value] of Object.entries(step.variables.local)) {
      map.set(name, { value, scope: 'local' });
    }
  }
  return {
    all: Array.from(map.entries()).map(([name, entry]) => ({
      name,
      value: entry.value,
      scope: entry.scope,
    })),
    changedSet: new Set(step.changedVars),
  };
}

interface ShadedCubeProps {
  cx: number;
  cy: number;
  w: number;
  h: number;
  depth: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  glowFilter?: string;
  highlightTop?: boolean;
}

function ShadedCube({
  cx,
  cy,
  w,
  h,
  depth,
  fill,
  stroke = 'var(--border-subtle)',
  strokeWidth = 1,
  glowFilter,
  highlightTop = true,
}: ShadedCubeProps) {
  const faces = isoCubeFaces(cx, cy, w, h, depth);
  return (
    <g filter={glowFilter}>
      <polygon
        points={faces.top}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {highlightTop && (
        <polygon
          points={isoDiamondPoints(cx, cy, w * 0.84, h * 0.84)}
          fill="rgba(255,255,255,0.2)"
          pointerEvents="none"
        />
      )}
      <polygon
        points={faces.left}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <polygon points={faces.left} fill="rgba(15,23,42,0.14)" pointerEvents="none" />
      <polygon
        points={faces.right}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <polygon points={faces.right} fill="rgba(15,23,42,0.28)" pointerEvents="none" />
    </g>
  );
}

export interface IsoLabStageProps {
  sceneType: LabSceneType;
  step: TraceStep | null;
  allSteps?: TraceStep[];
}

export function IsoLabStage({ sceneType, step, allSteps }: IsoLabStageProps) {
  const reactId = useId().replace(/:/g, '');
  const glowId = `lab-glow-${reactId}`;
  const softGlowId = `lab-soft-${reactId}`;
  const gridId = `lab-grid-${reactId}`;
  const beamPathId = `lab-beam-path-${reactId}`;

  const [hoveredTipId, setHoveredTipId] = useState<string | null>(null);
  const [pinnedTipId, setPinnedTipId] = useState<string | null>(null);
  const [selectedListName, setSelectedListName] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'row'>('grid');

  useEffect(() => {
    setHoveredTipId(null);
    setPinnedTipId(null);
  }, [sceneType]);

  const tipRegistry = new Map<string, IsoTooltipInfo>();
  const sceneMeta = SCENE_META[sceneType];
  const { all: vars, changedSet } = useMemo(() => mergeVariables(step), [step]);

  // Pre-allocated Stable Camera: lock variable slot order & console footprint across the whole run
  const { stableVarNames, everHasOutput } = useMemo(() => {
    const names: string[] = [];
    const seen = new Set<string>();
    let anyOutput = false;
    const sourceSteps = allSteps && allSteps.length > 0 ? allSteps : step ? [step] : [];
    for (const s of sourceSteps) {
      if (s.output.length > 0) anyOutput = true;
      for (const name of Object.keys(s.variables.global)) {
        if (!seen.has(name)) {
          seen.add(name);
          names.push(name);
        }
      }
      if (s.variables.local) {
        for (const name of Object.keys(s.variables.local)) {
          if (!seen.has(name)) {
            seen.add(name);
            names.push(name);
          }
        }
      }
    }
    return { stableVarNames: names.slice(0, 8), everHasOutput: anyOutput };
  }, [allSteps, step]);

  const listVars = useMemo(
    () =>
      vars.filter(
        (v): v is { name: string; value: PyValue[]; scope: 'global' | 'local' } =>
          Array.isArray(v.value)
      ),
    [vars]
  );

  const primaryList = useMemo(() => {
    if (listVars.length === 0) return null;
    if (selectedListName) {
      const explicit = listVars.find((v) => v.name === selectedListName);
      if (explicit) return explicit;
    }
    return listVars.find((v) => changedSet.has(v.name)) ?? listVars[0];
  }, [listVars, selectedListName, changedSet]);

  const interactiveProps = (info: IsoTooltipInfo) => {
    tipRegistry.set(info.id, info);
    return {
      role: 'button' as const,
      tabIndex: 0,
      style: { cursor: 'pointer' },
      'aria-label': `${info.title}: ${info.valueText ?? info.badge}`,
      onMouseEnter: () => setHoveredTipId(info.id),
      onMouseLeave: () =>
        setHoveredTipId((curr) => (curr === info.id ? null : curr)),
      onFocus: () => setHoveredTipId(info.id),
      onBlur: () =>
        setHoveredTipId((curr) => (curr === info.id ? null : curr)),
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        setPinnedTipId((curr) => (curr === info.id ? null : info.id));
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setPinnedTipId((curr) => (curr === info.id ? null : info.id));
        } else if (e.key === 'Escape') {
          setPinnedTipId(null);
        }
      },
    };
  };

  const renderEmptyDiorama = () => {
    const cx = 320;
    const cy = 178;
    const base = isoCubeFaces(cx, cy, 132, 66, 18);
    const pedestal = isoCubeFaces(cx, cy - 22, 68, 34, 22);
    return (
      <g>
        <ellipse cx={cx} cy={cy + 34} rx={84} ry={22} fill="rgba(15,23,42,0.08)" />
        <polygon points={base.top} fill="var(--iso-top)" stroke="var(--border-subtle)" />
        <polygon points={base.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
        <polygon points={base.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
        <polygon
          points={isoDiamondPoints(cx, cy, 102, 51)}
          fill="none"
          stroke="var(--border-strong)"
          strokeDasharray="4 4"
        />
        <g style={{ animation: 'isoFloat 3.4s ease-in-out infinite' }}>
          <polygon
            points={pedestal.top}
            fill="var(--accent-blue-soft)"
            stroke="var(--accent-blue)"
            strokeOpacity={0.65}
          />
          <polygon
            points={pedestal.left}
            fill="var(--accent-blue)"
            fillOpacity={0.28}
            stroke="var(--accent-blue)"
            strokeOpacity={0.5}
          />
          <polygon
            points={pedestal.right}
            fill="var(--accent-blue)"
            fillOpacity={0.44}
            stroke="var(--accent-blue)"
            strokeOpacity={0.5}
          />
        </g>
        <text
          x={cx}
          y={cy + 78}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="500"
        >
          {sceneMeta.emptyVi}
        </text>
      </g>
    );
  };

  const renderVariablesScene = (): {
    content: React.ReactNode;
    viewBox: { minX: number; minY: number; width: number; height: number };
  } => {
    const defaultViewBox = { minX: 0, minY: 0, width: 640, height: 360 };
    if (vars.length === 0) {
      const cx = 320;
      const cy = 182;
      const slab = isoCubeFaces(cx, cy, 106, 53, 14);
      return {
        viewBox: defaultViewBox,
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
  };

  const renderBranchingScene = () => {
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
  };

  const renderLoopScene = () => {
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
  };

  const renderListScene = () => {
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
  };

  const renderFunctionScene = () => {
    const stack = step?.callStack ?? [];
    const activeFrame = stack.length > 0 ? stack[stack.length - 1] : null;
    const isReturning = step?.event === 'return';
    const fnLabel = activeFrame ? `${activeFrame.functionName}()` : 'Chờ gọi hàm';
    const argsEntries = activeFrame ? Object.entries(activeFrame.args).slice(0, 4) : [];

    const inputTip: IsoTooltipInfo = {
      id: 'fn-input',
      title: 'Bệ tham số đầu vào',
      badge: `${argsEntries.length} tham số`,
      badgeTone: 'blue',
      valueText:
        argsEntries.length > 0
          ? argsEntries.map(([k, v]) => `${k}=${formatPyValue(v)}`).join(', ')
          : 'Không có tham số',
      detail: activeFrame
        ? `Các giá trị được truyền vào hàm ${activeFrame.functionName}() ở dòng ${activeFrame.callLine}.`
        : 'Tham số đầu vào sẽ xuất hiện ở đây khi hàm được gọi.',
    };

    const coreTip: IsoTooltipInfo = {
      id: 'fn-core',
      title: 'Trạm xử lý hàm',
      badge: activeFrame ? `Độ sâu ${stack.length}` : 'Nghỉ',
      badgeTone: 'violet',
      valueText: fnLabel,
      detail: activeFrame
        ? `Đang thực thi khung gọi '${activeFrame.functionName}' (gọi tại dòng ${activeFrame.callLine}).`
        : 'Chưa có hàm nào nằm trên ngăn xếp gọi (Call Stack).',
    };

    const returnTip: IsoTooltipInfo = {
      id: 'fn-return',
      title: 'Bệ đầu ra (return)',
      badge: isReturning ? 'Đang trả về' : 'Chờ',
      badgeTone: isReturning ? 'emerald' : 'slate',
      detail: isReturning
        ? step?.explanationVi ?? 'Hàm đang trả kết quả về nơi đã gọi.'
        : 'Bệ return sẽ sáng màu ngọc lục bảo khi hàm trả kết quả.',
    };

    return (
      <g>
        {/* Conduit beams connecting pads */}
        <line
          x1={164}
          y1={192}
          x2={278}
          y2={192}
          stroke="var(--accent-blue)"
          strokeWidth={4}
          strokeDasharray="6 4"
          opacity={activeFrame ? 0.9 : 0.3}
        />
        <line
          x1={362}
          y1={192}
          x2={474}
          y2={192}
          stroke="var(--accent-emerald)"
          strokeWidth={4}
          strokeDasharray="6 4"
          opacity={isReturning ? 1 : 0.3}
        />

        {/* Input Pad */}
        <g {...interactiveProps(inputTip)}>
          <ellipse cx={128} cy={216} rx={58} ry={16} fill="rgba(15,23,42,0.08)" />
          <ShadedCube
            cx={128}
            cy={192}
            w={92}
            h={46}
            depth={14}
            fill="var(--iso-top)"
            stroke={argsEntries.length > 0 ? 'var(--accent-blue)' : 'var(--border-subtle)'}
          />
          <text
            x={128}
            y={242}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontWeight="700"
          >
            Đầu vào (args)
          </text>
          {argsEntries.length === 0 ? (
            <text
              x={128}
              y={196}
              textAnchor="middle"
              fill="var(--text-subtle)"
              fontSize="10.5"
              className="font-mono"
            >
              ( )
            </text>
          ) : (
            argsEntries.slice(0, 3).map(([k, v], i) => {
              const offset = (i - (Math.min(argsEntries.length, 3) - 1) / 2) * 32;
              const val = truncateText(`${k}=${formatPyValue(v)}`, 8);
              return (
                <g key={k} transform={`translate(${128 + offset}, ${170 - i * 12})`}>
                  <ShadedCube
                    cx={0}
                    cy={0}
                    w={28}
                    h={14}
                    depth={14}
                    fill="var(--accent-blue)"
                  />
                  <rect
                    x={-26}
                    y={-22}
                    width={52}
                    height={16}
                    rx={6}
                    fill="var(--bg-elevated)"
                    stroke="var(--accent-blue)"
                    strokeWidth={1}
                  />
                  <text
                    x={0}
                    y={-11}
                    textAnchor="middle"
                    fill="var(--text-ink)"
                    fontSize="9.5"
                    fontWeight="700"
                    className="font-mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })
          )}
        </g>

        {/* Central Function Station Core */}
        <g {...interactiveProps(coreTip)}>
          <ellipse cx={320} cy={228} rx={72} ry={20} fill="rgba(15,23,42,0.1)" />
          {/* Call stack shadow plates beneath station */}
          {Array.from({ length: Math.min(stack.length, 4) }).map((_, i) => (
            <ShadedCube
              key={`stack-${i}`}
              cx={320}
              cy={208 - i * 9}
              w={116 - i * 6}
              h={58 - i * 3}
              depth={7}
              fill={i === Math.min(stack.length, 4) - 1 ? '#8B5CF6' : 'var(--iso-wall-top)'}
              stroke="rgba(255,255,255,0.35)"
            />
          ))}
          <ShadedCube
            cx={320}
            cy={168}
            w={92}
            h={46}
            depth={40}
            fill={activeFrame ? '#8B5CF6' : 'var(--iso-wall-top)'}
            stroke="rgba(255,255,255,0.48)"
            glowFilter={activeFrame ? `url(#${softGlowId})` : undefined}
          />
          {/* Floating crown crystal */}
          <polygon
            points="320,104 334,122 320,136 306,122"
            fill={isReturning ? 'var(--accent-emerald)' : '#A78BFA'}
            stroke="var(--bg-elevated)"
            strokeWidth={1.5}
            filter={`url(#${glowId})`}
          />
          {/* Function name badge */}
          <g transform="translate(320, 82)">
            <rect
              x={-Math.max(58, fnLabel.length * 4.5 + 16)}
              y={-13}
              width={Math.max(116, fnLabel.length * 9 + 32)}
              height={26}
              rx={13}
              fill="var(--bg-elevated)"
              stroke={activeFrame ? '#8B5CF6' : 'var(--border-subtle)'}
              strokeWidth={1.6}
            />
            <text
              x={0}
              y={4}
              textAnchor="middle"
              fill="var(--text-ink)"
              fontSize="12"
              fontWeight="800"
              className="font-mono"
            >
              {truncateText(fnLabel, 20)}
            </text>
          </g>
          <text
            x={320}
            y={246}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="11"
            fontWeight="700"
          >
            {activeFrame ? `Call Stack: ${stack.length} tầng` : 'Trạm Hàm'}
          </text>
        </g>

        {/* Return Output Pad */}
        <g
          data-testid="lab-return-pad"
          data-active={String(isReturning)}
          {...interactiveProps(returnTip)}
        >
          <ellipse cx={512} cy={216} rx={58} ry={16} fill="rgba(15,23,42,0.08)" />
          <ShadedCube
            cx={512}
            cy={192}
            w={92}
            h={46}
            depth={14}
            fill={isReturning ? 'var(--accent-emerald)' : 'var(--iso-top)'}
            stroke={isReturning ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
            glowFilter={isReturning ? `url(#${glowId})` : undefined}
          />
          {isReturning && (
            <g filter={`url(#${glowId})`}>
              <polygon
                points="512,134 528,154 512,172 496,154"
                fill="var(--accent-emerald)"
                stroke="var(--bg-elevated)"
                strokeWidth={1.5}
              />
            </g>
          )}
          <text
            x={512}
            y={242}
            textAnchor="middle"
            fill={isReturning ? 'var(--accent-emerald)' : 'var(--text-muted)'}
            fontSize="11"
            fontWeight="700"
          >
            Đầu ra (return)
          </text>
        </g>
      </g>
    );
  };

  const renderSceneContent = (): {
    content: React.ReactNode;
    viewBox: { minX: number; minY: number; width: number; height: number };
  } => {
    const defaultViewBox = { minX: 0, minY: 0, width: 640, height: 360 };
    if (!step) return { content: renderEmptyDiorama(), viewBox: defaultViewBox };
    switch (sceneType) {
      case 'variables':
        return renderVariablesScene();
      case 'branching':
        return { content: renderBranchingScene(), viewBox: defaultViewBox };
      case 'loop':
        return { content: renderLoopScene(), viewBox: defaultViewBox };
      case 'list':
        return { content: renderListScene(), viewBox: defaultViewBox };
      case 'function':
        return { content: renderFunctionScene(), viewBox: defaultViewBox };
    }
  };

  const { content: sceneContent, viewBox } = renderSceneContent();
  const activeTipId = pinnedTipId ?? hoveredTipId;
  const activeTip = activeTipId ? (tipRegistry.get(activeTipId) ?? null) : null;
  const hasTopRightControls =
    sceneType === 'variables' || (sceneType === 'list' && listVars.length > 1);

  return (
    <div
      data-testid="iso-lab-stage"
      data-scene-type={sceneType}
      data-layout-mode={sceneType === 'variables' ? layoutMode : undefined}
      onClick={() => setPinnedTipId(null)}
      className="relative flex w-full flex-1 flex-col justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] shadow-sm select-none"
    >
      {/* Top header overlay */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 px-3 py-1.5 backdrop-blur-sm">
          <div className="text-[11px] font-bold tracking-wide text-[var(--text-ink)]">
            {sceneMeta.titleVi}
          </div>
          <div className="text-[10px] font-medium text-[var(--text-muted)]">
            {sceneMeta.subtitleVi}
          </div>
        </div>
      </div>

      {/* Layout mode switcher for variables scene */}
      {sceneType === 'variables' && (
        <div
          data-testid="layout-mode-toggle"
          role="group"
          aria-label="Chế độ sắp xếp mô hình"
          className="absolute top-3 right-3 z-10 inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 p-1 shadow-2xs backdrop-blur-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            data-testid="layout-mode-grid"
            aria-pressed={layoutMode === 'grid'}
            onClick={() => setLayoutMode('grid')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
              layoutMode === 'grid'
                ? 'bg-[var(--accent-blue)] text-white shadow-2xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            Lưới 2.5D
          </button>
          <button
            type="button"
            data-testid="layout-mode-row"
            aria-pressed={layoutMode === 'row'}
            onClick={() => setLayoutMode('row')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
              layoutMode === 'row'
                ? 'bg-[var(--accent-blue)] text-white shadow-2xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            Hàng ngang
          </button>
        </div>
      )}

      {/* Multiple list selector pills */}
      {sceneType === 'list' && listVars.length > 1 && (
        <div
          className="absolute top-3 right-3 z-10 flex flex-wrap gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {listVars.map((lv) => {
            const active = primaryList?.name === lv.name;
            return (
              <button
                key={lv.name}
                type="button"
                onClick={() => setSelectedListName(lv.name)}
                className={`rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#8B5CF6] bg-[#8B5CF6] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {lv.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Main 2.5D Isometric SVG */}
      <svg
        viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Mô hình 2.5D: ${sceneMeta.titleVi}`}
      >
        <defs>
          <style>{`
            @keyframes isoFloat {
              0%, 100% { transform: translateY(0px); }
              50% { transform: translateY(-5px); }
            }
            @keyframes isoBeamFlow {
              from { stroke-dashoffset: 22; }
              to { stroke-dashoffset: 0; }
            }
            @keyframes isoCubeSpawn {
              0% { opacity: 0; transform: translateY(14px) scale(0.92); }
              100% { opacity: 1; transform: translateY(0px) scale(1); }
            }
            @keyframes isoValuePop {
              0% { transform: scale(0.84); }
              65% { transform: scale(1.08); }
              100% { transform: scale(1); }
            }
            @media (prefers-reduced-motion: reduce) {
              [data-testid="iso-lab-stage"] * { animation: none !important; transition: none !important; }
            }
          `}</style>
          <pattern
            id={gridId}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="14" cy="14" r="1" fill="var(--border-strong)" opacity="0.45" />
          </pattern>
          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={softGlowId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          x={viewBox.minX}
          y={viewBox.minY}
          width={viewBox.width}
          height={viewBox.height}
          fill={`url(#${gridId})`}
        />
        {sceneContent}
      </svg>

      {/* Interactive Tooltip */}
      {activeTip && (
        <div
          data-testid="iso-tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute right-3 z-20 w-64 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 shadow-lg ${
            hasTopRightControls ? 'top-14' : 'top-3'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-[var(--text-ink)]">
              {activeTip.title}
            </div>
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${BADGE_CLASS[activeTip.badgeTone]}`}
            >
              {activeTip.badge}
            </span>
          </div>
          {activeTip.valueText !== undefined && (
            <div className="mt-1.5 rounded-lg bg-[var(--bg-subtle)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--text-ink)] break-all">
              {activeTip.valueText}
            </div>
          )}
          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
            {activeTip.detail}
          </p>
        </div>
      )}
    </div>
  );
}
