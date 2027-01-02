'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import type { LabSceneType, LoopVisualMode } from '@/types/content';
import type { PyValue, TraceStep } from '@/types/trace';
import { isoCubeFaces, isoDiamondPoints } from './isoMath';
import { renderAlgoScene } from './scenes/AlgoScene';
import { renderBranchingScene } from './scenes/BranchingScene';
import { renderDictScene } from './scenes/DictScene';
import { renderFunctionScene } from './scenes/FunctionScene';
import { IsoStageDefs } from './scenes/isoPrimitives';
import {
  BADGE_CLASS,
  DEFAULT_LAB_VIEWBOX,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabViewBox,
  mergeVariables,
  SCENE_META,
} from './scenes/labShared';
import { renderListScene } from './scenes/ListScene';
import { renderLoopScene } from './scenes/LoopScene';
import { renderOopScene } from './scenes/OopScene';
import { renderStringScene } from './scenes/StringScene';
import { renderVariablesScene } from './scenes/VariablesScene';

export interface IsoLabStageProps {
  sceneType: LabSceneType;
  visualMode?: LoopVisualMode;
  step: TraceStep | null;
  allSteps?: TraceStep[];
  sourceCode?: string;
}

export function IsoLabStage({ sceneType, visualMode, step, allSteps, sourceCode }: IsoLabStageProps) {
  const reactId = useId().replace(/:/g, '');
  const glowId = `lab-glow-${reactId}`;
  const softGlowId = `lab-soft-${reactId}`;
  const gridId = `lab-grid-${reactId}`;
  const vignetteGradId = `lab-vignette-grad-${reactId}`;
  const vignetteMaskId = `lab-vignette-mask-${reactId}`;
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

  const interactiveProps: LabSceneHelpers['interactiveProps'] = (info) => {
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

  const sceneHelpers: LabSceneHelpers = {
    defsPrefix: reactId,
    glowId,
    softGlowId,
    beamPathId,
    interactiveProps,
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

  const renderSceneContent = (): {
    content: React.ReactNode;
    viewBox: LabViewBox;
  } => {
    if (!step) return { content: renderEmptyDiorama(), viewBox: DEFAULT_LAB_VIEWBOX };
    switch (sceneType) {
      case 'variables':
        return renderVariablesScene({
          step,
          vars,
          changedSet,
          stableVarNames,
          everHasOutput,
          layoutMode,
          helpers: sceneHelpers,
        });
      case 'branching':
        return renderBranchingScene({
          step,
          allSteps,
          sourceCode,
          vars,
          changedSet,
          helpers: sceneHelpers,
        });
      case 'loop':
        return {
          content: renderLoopScene({
            step,
            allSteps,
            vars,
            changedSet,
            visualMode,
            helpers: sceneHelpers,
          }),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
      case 'list':
        return {
          content: renderListScene({ primaryList, changedSet, helpers: sceneHelpers }),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
      case 'function':
        return {
          content: renderFunctionScene({ step, helpers: sceneHelpers }),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
      case 'string':
        return renderStringScene({ vars, changedSet, helpers: sceneHelpers });
      case 'dict':
        return {
          content: renderDictScene(step, sceneHelpers),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
      case 'oop':
        return {
          content: renderOopScene(step, sceneHelpers),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
      case 'algo':
        return {
          content: renderAlgoScene(step, sceneHelpers),
          viewBox: DEFAULT_LAB_VIEWBOX,
        };
    }
  };

  const { content: sceneContent, viewBox } = renderSceneContent();
  const activeTipId = pinnedTipId ?? hoveredTipId;
  const activeTip = activeTipId ? (tipRegistry.get(activeTipId) ?? null) : null;
  const hasTopRightControls =
    sceneType === 'variables' || (sceneType === 'list' && listVars.length > 1);

  return (
    <MotionConfig reducedMotion="user">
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
            width="48"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M24 0 L48 12 L24 24 L0 12 Z"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="0.7"
              strokeOpacity="0.28"
            />
          </pattern>
          <radialGradient id={vignetteGradId} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="65%" stopColor="white" stopOpacity="0.65" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id={vignetteMaskId}>
            <rect
              x={viewBox.minX}
              y={viewBox.minY}
              width={viewBox.width}
              height={viewBox.height}
              fill={`url(#${vignetteGradId})`}
            />
          </mask>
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
          <IsoStageDefs prefix={reactId} viewBox={viewBox} />
        </defs>

        <rect
          x={viewBox.minX}
          y={viewBox.minY}
          width={viewBox.width}
          height={viewBox.height}
          fill={
            sceneType === 'variables' ||
            sceneType === 'branching' ||
            sceneType === 'loop' ||
            sceneType === 'list' ||
            sceneType === 'function'
              ? `url(#${reactId}-iso-grid)`
              : `url(#${gridId})`
          }
          mask={
            sceneType === 'variables' ||
            sceneType === 'branching' ||
            sceneType === 'loop' ||
            sceneType === 'list' ||
            sceneType === 'function'
              ? `url(#${reactId}-grid-mask)`
              : `url(#${vignetteMaskId})`
          }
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
    </MotionConfig>
  );
}
