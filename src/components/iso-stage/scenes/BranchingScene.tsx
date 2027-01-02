import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { parse, type StmtNode } from '@/engine/python/parser';
import type { TraceStep } from '@/types/trace';
import { isoCubeFaces, projectIso } from '../isoMath';
import {
  HardShadowPill,
  ISO_INK,
  IsoPacketLayer,
  type IsoPacketSpec,
  PlantGrowth,
  RoundedIsoBlock,
} from './isoPrimitives';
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
      if (
        enteredElse ||
        (evalByLine.size > 0 &&
          idx > 0 &&
          gates.slice(0, idx).every((g) => evalByLine.get(g.line) === false) &&
          step.line >= spec.bodyStartLine)
      ) {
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

/**
 * True 2:1 Isometric Waterfall Gates matching the learner mental model:
 * - Each `if` / `elif` is a 2.5D twin-pillar scanner gate along the spine (0, idx * stepY).
 * - Right/East exit of each gate is the GREEN True bridge (Đúng).
 * - Straight/South-West path between gates is the RED False conduit (Sai -> next elif).
 * - `else` is the final RED fallback exit path straight out of the last conditional gate.
 */
export function renderBranchingScene({
  step,
  allSteps,
  sourceCode,
  vars,
  changedSet,
  helpers,
}: BranchingSceneArgs): { content: React.ReactNode; viewBox: LabViewBox } {
  const { defsPrefix, glowId, softGlowId, interactiveProps } = helpers;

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

  const conditionalEntries = evaluated
    .map((item, origIdx) => ({ item, origIdx }))
    .filter(({ item }) => item.spec.keyword !== 'else');
  const elseEntry =
    evaluated
      .map((item, origIdx) => ({ item, origIdx }))
      .find(({ item }) => item.spec.keyword === 'else') ?? null;

  if (conditionalEntries.length === 0) {
    return {
      content: (
        <g data-testid="lab-logic-gate" data-result="idle">
          <ShadedCube
            cx={320}
            cy={186}
            w={82}
            h={41}
            depth={15}
            fill="var(--iso-top)"
            stroke="var(--border-strong)"
          />
          <text
            x={320}
            y={238}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="var(--text-muted)"
          >
            Thêm câu lệnh if / elif / else để xem cổng kiểm duyệt 2.5D
          </text>
        </g>
      ),
      viewBox: DEFAULT_LAB_VIEWBOX,
    };
  }

  const condCount = conditionalEntries.length;
  const stepY = 1.95;
  const originX = 330;
  const originY = 112;

  const toScreen = (x: number, y: number, z = 0) => {
    const p = projectIso(x, y, z);
    return { sx: originX + p.sx, sy: originY + p.sy };
  };

  const entryTile = toScreen(0, -1.0);
  const lastCondY = (condCount - 1) * stepY;
  const elseTile1 = toScreen(0, lastCondY + 1.0);
  const elseTile2 = toScreen(0, lastCondY + 1.88);

  const allCondFailed = conditionalEntries.every(({ item }) => item.status === 'false');
  const isElseActive =
    elseEntry !== null ? elseEntry.item.status === 'true' : allCondFailed;
  const isElseSkipped =
    elseEntry !== null
      ? elseEntry.item.status === 'skipped'
      : conditionalEntries.some(({ item }) => item.status === 'true');

  const focusOrigIdx =
    matchedGateIdx >= 0 ? matchedGateIdx : activeGateIdx >= 0 ? activeGateIdx : 0;
  const focusGate = evaluated[focusOrigIdx];
  const travellingVar = pickTravellingVar(vars, focusGate?.spec.label ?? '');
  const shelfVars = vars.filter((v) => v.name !== travellingVar?.name).slice(0, 4);

  // Position travelling 2.5D variable cube along true isometric track
  let tokenPos = entryTile;
  if (phase === 'routed' && matchedGateIdx >= 0) {
    if (elseEntry && matchedGateIdx === elseEntry.origIdx) {
      tokenPos = elseTile2;
    } else {
      const condIdx = conditionalEntries.findIndex((c) => c.origIdx === matchedGateIdx);
      if (condIdx >= 0) {
        tokenPos = toScreen(1.92, condIdx * stepY);
      }
    }
  } else if (phase === 'evaluating' && activeGateIdx >= 0) {
    const condIdx = conditionalEntries.findIndex((c) => c.origIdx === activeGateIdx);
    if (condIdx >= 0) {
      tokenPos = toScreen(0, condIdx * stepY);
    }
  }

  // Auto-fit isometric camera viewBox
  const firstBridgeEnd = toScreen(1.92, 0);
  const lastBridgeEnd = toScreen(1.92, lastCondY);
  const shelfY = Math.max(elseTile2.sy, lastBridgeEnd.sy) + 74;

  const minX = Math.min(elseTile2.sx - 150, toScreen(0, lastCondY).sx - 205);
  const maxX = Math.max(firstBridgeEnd.sx + 132, lastBridgeEnd.sx + 132);
  const minY = entryTile.sy - 88;
  const maxY =
    shelfVars.length > 0
      ? shelfY + 52
      : Math.max(elseTile2.sy + 64, lastBridgeEnd.sy + 58);

  const contentW = maxX - minX;
  const contentH = maxY - minY;
  const viewW = Math.max(540, Math.round(contentW));
  const viewH = Math.max(320, Math.round(contentH));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const viewBox: LabViewBox = {
    minX: Math.round(centerX - viewW / 2),
    minY: Math.round(centerY - viewH / 2),
    width: viewW,
    height: viewH,
  };

  // Preserve primary gate data-result contract for tests
  const primaryCondIdx = Math.max(
    0,
    conditionalEntries.findIndex((c) => c.origIdx === focusOrigIdx)
  );
  const overallResult =
    conditionalEntries.some(({ item }) => item.status === 'true')
      ? 'true'
      : conditionalEntries.some(({ item }) => item.status === 'false')
        ? 'false'
        : 'idle';

  const content = (
    <g data-testid="branch-waterfall-chain">
      {/* Entry Isometric Track Tile before Gate 1 */}
      {(() => {
        const slab = isoCubeFaces(entryTile.sx, entryTile.sy, 62, 31, 11);
        return (
          <g>
            <polygon points={slab.top} fill="var(--iso-top)" stroke="var(--border-subtle)" />
            <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
            <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
            <line
              x1={entryTile.sx + 8}
              y1={entryTile.sy - 4}
              x2={entryTile.sx - 10}
              y2={entryTile.sy + 5}
              stroke="var(--accent-blue)"
              strokeWidth={2.8}
              strokeLinecap="round"
              opacity={0.75}
            />
          </g>
        );
      })()}

      {/* Conditional Gates (if, elif 1, elif 2...) painted back-to-front */}
      {conditionalEntries.map(({ item, origIdx }, condIdx) => {
        const yCoord = condIdx * stepY;
        const gatePos = toScreen(0, yCoord);
        const bridgeMid = toScreen(1.02, yCoord);
        const bridgeEnd = toScreen(1.92, yCoord);
        const nextConnector =
          condIdx < condCount - 1 ? toScreen(0, yCoord + stepY * 0.5) : null;

        const { spec, status } = item;
        const isPrimary = condIdx === primaryCondIdx;
        const isTrue = status === 'true';
        const isFalse = status === 'false';
        const isSkipped = status === 'skipped';

        const signalColor = isTrue
          ? 'var(--accent-emerald)'
          : isFalse
            ? 'var(--accent-rose)'
            : isSkipped
              ? 'var(--iso-wall-top)'
              : 'var(--accent-amber)';

        const statusLabel = isTrue
          ? 'Đúng (True)'
          : isFalse || isSkipped
            ? 'Đúng (Bỏ qua)'
            : 'Đúng (True)';

        const plaqueText = `${spec.keyword} ${truncateText(spec.label, 16)}`;
        const plaqueW = Math.max(96, plaqueText.length * 7.2 + 24);
        const plaqueX = gatePos.sx - 56 - plaqueW / 2;
        const plaqueY = gatePos.sy - 36;

        const tip: IsoTooltipInfo = {
          id: `branch-gate-${origIdx}`,
          title: `Cổng ${condIdx + 1}: ${spec.keyword}`,
          badge: isTrue ? 'Đúng (True)' : isFalse ? 'Sai (False)' : isSkipped ? 'Bỏ qua' : 'Chờ',
          badgeTone: isTrue ? 'emerald' : isFalse ? 'rose' : isSkipped ? 'slate' : 'amber',
          valueText: spec.label,
          detail: isTrue
            ? `Điều kiện dòng ${spec.line} Đúng → khối biến rẽ sang đường xanh bên phải.`
            : isFalse
              ? `Điều kiện dòng ${spec.line} Sai → đi tiếp đường đỏ xuống dưới.`
              : isSkipped
                ? 'Bị bỏ qua vì cổng phía trên đã Đúng trước đó.'
                : `Chờ kiểm tra điều kiện dòng ${spec.line}.`,
        };

        return (
          <g
            key={spec.id}
            data-testid={`branch-gate-${origIdx}`}
            data-status={status}
            opacity={isSkipped ? 0.36 : 1}
            {...interactiveProps(tip)}
          >
            {/* RED South-West False Connector down to next elif gate */}
            {nextConnector && (() => {
              const connSlab = isoCubeFaces(nextConnector.sx, nextConnector.sy, 54, 27, 10);
              return (
                <g opacity={isTrue || isSkipped ? 0.35 : 1}>
                  <polygon
                    points={connSlab.top}
                    fill={isFalse ? 'var(--accent-rose)' : 'var(--accent-rose-soft)'}
                    stroke="var(--accent-rose)"
                    strokeWidth={isFalse ? 1.6 : 1}
                  />
                  <polygon points={connSlab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
                  <polygon points={connSlab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
                  <line
                    x1={nextConnector.sx + 9}
                    y1={nextConnector.sy - 4.5}
                    x2={nextConnector.sx - 9}
                    y2={nextConnector.sy + 4.5}
                    stroke={isFalse ? '#FFFFFF' : 'var(--accent-rose)'}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                  />
                </g>
              );
            })()}

            {/* GREEN East True Bridge */}
            <g opacity={isFalse ? 0.38 : 1}>
              {[bridgeMid, bridgeEnd].map((pt, bIdx) => (
                <g
                  key={`br-${origIdx}-${bIdx}`}
                  style={{
                    transform: `translateY(${isTrue ? -3 : 0}px)`,
                    transition: 'transform 260ms ease',
                  }}
                >
                  <ShadedCube
                    cx={pt.sx}
                    cy={pt.sy}
                    w={60}
                    h={30}
                    depth={11}
                    fill={isTrue ? 'var(--accent-emerald)' : 'var(--accent-emerald-soft)'}
                    stroke="var(--accent-emerald)"
                    strokeWidth={isTrue ? 1.6 : 1}
                    glowFilter={isTrue ? `url(#${softGlowId})` : undefined}
                  />
                </g>
              ))}

              {/* Clean status pill to the right of Green bridge tip */}
              <g transform={`translate(${bridgeEnd.sx + 74}, ${bridgeEnd.sy + 4})`}>
                <rect
                  x={-44}
                  y={-11}
                  width={88}
                  height={22}
                  rx={11}
                  fill={isTrue ? 'var(--accent-emerald)' : 'var(--bg-elevated)'}
                  stroke={isFalse ? 'var(--accent-rose)' : 'var(--accent-emerald)'}
                  strokeWidth={1.2}
                />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={
                    isTrue
                      ? '#FFFFFF'
                      : isFalse
                        ? 'var(--accent-rose)'
                        : 'var(--accent-emerald)'
                  }
                >
                  {statusLabel}
                </text>
              </g>
            </g>

            {/* 2.5D Rounded Isometric Scanner Gate */}
            <g
              data-testid={isPrimary ? 'lab-logic-gate' : undefined}
              data-result={isPrimary ? overallResult : undefined}
            >
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={gatePos.sx}
                cy={gatePos.sy}
                rx={40}
                h={15}
                tone={isTrue ? 'green' : isFalse ? 'rose' : 'soil'}
                activeRing={phase === 'evaluating' && activeGateIdx === origIdx}
              />
              <ShadedCube
                cx={gatePos.sx - 20}
                cy={gatePos.sy - 32}
                w={13}
                h={6.5}
                depth={34}
                fill="var(--iso-wall-top)"
                stroke={ISO_INK}
              />
              <ShadedCube
                cx={gatePos.sx + 20}
                cy={gatePos.sy - 32}
                w={13}
                h={6.5}
                depth={34}
                fill="var(--iso-wall-top)"
                stroke={ISO_INK}
              />
              <ShadedCube
                cx={gatePos.sx}
                cy={gatePos.sy - 46}
                w={54}
                h={20}
                depth={11}
                fill={signalColor}
                stroke={ISO_INK}
                glowFilter={isTrue || isFalse ? `url(#${glowId})` : undefined}
              />
              <circle
                cx={gatePos.sx}
                cy={gatePos.sy - 61}
                r={7}
                fill={signalColor}
                stroke="#FFFFFF"
                strokeWidth={2}
                filter={isTrue || isFalse ? `url(#${glowId})` : undefined}
              />
              {isTrue && (
                <PlantGrowth cx={bridgeEnd.sx} cy={bridgeEnd.sy - 4} stage={3} scale={0.72} />
              )}
              {phase === 'evaluating' && activeGateIdx === origIdx && (
                <line
                  x1={gatePos.sx}
                  y1={gatePos.sy - 38}
                  x2={gatePos.sx}
                  y2={gatePos.sy - 4}
                  stroke={signalColor}
                  strokeWidth={3.5}
                  strokeDasharray="4 3"
                  opacity={0.9}
                />
              )}

              {/* Condition Callout Plaque on upper-left */}
              <line
                x1={plaqueX + plaqueW / 2}
                y1={plaqueY}
                x2={gatePos.sx - 24}
                y2={gatePos.sy - 34}
                stroke={signalColor}
                strokeWidth={1.3}
                strokeDasharray="3 2"
                opacity={0.75}
              />
              <HardShadowPill
                cx={plaqueX}
                cy={plaqueY}
                text={plaqueText}
                bg={isTrue ? '#DCFCE7' : isFalse ? '#FFE4E6' : '#FBF7F0'}
                color={isTrue ? '#047857' : isFalse ? '#BE123C' : ISO_INK}
                width={plaqueW}
              />
            </g>
          </g>
        );
      })}

      {/* Final RED Exit Path straight out of the last gate (= else branch!) */}
      <g
        data-testid={elseEntry ? `branch-gate-${elseEntry.origIdx}` : 'branch-else-path'}
        data-status={elseEntry ? elseEntry.item.status : isElseActive ? 'true' : isElseSkipped ? 'skipped' : 'pending'}
        opacity={isElseSkipped ? 0.36 : 1}
        {...interactiveProps({
          id: 'branch-else-exit',
          title: elseEntry ? 'Đường dẫn cuối: else' : 'Đường thoát Sai (False)',
          badge: isElseActive ? 'Đang đi vào' : isElseSkipped ? 'Bỏ qua' : 'Dự phòng',
          badgeTone: isElseActive ? 'rose' : 'slate',
          detail: elseEntry
            ? 'Khi tất cả các cổng if / elif phía trên đều Sai, khối biến đi thẳng theo đường đỏ cuối cùng vào nhánh else.'
            : 'Khi tất cả điều kiện phía trên đều Sai, luồng đi thẳng thoát ra khỏi khối if.',
        })}
      >
        {[elseTile1, elseTile2].map((pt, idx) => (
          <g
            key={`else-tile-${idx}`}
            style={{
              transform: `translateY(${isElseActive ? -3 : 0}px)`,
              transition: 'transform 260ms ease',
            }}
          >
            <ShadedCube
              cx={pt.sx}
              cy={pt.sy}
              w={60}
              h={30}
              depth={11}
              fill={isElseActive ? 'var(--accent-rose)' : 'var(--accent-rose-soft)'}
              stroke="var(--accent-rose)"
              strokeWidth={isElseActive ? 1.6 : 1}
              glowFilter={isElseActive ? `url(#${softGlowId})` : undefined}
            />
          </g>
        ))}

        {/* Clean else / Sai label pill to the left of the final red tile */}
        <HardShadowPill
          cx={elseTile2.sx - 76}
          cy={elseTile2.sy + 8}
          text={elseEntry ? (isElseSkipped ? 'else (Bỏ qua)' : 'else (Sai)') : 'Sai (False)'}
          bg={isElseActive ? '#FFE4E6' : '#FBF7F0'}
          color={isElseActive ? '#BE123C' : '#9F1239'}
          width={98}
        />
      </g>

      {/* Active signal packet flowing along matched branch */}
      {(() => {
        const flowPackets: IsoPacketSpec[] = [];
        const flowPaths: React.ReactNode[] = [];
        conditionalEntries.forEach(({ item }, gIdx) => {
          const gPos = toScreen(0, gIdx * stepY);
          const tEnd = toScreen(1.92, gIdx * stepY);
          if (item.status === 'true') {
            const pId = `${defsPrefix}-br-true-${gIdx}`;
            flowPaths.push(
              <path
                key={pId}
                id={pId}
                d={`M ${gPos.sx + 24} ${gPos.sy + 12} L ${tEnd.sx} ${tEnd.sy}`}
                fill="none"
                stroke="#10B981"
                strokeWidth={2}
                strokeOpacity={0.5}
              />
            );
            flowPackets.push({ pathId: pId, kind: 'ok', phase: 0 });
          } else if (item.status === 'false' && gIdx < condCount - 1) {
            const nPos = toScreen(0, (gIdx + 1) * stepY);
            const pId = `${defsPrefix}-br-false-${gIdx}`;
            flowPaths.push(
              <path
                key={pId}
                id={pId}
                d={`M ${gPos.sx - 20} ${gPos.sy + 16} L ${nPos.sx + 14} ${nPos.sy - 8}`}
                fill="none"
                stroke="#E11D48"
                strokeWidth={2}
                strokeOpacity={0.45}
              />
            );
            flowPackets.push({ pathId: pId, kind: 'fail', phase: 0.25 });
          }
        });
        return (
          <>
            {flowPaths}
            <IsoPacketLayer packets={flowPackets} />
          </>
        );
      })()}

      {/* Travelling 2.5D Variable Cube */}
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
                  ? `Khối biến '${travellingVar.name} = ${valText}' đã đi vào nhánh ${focusGate?.spec.keyword}.`
                  : `Khối biến '${travellingVar.name} = ${valText}' đang đi qua chuỗi cổng kiểm duyệt.`,
            })}
            style={{
              cursor: 'pointer',
              transform: `translate(${tokenPos.sx}px, ${tokenPos.sy - 18}px)`,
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
              strokeWidth={1.5}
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
              y={22}
              width={60}
              height={15}
              rx={7}
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth={1}
            />
            <text
              x={0}
              y={32.5}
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

      {/* 2.5D Isometric Variable Pedestal Shelf for secondary variables */}
      {shelfVars.length > 0 && (
        <g data-testid="branch-var-shelf">
          {shelfVars.map((v, idx) => {
            const style = getTypeStyle(v.value);
            const valText = formatPyValue(v.value);
            const isChanged = changedSet.has(v.name);
            const spacing = 120;
            const centerShelfX = viewBox.minX + viewBox.width / 2;
            const sx = centerShelfX - ((shelfVars.length - 1) * spacing) / 2 + idx * spacing;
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
                  cy={10}
                  w={54}
                  h={27}
                  depth={8}
                  fill="var(--iso-top)"
                  stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                  highlightTop={false}
                />
                <ShadedCube
                  cx={0}
                  cy={-6}
                  w={32}
                  h={16}
                  depth={16}
                  fill={style.fill}
                  stroke={isChanged ? 'var(--accent-emerald)' : '#ffffff'}
                  strokeWidth={isChanged ? 1.6 : 1}
                  glowFilter={isChanged ? `url(#${softGlowId})` : undefined}
                />
                <rect
                  x={-36}
                  y={-30}
                  width={72}
                  height={16}
                  rx={8}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? 'var(--accent-emerald)' : style.fill}
                  strokeWidth={1.2}
                />
                <text
                  x={0}
                  y={-19}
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
                  y={36}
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
