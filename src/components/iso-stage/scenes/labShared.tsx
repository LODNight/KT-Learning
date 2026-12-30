import React from 'react';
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
