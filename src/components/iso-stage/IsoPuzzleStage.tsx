'use client';

import React, { useId, useMemo, useState } from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type {
  Direction,
  TileType,
  WorldGate,
  WorldItem,
  WorldState,
  WorldSwitch,
  WorldTerminal,
} from '@/types/trace';
import {
  ISO_TILE_HEIGHT,
  ISO_TILE_WIDTH,
  isoCubeFaces,
  isoDiamondPoints,
  projectIso,
  sortPainterOrder,
} from './isoMath';

interface PuzzleTooltipInfo {
  id: string;
  title: string;
  badge: string;
  badgeTone: 'blue' | 'amber' | 'emerald' | 'rose' | 'slate';
  valueText?: string;
  detail: string;
}

const DIRECTION_INFO: Record<
  Direction,
  { labelVi: string; arrowDx: number; arrowDy: number; visorOffset: { x: number; y: number } }
> = {
  N: { labelVi: 'Bắc', arrowDx: 16, arrowDy: -8, visorOffset: { x: 4, y: -4 } },
  E: { labelVi: 'Đông', arrowDx: 16, arrowDy: 8, visorOffset: { x: 5, y: 3 } },
  S: { labelVi: 'Nam', arrowDx: -16, arrowDy: 8, visorOffset: { x: -5, y: 3 } },
  W: { labelVi: 'Tây', arrowDx: -16, arrowDy: -8, visorOffset: { x: -4, y: -4 } },
};

const BADGE_CLASS: Record<PuzzleTooltipInfo['badgeTone'], string> = {
  blue: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  amber: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  emerald: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
  rose: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]',
  slate: 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
};

function truncateText(text: string, max = 8): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function computeStageViewBox(width: number, height: number): {
  viewBox: string;
  minX: number;
  minY: number;
} {
  let minSx = Infinity;
  let maxSx = -Infinity;
  let minSy = Infinity;
  let maxSy = -Infinity;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = projectIso(x, y, 0);
      minSx = Math.min(minSx, p.sx - ISO_TILE_WIDTH / 2);
      maxSx = Math.max(maxSx, p.sx + ISO_TILE_WIDTH / 2);
      minSy = Math.min(minSy, p.sy - ISO_TILE_HEIGHT / 2);
      maxSy = Math.max(maxSy, p.sy + ISO_TILE_HEIGHT / 2);
    }
  }

  const sidePad = 84;
  const topPad = 94;
  const bottomPad = 76;

  const minX = minSx - sidePad;
  const minY = minSy - topPad;
  const viewW = Math.max(360, maxSx - minSx + sidePad * 2);
  const viewH = Math.max(250, maxSy - minSy + topPad + bottomPad);

  return {
    viewBox: `${minX} ${minY} ${viewW} ${viewH}`,
    minX,
    minY,
  };
}

export interface IsoPuzzleStageProps {
  world: WorldState;
  lastActionVi?: string;
}

type EntityRenderEntry =
  | { kind: 'wall'; x: number; y: number; z: number }
  | { kind: 'gate'; x: number; y: number; z: number; gate?: WorldGate }
  | { kind: 'terminal'; x: number; y: number; z: number; terminal?: WorldTerminal }
  | { kind: 'item'; x: number; y: number; z: number; item: WorldItem }
  | { kind: 'robot'; x: number; y: number; z: number };

