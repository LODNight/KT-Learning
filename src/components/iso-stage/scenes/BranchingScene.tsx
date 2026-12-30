import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { parse, type StmtNode } from '@/engine/python/parser';
import type { TraceStep } from '@/types/trace';
import {
  DEFAULT_LAB_VIEWBOX,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  type LabViewBox,
  ShadedCube,
  getTypeStyle,
  truncateText,
} from './labShared';

export interface BranchingSceneArgs {
  step: TraceStep | null;
  allSteps?: TraceStep[];
  sourceCode?: string;
  vars: LabVarEntry[];
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

export interface BranchGateSpec {
  id: string;
  keyword: 'if' | 'elif' | 'else';
  line: number;
  label: string;
  bodyStartLine: number;
  bodyEndLine: number;
}

type GateStatus = 'pending' | 'false' | 'true' | 'skipped';

interface EvaluatedGate {
  spec: BranchGateSpec;
  status: GateStatus;
}

function getLineConditionLabel(
  sourceLines: string[],
  line: number,
  keyword: 'if' | 'elif' | 'else'
): string {
  if (keyword === 'else') return 'else';
  const raw = (sourceLines[line - 1] ?? '').trim();
  const prefix = `${keyword} `;
  const withoutPrefix = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;
  const colonIdx = withoutPrefix.lastIndexOf(':');
  const expr = (colonIdx >= 0 ? withoutPrefix.slice(0, colonIdx) : withoutPrefix).trim();
  return expr || 'điều kiện';
}

function getBodyEndLine(stmts: StmtNode[], fallback: number): number {
  if (stmts.length === 0) return fallback;
  const last = stmts[stmts.length - 1];
  switch (last.type) {
    case 'IfStmt':
      return getBodyEndLine(
        last.elseBody ?? last.elifs[last.elifs.length - 1]?.body ?? last.body,
        last.line
      );
    case 'ForStmt':
    case 'WhileStmt':
    case 'DefStmt':
      return getBodyEndLine(last.body, last.line);
    case 'TryStmt':
      return getBodyEndLine(
        last.handlers[last.handlers.length - 1]?.body ?? last.body,
        last.line
      );
    default:
      return last.line;
  }
}

function extractFirstIfChainFromSource(sourceCode?: string): BranchGateSpec[] {
  if (!sourceCode || !sourceCode.trim()) return [];
  try {
    const program = parse(sourceCode);
    const ifStmt = program.body.find(
      (stmt): stmt is Extract<StmtNode, { type: 'IfStmt' }> => stmt.type === 'IfStmt'
    );
    if (!ifStmt) return [];

    const sourceLines = sourceCode.replace(/\r\n/g, '\n').split('\n');
    const gates: BranchGateSpec[] = [
      {
        id: `gate-if-${ifStmt.line}`,
        keyword: 'if',
        line: ifStmt.line,
        label: getLineConditionLabel(sourceLines, ifStmt.line, 'if'),
        bodyStartLine: ifStmt.body[0]?.line ?? ifStmt.line,
        bodyEndLine: getBodyEndLine(ifStmt.body, ifStmt.line),
      },
    ];

    for (const elif of ifStmt.elifs) {
      gates.push({
        id: `gate-elif-${elif.line}`,
        keyword: 'elif',
        line: elif.line,
        label: getLineConditionLabel(sourceLines, elif.line, 'elif'),
        bodyStartLine: elif.body[0]?.line ?? elif.line,
        bodyEndLine: getBodyEndLine(elif.body, elif.line),
      });
    }

    if (ifStmt.elseBody && ifStmt.elseBody.length > 0) {
      const elseLine = Math.max(ifStmt.line, (ifStmt.elseBody[0]?.line ?? ifStmt.line) - 1);
      gates.push({
        id: `gate-else-${elseLine}`,
        keyword: 'else',
        line: elseLine,
        label: 'else',
        bodyStartLine: ifStmt.elseBody[0]?.line ?? elseLine,
        bodyEndLine: getBodyEndLine(ifStmt.elseBody, elseLine),
      });
    }

    return gates;
  } catch {
    return [];
  }
}

function detectBranchKeyword(explanationVi: string): 'if' | 'elif' | 'else' {
  if (explanationVi.includes('elif (')) return 'elif';
  if (explanationVi.includes('else')) return 'else';
  return 'if';
}

function extractFallbackChainFromTrace(allSteps?: TraceStep[]): BranchGateSpec[] {
  if (!allSteps || allSteps.length === 0) return [];
  const seen = new Set<number>();
  const gates: BranchGateSpec[] = [];
  for (const s of allSteps) {
    if (s.conditionEval && !seen.has(s.line)) {
      seen.add(s.line);
      const kw = detectBranchKeyword(s.explanationVi);
      gates.push({
        id: `gate-${kw}-${s.line}`,
        keyword: kw,
        line: s.line,
        label: s.conditionEval.expr,
        bodyStartLine: s.line,
        bodyEndLine: s.line,
      });
    } else if (s.event === 'branch' && s.explanationVi.includes('else') && !seen.has(s.line)) {
      seen.add(s.line);
      gates.push({
        id: `gate-else-${s.line}`,
        keyword: 'else',
        line: s.line,
        label: 'else',
        bodyStartLine: s.line,
        bodyEndLine: s.line,
      });
    }
  }
  return gates;
}

function evaluateWaterfall(
  gates: BranchGateSpec[],
  step: TraceStep | null,
  allSteps?: TraceStep[]
): {
  evaluated: EvaluatedGate[];
  activeGateIdx: number;
  matchedGateIdx: number;
  phase: 'input' | 'evaluating' | 'routed';
} {
  if (gates.length === 0 || !step) {
    return {
      evaluated: gates.map((spec) => ({ spec, status: 'pending' })),
      activeGateIdx: -1,
      matchedGateIdx: -1,
      phase: 'input',
    };
  }

  const upto = allSteps
    ? allSteps.slice(0, Math.min(step.stepIndex + 1, allSteps.length))
    : [step];

  const evalByLine = new Map<number, boolean>();
  let enteredElse = false;

  for (const s of upto) {
    if (s.conditionEval) {
      evalByLine.set(s.line, s.conditionEval.result);
    } else if (s.event === 'branch' && s.explanationVi.includes('else')) {
      enteredElse = true;
    }
  }

  let matchedGateIdx = -1;
  let activeGateIdx = -1;
  const evaluated: EvaluatedGate[] = gates.map((spec, idx) => {
    if (matchedGateIdx >= 0) {
      return { spec, status: 'skipped' };
    }
    if (spec.keyword === 'else') {
      if (enteredElse || (evalByLine.size > 0 && idx > 0 && gates.slice(0, idx).every((g) => evalByLine.get(g.line) === false) && step.line >= spec.bodyStartLine)) {
        matchedGateIdx = idx;
        return { spec, status: 'true' };
      }
      return { spec, status: 'pending' };
    }
    const result = evalByLine.get(spec.line);
    if (result === true) {
      matchedGateIdx = idx;
      if (step.line === spec.line && step.conditionEval) {
        activeGateIdx = idx;
      }
      return { spec, status: 'true' };
    }
    if (result === false) {
      if (step.line === spec.line && step.conditionEval) {
        activeGateIdx = idx;
      }
      return { spec, status: 'false' };
    }
    return { spec, status: 'pending' };
  });

  if (step.conditionEval && activeGateIdx >= 0) {
    return { evaluated, activeGateIdx, matchedGateIdx, phase: 'evaluating' };
  }
  if (matchedGateIdx >= 0) {
    return { evaluated, activeGateIdx: matchedGateIdx, matchedGateIdx, phase: 'routed' };
  }
  const lastFalse = evaluated.reduce((acc, g, idx) => (g.status === 'false' ? idx : acc), -1);
  if (lastFalse >= 0) {
    return { evaluated, activeGateIdx: lastFalse, matchedGateIdx: -1, phase: 'evaluating' };
  }
  return { evaluated, activeGateIdx: -1, matchedGateIdx: -1, phase: 'input' };
}

function pickTravellingVar(vars: LabVarEntry[], expr: string): LabVarEntry | null {
  if (vars.length === 0) return null;
  for (const v of vars) {
    const pattern = new RegExp(`\\b${v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (pattern.test(expr)) return v;
  }
  return vars[0];
}

export function renderBranchingScene({
  step,
  allSteps,
  sourceCode,
  vars,
  changedSet,
  helpers,
}: BranchingSceneArgs): { content: React.ReactNode; viewBox: LabViewBox } {
  const { glowId, softGlowId, interactiveProps } = helpers;

  const sourceChain = extractFirstIfChainFromSource(sourceCode);
  const gates =
    sourceChain.length > 0
      ? sourceChain
      : extractFallbackChainFromTrace(allSteps ?? (step ? [step] : undefined));

  const { evaluated, activeGateIdx, matchedGateIdx, phase } = evaluateWaterfall(
    gates,
    step,
    allSteps
  );

  // If no chain exists at all, show a clean empty prompt gate
  if (evaluated.length === 0) {
    return {
      content: (
        <g data-testid="lab-logic-gate" data-result="idle">
          <ShadedCube
            cx={320}
            cy={186}
            w={92}
            h={44}
            depth={20}
            fill="var(--iso-top)"
            stroke="var(--border-strong)"
          />
          <text
            x={320}
            y={240}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="var(--text-muted)"
          >
            Thêm câu lệnh if / elif / else để xem chuỗi trạm kiểm duyệt 2.5D
          </text>
        </g>
      ),
      viewBox: DEFAULT_LAB_VIEWBOX,
    };
  }

  const gateCount = evaluated.length;
  const rowGap = 86;
  const startY = 86;
  const gateX = 216;
  const branchLaneX = 488;
  const bottomY = startY + (gateCount - 1) * rowGap;
  const hasShelf = vars.length > 1;
  const shelfY = bottomY + 76;
  const viewHeight = Math.max(360, hasShelf ? shelfY + 56 : bottomY + 92);

  const viewBox: LabViewBox = {
    minX: 0,
    minY: 0,
    width: 640,
    height: viewHeight,
  };

  const focusIdx =
    matchedGateIdx >= 0 ? matchedGateIdx : activeGateIdx >= 0 ? activeGateIdx : 0;
  const focusGate = evaluated[focusIdx];
  const travellingVar = pickTravellingVar(vars, focusGate?.spec.label ?? '');
  const shelfVars = vars.filter((v) => v.name !== travellingVar?.name).slice(0, 4);

  // Travelling variable cube glides down the spine to active gate, then slides right onto matched branch lane
  const tokenX =
    phase === 'routed' && matchedGateIdx >= 0 ? branchLaneX : gateX - 118;
  const tokenY = startY + Math.max(0, activeGateIdx >= 0 ? activeGateIdx : 0) * rowGap;

  const overallResult =
    matchedGateIdx >= 0
      ? 'true'
      : evaluated.some((g) => g.status === 'false')
        ? 'false'
        : 'idle';

  const content = (
    <g data-testid="branch-waterfall-chain">
      {/* Vertical spine connecting gates in cascade */}
      {evaluated.map((item, idx) => {
        if (idx >= gateCount - 1) return null;
        const y1 = startY + idx * rowGap + 24;
        const y2 = startY + (idx + 1) * rowGap - 24;
        const isFlowingDown = item.status === 'false';
        const isCut = item.status === 'true' || item.status === 'skipped';
        return (
          <g key={`spine-${item.spec.id}`}>
            <line
              x1={gateX}
              y1={y1}
              x2={gateX}
              y2={y2}
              stroke={
                isFlowingDown
                  ? 'var(--accent-rose)'
                  : isCut
                    ? 'var(--border-subtle)'
                    : 'var(--border-strong)'
              }
              strokeWidth={isFlowingDown ? 3 : 2}
              strokeDasharray={isCut ? '4 4' : undefined}
              opacity={isCut ? 0.45 : 0.9}
            />
            {isFlowingDown && (
              <polygon
                points={`${gateX - 5},${y2 - 7} ${gateX + 5},${y2 - 7} ${gateX},${y2 + 1}`}
                fill="var(--accent-rose)"
              />
            )}
          </g>
        );
      })}

      {/* Waterfall Gate Cards (2.5D isometric pedestal + gate plaque + status bridge) */}
      {evaluated.map((item, idx) => {
        const cy = startY + idx * rowGap;
        const { spec, status } = item;
        const isPrimary = idx === focusIdx;
        const isTrue = status === 'true';
        const isFalse = status === 'false';
        const isSkipped = status === 'skipped';

        const accent = isTrue
          ? 'var(--accent-emerald)'
          : isFalse
            ? 'var(--accent-rose)'
            : spec.keyword === 'elif'
              ? 'var(--accent-amber)'
              : 'var(--accent-blue)';

        const statusLabel = isTrue
          ? spec.keyword === 'else'
            ? 'Vào nhánh ✓'
            : 'Đúng (True)'
          : isFalse
            ? 'Sai (False)'
            : isSkipped
              ? 'Bỏ qua'
              : 'Chờ';

        const gateText =
          spec.keyword === 'else'
            ? 'else:'
            : `${spec.keyword} ${truncateText(spec.label, 18)}:`;

        const tip: IsoTooltipInfo = {
          id: `branch-gate-${idx}`,
          title: `Cổng ${idx + 1}: ${spec.keyword}`,
          badge: statusLabel,
          badgeTone: isTrue ? 'emerald' : isFalse ? 'rose' : isSkipped ? 'slate' : 'amber',
          valueText: spec.keyword === 'else' ? 'Nhánh mặc định' : spec.label,
          detail: isTrue
            ? `Điều kiện tại dòng ${spec.line} khớp → khối biến rẽ vào nhánh này và bỏ qua mọi cổng phía dưới.`
            : isFalse
              ? `Điều kiện tại dòng ${spec.line} trả về False → trượt xuống cổng kiểm duyệt tiếp theo.`
              : isSkipped
                ? `Bị bỏ qua vì cổng phía trên đã Đúng trước đó.`
                : `Chưa tới lượt kiểm tra cổng dòng ${spec.line}.`,
        };

        return (
          <g
            key={spec.id}
            data-testid={`branch-gate-${idx}`}
            data-status={status}
            opacity={isSkipped ? 0.38 : 1}
            {...interactiveProps(tip)}
          >
            {/* Horizontal bridge connecting gate to result lane */}
            <line
              x1={gateX + 94}
              y1={cy}
              x2={branchLaneX - 46}
              y2={cy}
              stroke={isTrue ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
              strokeWidth={isTrue ? 5 : 2}
              strokeDasharray={isTrue ? undefined : '5 5'}
              opacity={isTrue ? 0.95 : 0.6}
            />
            {isTrue && (
              <polygon
                points={`${branchLaneX - 54},${cy - 6} ${branchLaneX - 54},${cy + 6} ${branchLaneX - 42},${cy}`}
                fill="var(--accent-emerald)"
              />
            )}

            {/* Gate 2.5D Isometric Block */}
            <g
              data-testid={isPrimary ? 'lab-logic-gate' : undefined}
              data-result={isPrimary ? overallResult : undefined}
            >
              <ShadedCube
                cx={gateX}
                cy={cy + 14}
                w={178}
                h={28}
                depth={10}
                fill={
                  isTrue
                    ? 'var(--accent-emerald-soft)'
                    : isFalse
                      ? 'var(--accent-rose-soft)'
                      : 'var(--iso-top)'
                }
                stroke={isTrue || isFalse ? accent : 'var(--border-strong)'}
                strokeWidth={isTrue || isFalse ? 1.8 : 1}
                highlightTop={false}
                glowFilter={isTrue ? `url(#${softGlowId})` : undefined}
              />
              {/* Gate plaque */}
              <rect
                x={gateX - 96}
                y={cy - 18}
                width={192}
                height={34}
                rx={12}
                fill="var(--bg-elevated)"
                stroke={isTrue || isFalse ? accent : 'var(--border-strong)'}
                strokeWidth={isTrue || isFalse ? 1.8 : 1.2}
              />
              {/* Keyword pill */}
              <rect
                x={gateX - 88}
                y={cy - 10}
                width={38}
                height={18}
                rx={6}
                fill={isSkipped ? 'var(--bg-subtle)' : accent}
              />
              <text
                x={gateX - 69}
                y={cy + 2.5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                className="font-mono"
                fill={isSkipped ? 'var(--text-muted)' : '#FFFFFF'}
              >
                {spec.keyword}
              </text>
              {/* Condition text */}
              <text
                x={gateX - 42}
                y={cy + 3}
                textAnchor="start"
                fontSize="11.5"
                fontWeight="700"
                className="font-mono"
                fill="var(--text-ink)"
              >
                {spec.keyword === 'else'
                  ? 'mặc định'
                  : truncateText(spec.label, 17)}
              </text>
              {/* Right status badge on gate */}
              <circle
                cx={gateX + 82}
                cy={cy - 1}
                r={5.5}
                fill={isSkipped ? 'var(--border-strong)' : isTrue || isFalse ? accent : 'var(--bg-subtle)'}
                stroke={accent}
                strokeWidth={1}
              />
            </g>

            {/* Right Branch Landing Pad */}
            <ShadedCube
              cx={branchLaneX}
              cy={cy + 12}
              w={82}
              h={26}
              depth={10}
              fill={isTrue ? 'var(--accent-emerald)' : 'var(--iso-top)'}
              stroke={isTrue ? 'var(--accent-emerald)' : isFalse ? 'var(--accent-rose)' : 'var(--border-subtle)'}
              strokeWidth={isTrue ? 1.8 : 1}
              glowFilter={isTrue ? `url(#${glowId})` : undefined}
              highlightTop={false}
            />
            <text
              x={branchLaneX}
              y={cy + 33}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill={
                isTrue
                  ? 'var(--accent-emerald)'
                  : isFalse
                    ? 'var(--accent-rose)'
                    : 'var(--text-muted)'
              }
            >
              {statusLabel}
            </text>
            {/* Reference label for accessibility / unused warning */}
            <title>{gateText}</title>
          </g>
        );
      })}

      {/* Travelling 2.5D Variable Cube sliding down the gates & into the matched branch */}
      {travellingVar && (() => {
        const style = getTypeStyle(travellingVar.value);
        const valText = formatPyValue(travellingVar.value);
        const isChanged = changedSet.has(travellingVar.name);
        return (
          <g
            data-testid="branch-travelling-var"
            data-phase={phase}
            {...interactiveProps({
              id: `branch-token-${travellingVar.name}`,
              title: `Biến ${travellingVar.name}`,
              badge: style.typeName,
              badgeTone: style.badgeTone,
              valueText: valText,
              detail:
                phase === 'routed'
                  ? `Khối biến '${travellingVar.name} = ${valText}' đã khớp tại cổng ${focusGate?.spec.keyword} và rẽ vào nhánh thực thi.`
                  : `Khối biến '${travellingVar.name} = ${valText}' đang được kiểm tra qua chuỗi cổng if / elif / else.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${tokenX}px, ${tokenY - 6}px)`,
              transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <ShadedCube
              cx={0}
              cy={0}
              w={36}
              h={18}
              depth={20}
              fill={style.fill}
              stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
              strokeWidth={1.6}
              glowFilter={`url(#${softGlowId})`}
            />
            <rect
              x={-26}
              y={-28}
              width={52}
              height={17}
              rx={8.5}
              fill="var(--bg-elevated)"
              stroke={style.fill}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={-16}
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              className="font-mono"
              fill="var(--text-ink)"
            >
              {truncateText(valText, 8)}
            </text>
            <rect
              x={-30}
              y={18}
              width={60}
              height={15}
              rx={6}
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth={1}
            />
            <text
              x={0}
              y={28.5}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              className="font-mono"
              fill="var(--text-muted)"
            >
              {truncateText(travellingVar.name, 9)}
            </text>
          </g>
        );
      })()}

      {/* 2.5D Variable Shelf for other variables created/used in branches */}
      {shelfVars.length > 0 && (
        <g data-testid="branch-var-shelf">
          {shelfVars.map((v, idx) => {
            const style = getTypeStyle(v.value);
            const valText = formatPyValue(v.value);
            const isChanged = changedSet.has(v.name);
            const spacing = 128;
            const startX = 320 - ((shelfVars.length - 1) * spacing) / 2;
            const sx = startX + idx * spacing;
            return (
              <g
                key={v.name}
                data-testid={`branch-var-cube-${v.name}`}
                transform={`translate(${sx}, ${shelfY})`}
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
                  cy={-4}
                  w={34}
                  h={17}
                  depth={16}
                  fill={style.fill}
                  stroke={isChanged ? 'var(--accent-emerald)' : 'var(--bg-elevated)'}
                  strokeWidth={isChanged ? 1.8 : 1}
                  glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
                />
                <rect
                  x={-36}
                  y={-28}
                  width={72}
                  height={16}
                  rx={8}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? 'var(--accent-emerald)' : style.fill}
                  strokeWidth={1.2}
                />
                <text
                  x={0}
                  y={-17}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  className="font-mono"
                  fill="var(--text-ink)"
                >
                  {truncateText(valText, 10)}
                </text>
                <text
                  x={0}
                  y={24}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                  fill="var(--text-muted)"
                >
                  {truncateText(v.name, 12)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );

  return { content, viewBox };
}
