'use client';

import React, { useId } from 'react';
import type { LevelCatalogItem } from '@/content/catalog';
import {
  HardShadowPill,
  ISO_INK,
  ISO_MUTED,
  IsoCylinder,
  IsoStageDefs,
  type IsoTone,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from '@/components/iso-stage/scenes/isoPrimitives';
import type { ChapterMeta } from '@/types/content';
import type { UserProgressMap } from '@/types/progress';

export interface IsoOverworldMapProps {
  chapter: ChapterMeta;
  islandName: string;
  levels: LevelCatalogItem[];
  selectedLevelId: string;
  nextUnfinishedLevelId: string | null;
  progress: UserProgressMap;
  onSelectLevel: (levelId: string) => void;
}

interface NodePos {
  x: number;
  y: number;
}

const NODE_LAYOUTS: Record<number, NodePos[]> = {
  1: [{ x: 350, y: 205 }],
  2: [
    { x: 220, y: 220 },
    { x: 480, y: 185 },
  ],
  3: [
    { x: 148, y: 242 },
    { x: 350, y: 162 },
    { x: 552, y: 230 },
  ],
  4: [
    { x: 120, y: 252 },
    { x: 274, y: 158 },
    { x: 432, y: 248 },
    { x: 582, y: 158 },
  ],
  5: [
    { x: 96, y: 262 },
    { x: 224, y: 162 },
    { x: 352, y: 256 },
    { x: 482, y: 160 },
    { x: 604, y: 244 },
  ],
};

function starPath(cx: number, cy: number, outerR = 6.2, innerR = 2.8): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

export function IsoOverworldMap({
  chapter,
  islandName,
  levels,
  selectedLevelId,
  nextUnfinishedLevelId,
  progress,
  onSelectLevel,
}: IsoOverworldMapProps) {
  const reactId = useId().replace(/:/g, '');
  const layout =
    NODE_LAYOUTS[levels.length] ??
    levels.map((_, idx) => ({
      x: 92 + (idx * 516) / Math.max(1, levels.length - 1),
      y: idx % 2 === 0 ? 250 : 165,
    }));

  const chapterStars = levels.reduce((sum, lvl) => sum + (progress[lvl.id]?.stars ?? 0), 0);
  const chapterMaxStars = levels.length * 3;
  const headerPillText = `Đảo ${chapter.order}: ${islandName} • ${chapterStars}/${chapterMaxStars} ★`;

  return (
    <div
      data-testid="iso-overworld-map"
      className="relative flex h-full min-h-[340px] w-full flex-col justify-center overflow-hidden rounded-3xl border-[1.5px] border-[var(--ink-border)] bg-[var(--bg-stage)] shadow-[0_3px_0_var(--ink-border)] select-none"
    >
      {/* Top-left Island Nameplate */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 flex items-center gap-2 rounded-2xl border-[1.5px] border-[var(--ink-border)] bg-[var(--bg-elevated)]/95 px-3.5 py-2 shadow-[0_2px_0_var(--ink-border)]">
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--ink-border)]/35 font-mono text-[11px] font-extrabold text-[var(--text-ink)]"
          style={{ backgroundColor: `${chapter.accentColor}30` }}
        >
          {String(chapter.order).padStart(2, '0')}
        </span>
        <div className="leading-tight">
          <div className="text-xs font-extrabold text-[var(--text-ink)]">
            {islandName}
          </div>
          <div className="font-mono text-[10.5px] font-bold text-[var(--accent-amber)] tabular-nums">
            ★ {chapterStars}/{chapterMaxStars} sao
          </div>
        </div>
      </div>

      {/* Pure SVG 2.5D Isometric Island Overworld */}
      <svg
        viewBox="0 0 700 400"
        className="block h-auto w-full"
        role="img"
        aria-label={headerPillText}
      >
        <defs>
          <IsoStageDefs prefix={reactId} viewBox={{ minX: 0, minY: 0, width: 700, height: 400 }} />
        </defs>

        {/* Layer 1: Feathered 28x14 iso grid */}
        <rect
          x={0}
          y={0}
          width={700}
          height={400}
          fill={`url(#${reactId}-iso-grid)`}
          mask={`url(#${reactId}-grid-mask)`}
        />

        {/* Layer 2: Floating meadow island shadow & contour */}
        <g pointerEvents="none">
          <ellipse cx={350} cy={234} rx={305} ry={128} fill="#6B5A42" opacity={0.1} />
          <ellipse
            cx={350}
            cy={218}
            rx={298}
            ry={120}
            fill="#E9F2E4"
            fillOpacity={0.72}
            stroke={ISO_INK}
            strokeOpacity={0.16}
            strokeWidth={1.5}
          />
          <ellipse
            cx={350}
            cy={216}
            rx={262}
            ry={98}
            fill="none"
            stroke="#5EB37E"
            strokeOpacity={0.28}
            strokeWidth={1.2}
            strokeDasharray="6 6"
          />
        </g>

        {/* Decorative perimeter props (never touching stage nodes) */}
        <g pointerEvents="none" opacity={0.9}>
          <IsoCylinder prefix={reactId} cx={622} cy={76} rx={20} h={24} waterRatio={0.72} />
          <PlantGrowth cx={78} cy={128} stage={2} scale={0.7} />
          <PlantGrowth cx={644} cy={326} stage={1} scale={0.72} />
          <PlantGrowth cx={196} cy={334} stage={2} scale={0.62} />
        </g>

        {/* Layer 3: Winding stepping-stone trail */}
        <g pointerEvents="none">
          {layout.slice(0, -1).map((from, idx) => {
            const to = layout[idx + 1];
            const srcCompleted = Boolean(progress[levels[idx].id]?.completed);
            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2 + (idx % 2 === 0 ? -18 : 18);
            const d = `M ${from.x} ${from.y + 8} Q ${midX} ${midY} ${to.x} ${to.y + 8}`;
            return (
              <path
                key={`trail-${levels[idx].id}-${levels[idx + 1].id}`}
                d={d}
                fill="none"
                stroke={srcCompleted ? '#10B981' : ISO_MUTED}
                strokeWidth={srcCompleted ? 4 : 2.8}
                strokeDasharray={srcCompleted ? undefined : '7 6'}
                strokeLinecap="round"
                opacity={srcCompleted ? 0.92 : 0.72}
              />
            );
          })}
        </g>

        {/* Layer 5 & 6: Interactive 2.5D Stage Nodes */}
        {levels.map((level, idx) => {
          const pos = layout[idx];
          const isSelected = level.id === selectedLevelId;
          const isNext = level.id === nextUnfinishedLevelId;
          const isBoss =
            idx === levels.length - 1 &&
            (level.title.includes('Boss') || levels.length >= 4);
          const item = progress[level.id];
          const earnedStars = item?.stars ?? 0;
          const isCompleted = Boolean(item?.completed);

          const tone: IsoTone = isSelected
            ? 'blue'
            : isCompleted
              ? 'green'
              : isBoss
                ? 'amber'
                : 'soil';

          const stageLabel =
            level.order === 0
              ? 'Màn đệm'
              : isBoss
                ? `★ Màn ${level.order}`
                : `Màn ${level.order}`;
          const lift = isSelected ? 5 : 0;

          return (
            <g
              key={level.id}
              data-testid={`overworld-node-${level.id}`}
              data-selected={String(isSelected)}
              role="button"
              tabIndex={0}
              aria-label={`${stageLabel}: ${level.title}, ${earnedStars}/3 sao`}
              onClick={() => onSelectLevel(level.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectLevel(level.id);
                }
              }}
              style={{ cursor: 'pointer', outline: 'none' }}
            >
              {/* Grounded 2.5D Isometric Stage Tile */}
              <RoundedIsoBlock
                prefix={reactId}
                cx={pos.x}
                cy={pos.y - lift}
                rx={isBoss ? 48 : 42}
                h={isBoss ? 18 : 15}
                tone={tone}
                activeRing={isSelected || isNext}
                ringColor={isSelected ? '#2563EB' : '#10B981'}
              />

              {/* Living Eco-Lab Topper */}
              {isSelected ? (
                <RobotEmblem cx={pos.x} cy={pos.y - lift - 20} scale={0.94} />
              ) : isCompleted ? (
                <PlantGrowth
                  cx={pos.x}
                  cy={pos.y - 6}
                  stage={Math.max(1, earnedStars)}
                  scale={0.78}
                />
              ) : isBoss ? (
                <g transform={`translate(${pos.x}, ${pos.y - 12})`} pointerEvents="none">
                  <path
                    d="M -14 4 L -16 -10 L -6 -2 L 0 -14 L 6 -2 L 16 -10 L 14 4 Z"
                    fill="#FBBF24"
                    stroke={ISO_INK}
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                  />
                </g>
              ) : (
                <text
                  x={pos.x}
                  y={pos.y + 4}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  className="font-mono"
                  fill={ISO_INK}
                  opacity={0.78}
                  pointerEvents="none"
                >
                  {level.order}
                </text>
              )}

              {/* 3-Star Halo above node */}
              <g pointerEvents="none">
                {[0, 1, 2].map((sIdx) => {
                  const sx = pos.x + (sIdx - 1) * 16;
                  const sy = pos.y - lift - (isSelected ? 52 : isCompleted ? 46 : 34) - (sIdx === 1 ? 5 : 0);
                  const earned = sIdx < earnedStars;
                  return (
                    <path
                      key={sIdx}
                      d={starPath(sx, sy)}
                      fill={earned ? '#F59E0B' : '#EFE9DC'}
                      stroke={ISO_INK}
                      strokeWidth={1.1}
                    />
                  );
                })}
              </g>

              {/* Hard-Shadow Label Pill below node */}
              <HardShadowPill
                cx={pos.x}
                cy={pos.y + 44}
                text={stageLabel}
                bg={isSelected ? '#D8F3E2' : isBoss ? '#FEF4DB' : '#FBF7F0'}
                color={isSelected ? '#0F5132' : isBoss ? '#92400E' : ISO_INK}
                width={isBoss ? 80 : 70}
              />
            </g>
          );
        })}
      </svg>

      {/* Bottom-left compact visual legend */}
      <div className="pointer-events-none absolute bottom-3 left-3.5 z-10 hidden items-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/90 px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)] backdrop-blur-sm sm:flex">
        <span>🤖 Đang chọn</span>
        <span>•</span>
        <span>🌱 Đã vượt qua</span>
        <span>•</span>
        <span>★ Màn trùm (Boss)</span>
      </div>
    </div>
  );
}