export function IsoPuzzleStage({ world, lastActionVi }: IsoPuzzleStageProps) {
  const reactId = useId().replace(/:/g, '');
  const glowId = `puzzle-glow-${reactId}`;
  const patternId = `puzzle-dots-${reactId}`;

  const [hoveredTipId, setHoveredTipId] = useState<string | null>(null);
  const [pinnedTipId, setPinnedTipId] = useState<string | null>(null);
  const tipRegistry = new Map<string, PuzzleTooltipInfo>();

  const { viewBox } = useMemo(
    () => computeStageViewBox(world.width, world.height),
    [world.width, world.height]
  );

  const switchByCoord = useMemo(() => {
    const map = new Map<string, WorldSwitch>();
    for (const sw of world.switches) map.set(`${sw.x},${sw.y}`, sw);
    return map;
  }, [world.switches]);

  const gateByCoord = useMemo(() => {
    const map = new Map<string, WorldGate>();
    for (const g of world.gates) map.set(`${g.x},${g.y}`, g);
    return map;
  }, [world.gates]);

  const terminalByCoord = useMemo(() => {
    const map = new Map<string, WorldTerminal>();
    for (const t of world.terminals) map.set(`${t.x},${t.y}`, t);
    return map;
  }, [world.terminals]);

  const sortedTiles = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; tile: TileType }> = [];
    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const tile = world.tiles[y]?.[x] ?? 'floor';
        list.push({ x, y, z: 0, tile });
      }
    }
    return sortPainterOrder(list);
  }, [world.height, world.width, world.tiles]);

  const sortedEntities = useMemo(() => {
    const entries: EntityRenderEntry[] = [];
    const seenGates = new Set<string>();
    const seenTerminals = new Set<string>();

    for (let y = 0; y < world.height; y += 1) {
      for (let x = 0; x < world.width; x += 1) {
        const tile = world.tiles[y]?.[x];
        if (tile === 'wall') {
          entries.push({ kind: 'wall', x, y, z: 0.05 });
        } else if (tile === 'gate') {
          const gate = gateByCoord.get(`${x},${y}`);
          if (gate) seenGates.add(gate.id);
          entries.push({ kind: 'gate', x, y, z: 0.1, gate });
        } else if (tile === 'terminal') {
          const terminal = terminalByCoord.get(`${x},${y}`);
          if (terminal) seenTerminals.add(terminal.id);
          entries.push({ kind: 'terminal', x, y, z: 0.2, terminal });
        }
      }
    }

    for (const gate of world.gates) {
      if (!seenGates.has(gate.id)) {
        entries.push({ kind: 'gate', x: gate.x, y: gate.y, z: 0.1, gate });
      }
    }

    for (const terminal of world.terminals) {
      if (!seenTerminals.has(terminal.id)) {
        entries.push({ kind: 'terminal', x: terminal.x, y: terminal.y, z: 0.2, terminal });
      }
    }

    for (const item of world.items) {
      if (!item.picked) {
        entries.push({ kind: 'item', x: item.x, y: item.y, z: 0.35, item });
      }
    }

    entries.push({
      kind: 'robot',
      x: world.robot.x,
      y: world.robot.y,
      z: 0.45,
    });

    return sortPainterOrder(entries);
  }, [world, gateByCoord, terminalByCoord]);

  const interactiveProps = (
    info: PuzzleTooltipInfo,
    extraStyle?: React.CSSProperties
  ) => {
    tipRegistry.set(info.id, info);
    return {
      role: 'button' as const,
      tabIndex: 0,
      style: { cursor: 'pointer', ...extraStyle },
      'aria-label': `${info.title}: ${info.badge}`,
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

  const renderTile = (x: number, y: number, tile: TileType) => {
    const key = `${x}-${y}`;
    if (tile === 'void') {
      return (
        <g
          key={key}
          data-testid={`iso-tile-${x}-${y}`}
          data-tile-type="void"
          aria-hidden="true"
        />
      );
    }

    const { sx, sy } = projectIso(x, y, 0);
    const slab = isoCubeFaces(sx, sy, ISO_TILE_WIDTH, ISO_TILE_HEIGHT, 12);

    const tileTopFill =
      tile === 'goal'
        ? 'var(--accent-emerald-soft)'
        : tile === 'conveyor'
          ? 'var(--bg-subtle)'
          : 'var(--iso-top)';

    const sw = switchByCoord.get(`${x},${y}`);
    const swTip: PuzzleTooltipInfo | null =
      tile === 'switch' || sw
        ? {
            id: `switch-${sw?.id ?? key}`,
            title: `Công tắc ${sw?.id ?? `(${x}, ${y})`}`,
            badge: sw?.active ? 'Đang bật' : 'Đang tắt',
            badgeTone: sw?.active ? 'emerald' : 'amber',
            detail: sw?.targetGateId
              ? `Liên kết với cổng '${sw.targetGateId}'. Đứng lên ô và gọi use_switch() để đảo trạng thái.`
              : 'Đứng lên ô này và gọi use_switch() để kích hoạt.',
          }
        : null;

    const goalTip: PuzzleTooltipInfo | null =
      tile === 'goal'
        ? {
            id: `goal-${key}`,
            title: 'Đích đến',
            badge: 'Mục tiêu',
            badgeTone: 'emerald',
            detail: `Đưa robot đến ô (${x}, ${y}) để hoàn thành mục tiêu di chuyển.`,
          }
        : null;

    const tipProps = swTip
      ? interactiveProps(swTip)
      : goalTip
        ? interactiveProps(goalTip)
        : {};

    return (
      <g
        key={key}
        data-testid={`iso-tile-${x}-${y}`}
        data-tile-type={tile}
        {...tipProps}
      >
        {/* Slab */}
        <polygon
          points={slab.top}
          fill={tileTopFill}
          stroke={tile === 'goal' ? 'var(--iso-goal)' : 'var(--border-subtle)'}
          strokeWidth={tile === 'goal' ? 1.4 : 1}
          strokeLinejoin="round"
        />
        <polygon
          points={slab.left}
          fill="var(--iso-left)"
          stroke="var(--border-subtle)"
          strokeLinejoin="round"
        />
        <polygon
          points={slab.right}
          fill="var(--iso-right)"
          stroke="var(--border-subtle)"
          strokeLinejoin="round"
        />

        {/* Subtle inner architectural bevel */}
        {tile === 'floor' && (
          <polygon
            points={isoDiamondPoints(sx, sy, ISO_TILE_WIDTH * 0.84, ISO_TILE_HEIGHT * 0.84)}
            fill="none"
            stroke="var(--border-strong)"
            strokeOpacity={0.25}
          />
        )}

        {/* Goal glowing star pad */}
        {tile === 'goal' && (
          <g>
            <polygon
              points={isoDiamondPoints(sx, sy, 52, 26)}
              fill="var(--iso-goal)"
              fillOpacity={0.22}
              stroke="var(--iso-goal)"
              strokeWidth={1.5}
              filter={`url(#${glowId})`}
            />
            <path
              d={`M ${sx} ${sy - 9} L ${sx + 3.5} ${sy - 2.5} L ${sx + 10} ${sy} L ${sx + 3.5} ${sy + 2.5} L ${sx} ${sy + 9} L ${sx - 3.5} ${sy + 2.5} L ${sx - 10} ${sy} L ${sx - 3.5} ${sy - 2.5} Z`}
              fill="var(--iso-goal)"
              stroke="var(--bg-elevated)"
              strokeWidth={1}
            />
          </g>
        )}

        {/* Conveyor direction stripes */}
        {tile === 'conveyor' && (
          <g>
            <polygon
              points={isoDiamondPoints(sx, sy, 58, 29)}
              fill="var(--iso-right)"
              fillOpacity={0.4}
              stroke="var(--border-strong)"
              strokeOpacity={0.6}
            />
            {[-10, 0, 10].map((offset) => (
              <path
                key={offset}
                d={`M ${sx + offset - 5} ${sy + offset * 0.5 + 4} L ${sx + offset + 3} ${sy + offset * 0.5 + 1} L ${sx + offset + 1} ${sy + offset * 0.5 - 6}`}
                fill="none"
                stroke="var(--accent-blue)"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.75}
              />
            ))}
          </g>
        )}

        {/* Switch lever pad */}
        {(tile === 'switch' || sw) && (
          <g>
            <polygon
              points={isoDiamondPoints(sx, sy, 42, 21)}
              fill={sw?.active ? 'var(--accent-emerald-soft)' : 'var(--accent-amber-soft)'}
              stroke={sw?.active ? 'var(--accent-emerald)' : 'var(--accent-amber)'}
              strokeWidth={1.5}
            />
            {/* Lever arm */}
            <line
              x1={sx}
              y1={sy + 2}
              x2={sw?.active ? sx + 10 : sx - 10}
              y2={sy - 14}
              stroke="var(--text-ink)"
              strokeWidth={3}
              strokeLinecap="round"
              style={{ transition: 'all 220ms ease' }}
            />
            <circle
              cx={sw?.active ? sx + 10 : sx - 10}
              cy={sy - 15}
              r={4.5}
              fill={sw?.active ? 'var(--accent-emerald)' : 'var(--accent-amber)'}
              stroke="var(--bg-elevated)"
              strokeWidth={1.4}
              filter={sw?.active ? `url(#${glowId})` : undefined}
            />
          </g>
        )}
      </g>
    );
  };

  const renderEntity = (entry: EntityRenderEntry, idx: number) => {
    const { sx, sy } = projectIso(entry.x, entry.y, 0);

    if (entry.kind === 'wall') {
      const wallDepth = 30;
      const faces = isoCubeFaces(sx, sy - wallDepth, ISO_TILE_WIDTH - 2, ISO_TILE_HEIGHT - 1, wallDepth);
      return (
        <g key={`wall-${entry.x}-${entry.y}`} pointerEvents="none">
          <polygon
            points={faces.top}
            fill="var(--iso-wall-top)"
            stroke="var(--border-strong)"
            strokeLinejoin="round"
          />
          <polygon
            points={isoDiamondPoints(sx, sy - wallDepth, 48, 24)}
            fill="rgba(255,255,255,0.14)"
          />
          <polygon
            points={faces.left}
            fill="var(--iso-wall-top)"
            stroke="var(--border-strong)"
            strokeLinejoin="round"
          />
          <polygon points={faces.left} fill="rgba(15,23,42,0.18)" />
          <polygon
            points={faces.right}
            fill="var(--iso-wall-top)"
            stroke="var(--border-strong)"
            strokeLinejoin="round"
          />
          <polygon points={faces.right} fill="rgba(15,23,42,0.34)" />
          {/* Subtle architectural notch lines */}
          <line
            x1={sx - 20}
            y1={sy - 14}
            x2={sx - 10}
            y2={sy - 9}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <line
            x1={sx + 10}
            y1={sy - 9}
            x2={sx + 20}
            y2={sy - 14}
            stroke="rgba(15,23,42,0.24)"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (entry.kind === 'gate') {
      const gate = entry.gate;
      const isOpen = gate?.open ?? false;
      const gateId = gate?.id ?? `${entry.x}-${entry.y}`;
      const gateTip: PuzzleTooltipInfo = {
        id: `gate-${gateId}`,
        title: `Cổng ${gate?.id ?? `(${entry.x}, ${entry.y})`}`,
        badge: isOpen ? 'Đang mở' : 'Đang đóng',
        badgeTone: isOpen ? 'emerald' : 'rose',
        valueText:
          gate?.requiredCode !== undefined
            ? `Mã mở: ${formatPyValue(gate.requiredCode)}`
            : undefined,
        detail: isOpen
          ? 'Cổng đã mở, robot có thể đi xuyên qua ô này.'
          : gate?.requiredCode !== undefined
            ? 'Hãy gửi đúng mã đến trạm dữ liệu (terminal) bằng send_code().'
            : 'Hãy tìm và bật công tắc liên kết bằng use_switch().',
      };

      if (isOpen) {
        return (
          <g
            key={`gate-${gateId}`}
            data-testid={`iso-gate-${gateId}`}
            data-open="true"
            {...interactiveProps(gateTip)}
          >
            <polygon
              points={isoDiamondPoints(sx, sy, 60, 30)}
              fill="var(--accent-emerald-soft)"
              stroke="var(--accent-emerald)"
              strokeWidth={1.6}
              strokeDasharray="5 3"
              filter={`url(#${glowId})`}
            />
            {/* Lowered corner stubs */}
            <circle cx={sx - 24} cy={sy - 2} r={3.5} fill="var(--accent-emerald)" />
            <circle cx={sx + 24} cy={sy - 2} r={3.5} fill="var(--accent-emerald)" />
          </g>
        );
      }

      const leftPillar = isoCubeFaces(sx - 20, sy - 26, 16, 8, 28);
      const rightPillar = isoCubeFaces(sx + 20, sy - 26, 16, 8, 28);
      return (
        <g
          key={`gate-${gateId}`}
          data-testid={`iso-gate-${gateId}`}
          data-open="false"
          {...interactiveProps(gateTip)}
        >
          <polygon points={leftPillar.top} fill="var(--iso-wall-top)" stroke="var(--border-strong)" />
          <polygon points={leftPillar.left} fill="var(--iso-left)" stroke="var(--border-strong)" />
          <polygon points={leftPillar.right} fill="var(--iso-right)" stroke="var(--border-strong)" />

          {/* Glowing energy laser bars */}
          {[-18, -10, -2].map((dy) => (
            <line
              key={dy}
              x1={sx - 15}
              y1={sy + dy}
              x2={sx + 15}
              y2={sy + dy}
              stroke="var(--accent-rose)"
              strokeWidth={2.6}
              strokeLinecap="round"
              filter={`url(#${glowId})`}
            />
          ))}

          <polygon points={rightPillar.top} fill="var(--iso-wall-top)" stroke="var(--border-strong)" />
          <polygon points={rightPillar.left} fill="var(--iso-left)" stroke="var(--border-strong)" />
          <polygon points={rightPillar.right} fill="var(--iso-right)" stroke="var(--border-strong)" />

          {/* Lock badge */}
          <rect
            x={sx - 7}
            y={sy - 16}
            width={14}
            height={12}
            rx={3}
            fill="var(--bg-elevated)"
            stroke="var(--accent-rose)"
            strokeWidth={1.4}
          />
          <circle cx={sx} cy={sy - 10} r={2} fill="var(--accent-rose)" />
        </g>
      );
    }

    if (entry.kind === 'terminal') {
      const term = entry.terminal;
      const termId = term?.id ?? `${entry.x}-${entry.y}`;
      const valueStr = term ? formatPyValue(term.value) : '?';
      const received = term?.receivedCode !== undefined;
      const accent = received ? 'var(--accent-emerald)' : 'var(--accent-blue)';
      const stand = isoCubeFaces(sx, sy - 20, 34, 17, 22);

      const termTip: PuzzleTooltipInfo = {
        id: `terminal-${termId}`,
        title: `Trạm dữ liệu ${term?.id ?? `(${entry.x}, ${entry.y})`}`,
        badge: received ? 'Đã nhận mã' : 'Chờ gửi mã',
        badgeTone: received ? 'emerald' : 'blue',
        valueText: term ? `Giá trị: ${valueStr}` : undefined,
        detail: received
          ? `Đã nhận mã ${formatPyValue(term!.receivedCode!)}. Dùng scan_tile() để đọc dữ liệu và send_code() để gửi mã.`
          : 'Đứng cạnh hoặc trên trạm này rồi gọi scan_tile() / send_code().',
      };

      return (
        <g
          key={`terminal-${termId}`}
          data-testid={`iso-terminal-${termId}`}
          {...interactiveProps(termTip)}
        >
          <polygon points={stand.top} fill="var(--iso-wall-top)" stroke="var(--border-strong)" />
          <polygon points={stand.left} fill="var(--iso-left)" stroke="var(--border-strong)" />
          <polygon points={stand.right} fill="var(--iso-right)" stroke="var(--border-strong)" />

          {/* Data screen */}
          <rect
            x={sx - 18}
            y={sy - 42}
            width={36}
            height={22}
            rx={4}
            fill="#0F172A"
            stroke={accent}
            strokeWidth={1.8}
          />
          <text
            x={sx}
            y={sy - 28}
            textAnchor="middle"
            fill={received ? '#34D399' : '#60A5FA'}
            fontSize="9.5"
            fontWeight="700"
            className="font-mono"
          >
            {truncateText(valueStr, 6)}
          </text>
          {/* Status LED */}
          <circle
            cx={sx + 13}
            cy={sy - 37}
            r={2}
            fill={accent}
            filter={`url(#${glowId})`}
          />
        </g>
      );
    }

    if (entry.kind === 'item') {
      const { item } = entry;
      const valStr = formatPyValue(item.value);
      const itemTip: PuzzleTooltipInfo = {
        id: `item-${item.id}`,
        title: `Tinh thể năng lượng`,
        badge: 'Vật phẩm',
        badgeTone: 'amber',
        valueText: valStr,
        detail: `Nằm tại ô (${item.x}, ${item.y}). Di chuyển robot tới đây và gọi pick() để nhặt.`,
      };

      return (
        <g
          key={`item-${item.id}-${idx}`}
          data-testid={`iso-item-${item.id}`}
          {...interactiveProps(itemTip)}
        >
          <ellipse cx={sx} cy={sy + 2} rx={13} ry={6} fill="rgba(15,23,42,0.16)" />
          <g style={{ animation: 'isoFloat 2.8s ease-in-out infinite' }}>
            <polygon
              points={`${sx},${sy - 26} ${sx + 11},${sy - 14} ${sx},${sy - 4} ${sx - 11},${sy - 14}`}
              fill="var(--accent-amber)"
              stroke="var(--bg-elevated)"
              strokeWidth={1.2}
              filter={`url(#${glowId})`}
            />
            <polygon
              points={`${sx},${sy - 26} ${sx + 11},${sy - 14} ${sx},${sy - 11}`}
              fill="rgba(255,255,255,0.4)"
              pointerEvents="none"
            />
            <polygon
              points={`${sx},${sy - 11} ${sx + 11},${sy - 14} ${sx},${sy - 4}`}
              fill="rgba(15,23,42,0.22)"
              pointerEvents="none"
            />
            <g transform={`translate(${sx}, ${sy - 33})`}>
              <rect
                x={-Math.max(12, valStr.length * 3.5 + 6)}
                y={-8}
                width={Math.max(24, valStr.length * 7 + 12)}
                height={14}
                rx={7}
                fill="var(--bg-elevated)"
                stroke="var(--accent-amber)"
                strokeWidth={1}
              />
              <text
                x={0}
                y={2.5}
                textAnchor="middle"
                fill="var(--text-ink)"
                fontSize="8.5"
                fontWeight="700"
                className="font-mono"
              >
                {truncateText(valStr, 6)}
              </text>
            </g>
          </g>
        </g>
      );
    }

    // Robot mini
    const dirInfo = DIRECTION_INFO[world.robot.facing];
    const hasCargo = world.robot.inventory.length > 0;
    const robotTip: PuzzleTooltipInfo = {
      id: 'robot',
      title: 'Robot mini',
      badge: `Hướng ${dirInfo.labelVi}`,
      badgeTone: 'blue',
      valueText: `Vị trí: (${world.robot.x}, ${world.robot.y})`,
      detail: hasCargo
        ? `Đang mang ${world.robot.inventory.length} vật phẩm: ${world.robot.inventory
            .map((v) => formatPyValue(v))
            .join(', ')}.`
        : 'Túi đồ hiện đang trống.',
    };

    const body = isoCubeFaces(0, -24, 28, 14, 18);

    return (
      <g
        key="iso-robot"
        data-testid="iso-robot"
        data-facing={world.robot.facing}
        {...interactiveProps(robotTip, {
          transform: `translate(${sx}px, ${sy}px)`,
          transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
        })}
      >
        {/* Ground shadow */}
        <ellipse cx={0} cy={3} rx={17} ry={8} fill="rgba(15,23,42,0.18)" />

        {/* Directional heading arrow on tile */}
        <g>
          <line
            x1={dirInfo.arrowDx * 0.4}
            y1={dirInfo.arrowDy * 0.4}
            x2={dirInfo.arrowDx * 1.15}
            y2={dirInfo.arrowDy * 1.15}
            stroke="var(--accent-blue)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle
            cx={dirInfo.arrowDx * 1.18}
            cy={dirInfo.arrowDy * 1.18}
            r={3.2}
            fill="var(--accent-blue)"
          />
        </g>

        {/* Robot body + dome with gentle Cozy Spring hop on movement */}
        <g
          key={`hop-${world.robot.x}-${world.robot.y}-${world.robot.facing}`}
          style={{ animation: 'isoRobotHop 320ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        >
        {/* Body */}
        <polygon
          points={body.top}
          fill="var(--bg-elevated)"
          stroke="var(--border-strong)"
        />
        <polygon
          points={body.left}
          fill="var(--accent-blue-soft)"
          stroke="var(--accent-blue)"
          strokeOpacity={0.6}
        />
        <polygon
          points={body.right}
          fill="var(--accent-blue)"
          fillOpacity={0.35}
          stroke="var(--accent-blue)"
          strokeOpacity={0.6}
        />

        {/* Rounded dome head */}
        <rect
          x={-13}
          y={-42}
          width={26}
          height={20}
          rx={9}
          fill="var(--bg-elevated)"
          stroke="var(--border-strong)"
          strokeWidth={1.3}
        />

        {/* Directional Visor */}
        <rect
          x={dirInfo.visorOffset.x - 8}
          y={-36 + dirInfo.visorOffset.y * 0.45}
          width={16}
          height={9}
          rx={4}
          fill="#0F172A"
        />
        {/* Glowing Eyes */}
        <circle
          cx={dirInfo.visorOffset.x - 3}
          cy={-31.5 + dirInfo.visorOffset.y * 0.45}
          r={1.7}
          fill="#34D399"
        />
        <circle
          cx={dirInfo.visorOffset.x + 3}
          cy={-31.5 + dirInfo.visorOffset.y * 0.45}
          r={1.7}
          fill="#34D399"
        />

        {/* Antenna */}
        <line x1={0} y1={-42} x2={0} y2={-50} stroke="var(--text-muted)" strokeWidth={2} />
        <circle
          cx={0}
          cy={-52}
          r={3.8}
          fill={hasCargo ? 'var(--accent-amber)' : 'var(--accent-blue)'}
          stroke="var(--bg-elevated)"
          strokeWidth={1}
          filter={`url(#${glowId})`}
        />

        {/* Carried item counter dot */}
        {hasCargo && (
          <g transform="translate(15, -42)">
            <circle r={7} fill="var(--accent-amber)" stroke="var(--bg-elevated)" strokeWidth={1.2} />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="8.5"
              fontWeight="800"
              className="font-mono"
            >
              {world.robot.inventory.length}
            </text>
          </g>
        )}
        </g>
      </g>
    );
  };

  const robotDir = DIRECTION_INFO[world.robot.facing];
  const tileNodes = sortedTiles.map(({ x, y, tile }) => renderTile(x, y, tile));
  const entityNodes = sortedEntities.map((entry, idx) => renderEntity(entry, idx));
  const activeTipId = pinnedTipId ?? hoveredTipId;
  const activeTip = activeTipId ? (tipRegistry.get(activeTipId) ?? null) : null;

  return (
    <div
      data-testid="iso-puzzle-stage"
      onClick={() => setPinnedTipId(null)}
      className="relative flex w-full flex-1 flex-col justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] shadow-sm select-none"
    >
      {/* Top-left compass matching world.ts axes */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 px-2.5 py-1.5 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-[10px] font-bold text-[var(--text-muted)]">
          <span>Bắc ↗</span>
          <span className="text-[var(--border-strong)]">|</span>
          <span>Đông ↘</span>
        </div>
      </div>

      {/* Top-right Robot status chip */}
      <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-ink)] backdrop-blur-sm">
          <span className="font-mono text-[var(--accent-blue)]">
            ({world.robot.x}, {world.robot.y})
          </span>
          <span className="mx-1.5 text-[var(--border-strong)]">•</span>
          <span>{robotDir.labelVi}</span>
          {world.robot.inventory.length > 0 && (
            <>
              <span className="mx-1.5 text-[var(--border-strong)]">•</span>
              <span className="text-[var(--accent-amber)]">
                Túi: {world.robot.inventory.length}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Isometric SVG */}
      <svg
        viewBox={viewBox}
        className="block h-auto w-full"
        role="img"
        aria-label="Sân khấu giải đố 2.5D Isometric"
      >
        <defs>
          <style>{`
            @keyframes isoFloat {
              0%, 100% { transform: translateY(0px); }
              50% { transform: translateY(-4px); }
            }
            @keyframes isoRobotHop {
              0% { transform: translateY(0px); }
              45% { transform: translateY(-7px); }
              100% { transform: translateY(0px); }
            }
            @media (prefers-reduced-motion: reduce) {
              [data-testid="iso-puzzle-stage"] * { animation: none !important; transition: none !important; }
            }
          `}</style>
          <pattern id={patternId} width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="13" cy="13" r="0.9" fill="var(--border-strong)" opacity="0.4" />
          </pattern>
          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          x="-2000"
          y="-2000"
          width="4000"
          height="4000"
          fill={`url(#${patternId})`}
        />

        {/* Pass 1: ground tiles sorted back-to-front */}
        <g>{tileNodes}</g>

        {/* Pass 2: walls, gates, terminals, items, and robot sorted back-to-front */}
        <g>{entityNodes}</g>
      </svg>

      {/* Bottom HUD: Crates tray & Last action caption */}
      {(world.crates.length > 0 || lastActionVi) && (
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex flex-wrap items-end justify-between gap-2">
          {world.crates.length > 0 && (
            <div
              data-testid="iso-crates-tray"
              className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 px-2.5 py-1.5 shadow-sm backdrop-blur-sm"
            >
              <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Kiện hàng
              </span>
              <div className="flex items-center gap-1">
                {world.crates.map((crate, idx) => (
                  <span
                    key={idx}
                    title={`crates[${idx}] = ${formatPyValue(crate)}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--text-ink)]"
                  >
                    <span className="text-[9px] text-[var(--text-subtle)]">{idx}</span>
                    {formatPyValue(crate)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {lastActionVi && (
            <div className="ml-auto max-w-[75%] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 px-3 py-1.5 text-xs font-medium text-[var(--text-ink)] shadow-sm backdrop-blur-sm">
              {lastActionVi}
            </div>
          )}
        </div>
      )}

      {/* Interactive Tooltip */}
      {activeTip && (
        <div
          data-testid="iso-tooltip"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-12 right-3 z-20 w-60 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-[var(--text-ink)]">
              {activeTip.title}
            </div>
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${BADGE_CLASS[activeTip.badgeTone]}`}
            >
              {activeTip.badge}
            </span>
          </div>
          {activeTip.valueText && (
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
