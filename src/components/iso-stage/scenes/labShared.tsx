'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { pyTypeName } from '@/engine/python/builtins';
import type { LabSceneType } from '@/types/content';
import type { PyValue, TraceStep } from '@/types/trace';
import { isoCubeFaces, isoDiamondPoints } from '../isoMath';

export interface IsoTooltipInfo {
  id: string;
  title: string;
  badge: string;
  badgeTone: 'blue' | 'amber' | 'emerald' | 'rose' | 'violet' | 'slate';
  valueText?: string;
  detail: string;
}

export interface LabViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export const DEFAULT_LAB_VIEWBOX: LabViewBox = {
  minX: 0,
  minY: 0,
  width: 640,
  height: 360,
};

export interface LabVarEntry {
  name: string;
  value: PyValue;
  scope: 'global' | 'local';
}

export interface LabInteractiveProps {
  role: 'button';
  tabIndex: number;
  style: React.CSSProperties;
  'aria-label': string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onClick: (e: React.MouseEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

export interface LabSceneHelpers {
  defsPrefix: string;
  glowId: string;
  softGlowId: string;
  beamPathId: string;
  interactiveProps: (info: IsoTooltipInfo) => LabInteractiveProps;
}

export const SCENE_META: Record<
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
  string: {
    titleVi: 'Băng ký tự & Slicing',
    subtitleVi: 'Chuỗi (str) & chỉ số',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem từng ô ký tự 0, 1, 2… và lát cắt chuỗi.',
  },
  dict: {
    titleVi: 'Tủ khóa Key–Value',
    subtitleVi: 'Từ điển (dict), Tuple & Set',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem các ngăn khóa Key → Value và tập hợp.',
  },
  oop: {
    titleVi: 'Xưởng Bản thiết kế OOP',
    subtitleVi: 'class, self & đối tượng',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem bản thiết kế class sinh ra các đối tượng độc lập.',
  },
  algo: {
    titleVi: 'Cầu chì & Sàn Thuật toán',
    subtitleVi: 'try/except, Tìm kiếm & Sắp xếp',
    emptyVi: 'Nhấn Chạy hoặc Từng bước để xem cầu chì bắt lỗi hoặc các cột năng lượng sắp xếp.',
  },
};

export const TYPE_STYLE: Record<
  string,
  { fill: string; labelVi: string; badgeTone: IsoTooltipInfo['badgeTone'] }
> = {
  int: { fill: 'var(--accent-blue)', labelVi: 'Số nguyên (int)', badgeTone: 'blue' },
  float: { fill: 'var(--accent-blue)', labelVi: 'Số thực (float)', badgeTone: 'blue' },
  str: { fill: 'var(--accent-amber)', labelVi: 'Chuỗi chữ (str)', badgeTone: 'amber' },
  bool: { fill: 'var(--accent-emerald)', labelVi: 'Logic (bool)', badgeTone: 'emerald' },
  list: { fill: '#8B5CF6', labelVi: 'Danh sách (list)', badgeTone: 'violet' },
  dict: { fill: '#6366F1', labelVi: 'Từ điển (dict)', badgeTone: 'violet' },
  tuple: { fill: '#06B6D4', labelVi: 'Bộ bất biến (tuple)', badgeTone: 'blue' },
  set: { fill: '#14B8A6', labelVi: 'Tập hợp (set)', badgeTone: 'emerald' },
  object: { fill: '#8B5CF6', labelVi: 'Đối tượng (class)', badgeTone: 'violet' },
  None: { fill: 'var(--iso-wall-top)', labelVi: 'Giá trị rỗng (None)', badgeTone: 'slate' },
};

export const BADGE_CLASS: Record<IsoTooltipInfo['badgeTone'], string> = {
  blue: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  amber: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  emerald: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
  rose: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]',
  violet: 'bg-[#8B5CF6]/15 text-[#7C3AED] [[data-theme=dark]_&]:text-[#A78BFA]',
  slate: 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
};

export function truncateText(text: string, max = 10): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

export function getTypeStyle(value: PyValue) {
  const typeName = pyTypeName(value);
  return {
    typeName,
    ...(TYPE_STYLE[typeName] ?? TYPE_STYLE.None),
  };
}

