import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso } from '../isoMath';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  ShadedCube,
  getTypeStyle,
  truncateText,
} from './labShared';

export interface BranchingSceneArgs {
  step: TraceStep | null;
  allSteps?: TraceStep[];
  vars: LabVarEntry[];
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

interface BranchContext {
  phase: 'input' | 'evaluating' | 'routed';
  keyword: 'if' | 'elif' | 'else' | null;
  result: boolean | null;
  expr: string;
}

function detectBranchKeyword(explanationVi: string): 'if' | 'elif' | 'else' | null {
  if (explanationVi.includes('elif (')) return 'elif';
  if (explanationVi.includes('if (')) return 'if';
  if (explanationVi.includes('else')) return 'else';
  return null;
}

function resolveBranchContext(step: TraceStep | null, allSteps?: TraceStep[]): BranchContext {
  if (!step) {
    return { phase: 'input', keyword: null, result: null, expr: 'điều kiện' };
  }
  if (step.conditionEval) {
    return {
      phase: 'evaluating',
      keyword: detectBranchKeyword(step.explanationVi) ?? 'if',
      result: step.conditionEval.result,
      expr: step.conditionEval.expr,
    };
  }
  if (step.event === 'branch' && step.explanationVi.includes('else')) {
    return { phase: 'routed', keyword: 'else', result: false, expr: 'else' };
  }
  if (allSteps && allSteps.length > 0) {
    for (let i = Math.min(step.stepIndex, allSteps.length - 1); i >= 0; i -= 1) {
      const prev = allSteps[i];
      if (prev.conditionEval) {
        return {
          phase: 'routed',
          keyword: detectBranchKeyword(prev.explanationVi) ?? 'if',
          result: prev.conditionEval.result,
          expr: prev.conditionEval.expr,
        };
      }
      if (prev.event === 'branch' && prev.explanationVi.includes('else')) {
        return { phase: 'routed', keyword: 'else', result: false, expr: 'else' };
      }
    }
  }
  return { phase: 'input', keyword: null, result: null, expr: 'điều kiện' };
}

function pickTravellingVar(vars: LabVarEntry[], expr: string): LabVarEntry | null {
  if (vars.length === 0) return null;
  // Prefer the first variable explicitly referenced inside the condition expression
  for (const v of vars) {
    const pattern = new RegExp(`\\b${v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (pattern.test(expr)) {
      return v;
    }
  }
  return vars[0];
}

export function renderBranchingScene({
  step,
  allSteps,
  vars,
  changedSet,
  helpers,
}: BranchingSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const ctx = resolveBranchContext(step, allSteps);
  const isTrue = ctx.result === true;
  const isFalse = ctx.result === false;
  const exprLabel = truncateText(ctx.expr, 22);

  const originX = 336;
  const originY = 176;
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
  const plaqueText =
    ctx.keyword && ctx.keyword !== 'else'
      ? `${ctx.keyword} ${exprLabel} → ${signalText}`
      : `${exprLabel} → ${signalText}`;

  const travellingVar = pickTravellingVar(vars, ctx.expr);
  const shelfVars = vars.filter((v) => v.name !== travellingVar?.name).slice(0, 4);

  // Compute travelling variable cube target position on the 3-stage track
  const tokenTarget =
    ctx.phase === 'evaluating'
      ? gatePos
      : ctx.phase === 'routed' && isTrue
        ? trueTiles[1]
        : ctx.phase === 'routed' && isFalse
          ? falseTiles[1]
          : inputTiles[0];

  const gateTip: IsoTooltipInfo = {
    id: 'branch-gate',
    title: 'Máy kiểm duyệt điều kiện',
    badge: signalText,
    badgeTone: isTrue ? 'emerald' : isFalse ? 'rose' : 'amber',
    valueText: ctx.expr,
    detail:
      ctx.result !== null
        ? `Biểu thức '${ctx.expr}' cho kết quả ${signalText} → khối biến đi vào nhánh ${
            isTrue ? 'Đúng (True)' : 'Sai (False)'
          }.`
        : 'Khi gặp lệnh if / elif, khối biến sẽ tiến vào máy kiểm duyệt tại đây.',
  };

  const trueTip: IsoTooltipInfo = {
    id: 'branch-true',
    title: 'Nhánh Đúng (True)',
    badge: isTrue ? 'Đang đi vào' : 'Đang tắt',
    badgeTone: 'emerald',
    detail: isTrue
      ? 'Điều kiện đúng! Khối biến rẽ sang cầu xanh để chạy khối lệnh trong if.'
      : 'Cầu nhánh Đúng chưa được kích hoạt ở bước này.',
  };

  const falseTip: IsoTooltipInfo = {
    id: 'branch-false',
    title: 'Nhánh Sai (False)',
    badge: isFalse ? 'Đang đi vào' : 'Đang tắt',
    badgeTone: 'rose',
    detail: isFalse
      ? 'Điều kiện sai! Khối biến rẽ sang cầu đỏ (elif / else).'
      : 'Cầu nhánh Sai chưa được kích hoạt ở bước này.',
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
      <g {...interactiveProps(trueTip)} opacity={isFalse ? 0.38 : 1}>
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
      <g {...interactiveProps(falseTip)} opacity={isTrue ? 0.38 : 1}>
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

      {/* Central Logic Gate (Máy kiểm duyệt) */}
      <g
        data-testid="lab-logic-gate"
        data-result={ctx.result !== null ? String(ctx.result) : 'idle'}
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
        <circle
          cx={gatePos.sx}
          cy={gatePos.sy - 74}
          r={9}
          fill={signalColor}
          stroke="var(--bg-elevated)"
          strokeWidth={2}
          filter={`url(#${glowId})`}
        />

        {/* Scanner beam inside gate when evaluating */}
        {ctx.phase === 'evaluating' && (
          <line
            x1={gatePos.sx}
            y1={gatePos.sy - 46}
            x2={gatePos.sx}
            y2={gatePos.sy - 4}
            stroke={signalColor}
            strokeWidth={4}
            strokeDasharray="4 3"
            opacity={0.9}
          />
        )}

        {/* Expression plaque */}
        <g transform={`translate(${gatePos.sx}, ${gatePos.sy - 102})`}>
          <rect
            x={-Math.max(66, plaqueText.length * 3.8 + 18)}
            y={-14}
            width={Math.max(132, plaqueText.length * 7.6 + 36)}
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
            {plaqueText}
          </text>
        </g>
      </g>

      {/* Travelling 2.5D Variable Cube gliding from Input -> Gate -> True/False Branch */}
      {travellingVar && (() => {
        const style = getTypeStyle(travellingVar.value);
        const valText = formatPyValue(travellingVar.value);
        const isChanged = changedSet.has(travellingVar.name);
        return (
          <g
            data-testid="branch-travelling-var"
            data-phase={ctx.phase}
            {...interactiveProps({
              id: `branch-token-${travellingVar.name}`,
              title: `Biến ${travellingVar.name}`,
              badge: style.typeName,
              badgeTone: style.badgeTone,
              valueText: valText,
              detail:
                ctx.phase === 'routed'
                  ? `Khối biến '${travellingVar.name} = ${valText}' đã đi qua máy kiểm duyệt và rẽ sang nhánh ${isTrue ? 'Đúng' : 'Sai'}.`
                  : ctx.phase === 'evaluating'
                    ? `Khối biến '${travellingVar.name} = ${valText}' đang được máy kiểm duyệt quét điều kiện.`
                    : `Khối biến '${travellingVar.name} = ${valText}' đang chuẩn bị đi vào máy kiểm duyệt.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${tokenTarget.sx}px, ${tokenTarget.sy - 20}px)`,
              transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <ShadedCube
              cx={0}
              cy={0}
              w={40}
              h={20}
              depth={24}
              fill={style.fill}
              stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
              strokeWidth={1.5}
              glowFilter={`url(#${softGlowId})`}
            />
            <rect
              x={-28}
              y={-30}
              width={56}
              height={18}
              rx={9}
              fill="var(--bg-elevated)"
              stroke={style.fill}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={-18}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="800"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {truncateText(valText, 8)}
            </text>
            <rect
              x={-34}
              y={22}
              width={68}
              height={16}
              rx={6}
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth={1}
            />
            <text
              x={0}
              y={33}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              className="font-mono"
              fill="var(--text-muted)"
            >
              {truncateText(travellingVar.name, 10)}
            </text>
          </g>
        );
      })()}

      {/* 2.5D Variable Shelf for other variables (e.g. rank/ket_qua created inside branch) */}
      {shelfVars.length > 0 && (
        <g data-testid="branch-var-shelf">
          {shelfVars.map((v, idx) => {
            const style = getTypeStyle(v.value);
            const valText = formatPyValue(v.value);
            const isChanged = changedSet.has(v.name);
            const sx = 66 + idx * 102;
            const sy = 304;
            return (
              <g
                key={v.name}
                data-testid={`branch-var-cube-${v.name}`}
                transform={`translate(${sx}, ${sy})`}
                {...interactiveProps({
                  id: `branch-var-${v.name}`,
                  title: `Biến ${v.name}`,
                  badge: style.typeName,
                  badgeTone: style.badgeTone,
                  valueText: valText,
                  detail: `Khối biến '${v.name}' đang mang giá trị ${valText} (${style.labelVi}).`,
                })}
              >
                <ShadedCube
                  cx={0}
                  cy={-6}
                  w={36}
                  h={18}
                  depth={18}
                  fill={style.fill}
                  stroke={isChanged ? 'var(--accent-emerald)' : 'var(--bg-elevated)'}
                  strokeWidth={isChanged ? 1.8 : 1}
                  glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
                />
                <rect
                  x={-32}
                  y={-32}
                  width={64}
                  height={17}
                  rx={8.5}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? 'var(--accent-emerald)' : style.fill}
                  strokeWidth={1.2}
                />
                <text
                  x={0}
                  y={-20.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  className="font-mono"
                  fill="var(--text-ink)"
                >
                  {truncateText(valText, 9)}
                </text>
                <text
                  x={0}
                  y={25}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                  fill="var(--text-muted)"
                >
                  {truncateText(v.name, 11)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}