export function mergeVariables(step: TraceStep | null): {
  all: LabVarEntry[];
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

export interface ShadedCubeProps {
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

export function ShadedCube({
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
  const faceTransition: React.CSSProperties = {
    transition: 'fill 350ms ease, stroke 350ms ease',
  };
  return (
    <g filter={glowFilter}>
      <polygon
        points={faces.top}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        style={faceTransition}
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
        style={faceTransition}
      />
      <polygon points={faces.left} fill="rgba(15,23,42,0.14)" pointerEvents="none" />
      <polygon
        points={faces.right}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        style={faceTransition}
      />
      <polygon points={faces.right} fill="rgba(15,23,42,0.28)" pointerEvents="none" />
    </g>
  );
}

export interface IsoCalloutProps {
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
  text: string;
  tone?: 'active' | 'muted' | 'emerald';
  align?: 'left' | 'right';
  delay?: number;
}

const CALLOUT_TONE_STYLE: Record<
  NonNullable<IsoCalloutProps['tone']>,
  { fill: string; stroke: string; line: string; text: string }
> = {
  active: {
    fill: 'var(--accent-blue)',
    stroke: 'var(--accent-blue)',
    line: 'var(--accent-blue)',
    text: '#FFFFFF',
  },
  emerald: {
    fill: 'var(--accent-emerald)',
    stroke: 'var(--accent-emerald)',
    line: 'var(--accent-emerald)',
    text: '#FFFFFF',
  },
  muted: {
    fill: 'var(--bg-elevated)',
    stroke: 'var(--border-strong)',
    line: 'var(--border-strong)',
    text: 'var(--text-muted)',
  },
};

export function IsoCallout({
  anchorX,
  anchorY,
  labelX,
  labelY,
  text,
  tone = 'active',
  align = 'right',
  delay = 0.16,
}: IsoCalloutProps) {
  const palette = CALLOUT_TONE_STYLE[tone];
  const pillW = Math.max(58, text.length * 6.8 + 18);
  const pillH = 22;

  // Position in local coordinates anchored at (anchorX, anchorY) so bloom scales cleanly from the dot
  const relLabelX = labelX - anchorX;
  const relLabelY = labelY - anchorY;
  const pillX = align === 'left' ? relLabelX - pillW : relLabelX;
  const pillY = relLabelY - pillH / 2;
  const textX = pillX + pillW / 2;

  const elbowStep = Math.min(14, Math.abs(relLabelX) * 0.45);
  const elbowX =
    relLabelX === 0 ? relLabelX : relLabelX - Math.sign(relLabelX) * elbowStep;

  return (
    <g
      data-testid="iso-callout"
      data-tone={tone}
      transform={`translate(${anchorX}, ${anchorY})`}
      pointerEvents="none"
    >
      <motion.g
        key={`${tone}-${text}`}
        style={{ transformOrigin: '0px 0px' }}
        initial={{ opacity: 0, scale: 0.45 }}
        animate={{ opacity: 1, scale: [0.45, 1.065, 1] }}
        transition={{
          duration: 0.34,
          delay,
          times: [0, 0.72, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <polyline
          points={`0,0 ${elbowX},${relLabelY} ${relLabelX},${relLabelY}`}
          fill="none"
          stroke={palette.line}
          strokeWidth={1.35}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={0} cy={0} r={3.2} fill={palette.line} />
        <rect
          x={pillX}
          y={pillY}
          width={pillW}
          height={pillH}
          rx={7}
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth={1}
          style={{ transition: 'fill 300ms ease, stroke 300ms ease' }}
        />
        <text
          x={textX}
          y={relLabelY + 3.5}
          textAnchor="middle"
          fill={palette.text}
          fontSize="10.5"
          fontWeight="600"
          className="font-mono"
        >
          {text}
        </text>
      </motion.g>
    </g>
  );
}

export interface IsoMotionSlabProps {
  x?: number;
  y?: number;
  liftY?: number;
  spawnOffsetY?: number;
  originY?: number;
  delay?: number;
  pulseKey?: string | number;
  children: React.ReactNode;
}

export function IsoMotionSlab({
  x = 0,
  y = 0,
  liftY = 0,
  spawnOffsetY = -40,
  originY = 24,
  delay = 0,
  pulseKey,
  children,
}: IsoMotionSlabProps) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <motion.g
        style={{ transformOrigin: `0px ${originY}px` }}
        initial={{ y: spawnOffsetY, opacity: 0, scaleX: 0.98, scaleY: 1.02 }}
        animate={{
          y: [spawnOffsetY, liftY, liftY, liftY],
          opacity: [0, 1, 1, 1],
          scaleX: [0.98, 1.045, 0.992, 1],
          scaleY: [1.02, 0.91, 1.016, 1],
        }}
        transition={{
          duration: 0.44,
          delay,
          times: [0, 0.48, 0.78, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        {pulseKey !== undefined ? (
          <motion.g
            key={pulseKey}
            style={{ transformOrigin: `0px ${originY}px` }}
            initial={{ scaleX: 1, scaleY: 1 }}
            animate={{
              scaleX: [1, 1.036, 0.994, 1],
              scaleY: [1, 0.928, 1.014, 1],
            }}
            transition={{
              duration: 0.32,
              times: [0, 0.38, 0.74, 1],
              ease: 'easeOut',
            }}
          >
            {children}
          </motion.g>
        ) : (
          children
        )}
      </motion.g>
    </g>
  );
}

export interface IsoPacketProps {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  stepKey: string | number;
  arcLift?: number;
}

export function IsoPacket({
  fromX,
  fromY,
  toX,
  toY,
  color,
  stepKey,
  arcLift = 20,
}: IsoPacketProps) {
  const midX = (fromX + toX) / 2;
  const midY = Math.min(fromY, toY) - arcLift;

  return (
    <g key={stepKey} pointerEvents="none">
      {/* Traveling energy bead along subtle arc */}
      <motion.circle
        data-testid="iso-packet"
        r={5}
        fill={color}
        stroke="var(--bg-elevated)"
        strokeWidth={1.6}
        initial={{ cx: fromX, cy: fromY, opacity: 0, scale: 0.7 }}
        animate={{
          cx: [fromX, midX, toX],
          cy: [fromY, midY, toY],
          opacity: [0, 1, 0.95, 0],
          scale: [0.75, 1.1, 1, 0.8],
        }}
        transition={{
          duration: 0.36,
          times: [0, 0.5, 0.88, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
      />
      {/* Arrival energy ripple ring at destination */}
      <motion.circle
        cx={toX}
        cy={toY}
        fill="none"
        stroke={color}
        strokeWidth={2}
        initial={{ r: 4, opacity: 0 }}
        animate={{ r: [4, 15], opacity: [0, 0.85, 0] }}
        transition={{
          delay: 0.24,
          duration: 0.34,
          times: [0, 0.25, 1],
          ease: 'easeOut',
        }}
      />
    </g>
  );
}
