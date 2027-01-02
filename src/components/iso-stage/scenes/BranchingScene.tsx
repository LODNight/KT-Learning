import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { parse, type StmtNode } from '@/engine/python/parser';
import type { TraceStep } from '@/types/trace';
import {
  HardShadowPill,
  ISO_INK,
  ISO_MUTED,
  IsoPacketLayer,
  type IsoPacketSpec,
  type IsoTone,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  DEFAULT_LAB_VIEWBOX,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  type LabViewBox,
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
 * 9-layer Pure SVG "Robot & Cây xanh" Branching Scene:
 * Left: Robot Sensor Station (carrying active variable)
 * Center: Clean vertical chain of RoundedIsoBlock gates (if -> elif -> else)
 * Right: Outcome Garden Beds blooming on the matched branch
 * Connected by crisp 2:1 pipes with requestAnimationFrame signal packets.
 */
export function renderBranchingScene({
  step,
  allSteps,
  sourceCode,
  vars,
  changedSet,
  helpers,
}: BranchingSceneArgs): { content: React.ReactNode; viewBox: LabViewBox } {
  const { defsPrefix, interactiveProps } = helpers;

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
          <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={176} rx={46} h={20} tone="blue">
            <RobotEmblem cx={320} cy={170} scale={0.9} />
          </RoundedIsoBlock>
          <text
            x={320}
            y={242}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="var(--text-muted)"
          >
            Thêm câu lệnh if / elif / else để xem trạm cảm biến 2.5D
          </text>
        </g>
      ),
      viewBox: DEFAULT_LAB_VIEWBOX,
    };
  }

  const condCount = conditionalEntries.length;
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

  const totalRows = condCount + (elseEntry ? 1 : 0);
  const rowGap = totalRows >= 4 ? 86 : 104;
  const startY = totalRows === 1 ? 166 : totalRows === 2 ? 118 : totalRows === 3 ? 76 : 58;
  const robotX = 96;
  const robotY = startY + ((totalRows - 1) * rowGap) / 2 - 12;
  const gateX = 342;
  const outX = 532;

  // Group all condition-input vars under Robot on the left so secondary inputs don't float under `else`
  const allCondLabels = conditionalEntries.map((c) => c.item.spec.label).join(' ');
  const robotInputVars = vars.filter((v) => {
    if (v.name === travellingVar?.name) return true;
    const pat = new RegExp(`\\b${v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    return pat.test(allCondLabels);
  });
  const outcomeShelfVars = vars
    .filter((v) => !robotInputVars.some((rv) => rv.name === v.name))
    .slice(0, 3);

  const lastRowY = startY + (totalRows - 1) * rowGap;
  const robotStackBottom = robotY + 42 + Math.max(0, robotInputVars.length - 1) * 26;
  const shelfY = Math.max(lastRowY + 66, robotStackBottom + 24);
  const viewH = Math.max(
    360,
    outcomeShelfVars.length > 0 ? shelfY + 28 : Math.max(lastRowY + 72, robotStackBottom + 28)
  );
  const viewBox: LabViewBox = {
    minX: 0,
    minY: 0,
    width: 640,
    height: Math.round(viewH),
  };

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

  // Layer 3: Connector pipes + Layer 4: rAF packets
  const robToGate0Id = `${defsPrefix}-br-rob-g0`;
  const linkElements: React.ReactNode[] = [];
  const packets: IsoPacketSpec[] = [];

  linkElements.push(
    <path
      key={robToGate0Id}
      id={robToGate0Id}
      d={`M ${robotX + 42} ${robotY - 4} L ${gateX - 110} ${startY} L ${gateX - 50} ${startY}`}
      fill="none"
      stroke="#2563EB"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      markerEnd={`url(#${defsPrefix}-arrow-ink)`}
    />
  );
  if (
    phase === 'input' ||
    (phase === 'evaluating' && activeGateIdx === conditionalEntries[0]?.origIdx)
  ) {
    packets.push({ pathId: robToGate0Id, kind: 'cmd', phase: 0 });
  }

  conditionalEntries.forEach(({ item }, cIdx) => {
    const gy = startY + cIdx * rowGap;
    const isTrue = item.status === 'true';
    const isFalse = item.status === 'false';
    const trueLinkId = `${defsPrefix}-br-true-${cIdx}`;

    linkElements.push(
      <path
        key={trueLinkId}
        id={trueLinkId}
        d={`M ${gateX + 48} ${gy} L ${outX - 48} ${gy}`}
        fill="none"
        stroke={isTrue ? '#10B981' : ISO_MUTED}
        strokeWidth={isTrue ? 2.4 : 1.5}
        strokeDasharray={isTrue ? undefined : '5 4'}
        strokeLinecap="round"
        markerEnd={`url(#${defsPrefix}-${isTrue ? 'arrow-ink' : 'arrow-muted'})`}
      />
    );
    if (isTrue) {
      packets.push({ pathId: trueLinkId, kind: 'ok', phase: 0 });
    }

    const hasNextRow = cIdx < condCount - 1 || Boolean(elseEntry);
    if (hasNextRow) {
      const nextY = startY + (cIdx + 1) * rowGap;
      const falseLinkId = `${defsPrefix}-br-false-${cIdx}`;
      linkElements.push(
        <path
          key={falseLinkId}
          id={falseLinkId}
          d={`M ${gateX} ${gy + 36} L ${gateX} ${nextY - 26}`}
          fill="none"
          stroke={isFalse ? '#E11D48' : ISO_MUTED}
          strokeWidth={isFalse ? 2.3 : 1.5}
          strokeDasharray={isFalse ? undefined : '5 4'}
          strokeLinecap="round"
          markerEnd={`url(#${defsPrefix}-${isFalse ? 'arrow-ink' : 'arrow-muted'})`}
        />
      );
      if (isFalse && (cIdx < condCount - 1 || isElseActive)) {
        packets.push({ pathId: falseLinkId, kind: 'fail', phase: 0.25 });
      }
    }
  });

  if (elseEntry) {
    const elseY = startY + condCount * rowGap;
    const elseOutId = `${defsPrefix}-br-else-out`;
    linkElements.push(
      <path
        key={elseOutId}
        id={elseOutId}
        d={`M ${gateX + 46} ${elseY} L ${outX - 48} ${elseY}`}
        fill="none"
        stroke={isElseActive ? '#10B981' : ISO_MUTED}
        strokeWidth={isElseActive ? 2.4 : 1.4}
        strokeDasharray={isElseActive ? undefined : '5 4'}
        strokeLinecap="round"
        markerEnd={`url(#${defsPrefix}-${isElseActive ? 'arrow-ink' : 'arrow-muted'})`}
      />
    );
    if (isElseActive) {
      packets.push({ pathId: elseOutId, kind: 'ok', phase: 0 });
    }
  }

  const content = (
    <g data-testid="branch-waterfall-chain">
      {/* Layer 3: Connector Pipes */}
      <g>{linkElements}</g>

      {/* Layer 4: rAF Signal Packets */}
      <IsoPacketLayer packets={packets} />

      {/* Layer 5: Robot + Conditional Gates + Garden Outcomes */}
      <g>
        <g
          data-testid="branch-travelling-var"
          data-phase={phase}
          {...interactiveProps({
            id: `branch-token-${travellingVar?.name ?? 'robot'}`,
            title: travellingVar ? `Biến ${travellingVar.name}` : 'Trạm Robot',
            badge: travellingVar ? getTypeStyle(travellingVar.value).typeName : 'sensor',
            badgeTone: travellingVar ? getTypeStyle(travellingVar.value).badgeTone : 'blue',
            valueText: travellingVar ? formatPyValue(travellingVar.value) : '—',
            detail: travellingVar
              ? `Robot mang giá trị '${travellingVar.name} = ${formatPyValue(travellingVar.value)}' đi kiểm tra lần lượt qua từng cổng điều kiện.`
              : 'Robot đang gửi tín hiệu vào chuỗi cổng điều kiện.',
          })}
        >
          <RoundedIsoBlock
            prefix={defsPrefix}
            cx={robotX}
            cy={robotY}
            rx={44}
            h={20}
            tone="blue"
            activeRing={phase === 'input' || phase === 'evaluating'}
          >
            <RobotEmblem cx={robotX} cy={robotY - 6} scale={0.86} />
          </RoundedIsoBlock>
        </g>

        {conditionalEntries.map(({ item, origIdx }, condIdx) => {
          const gy = startY + condIdx * rowGap;
          const { spec, status } = item;
          const isPrimary = condIdx === primaryCondIdx;
          const isTrue = status === 'true';
          const isFalse = status === 'false';
          const isSkipped = status === 'skipped';
          const isEvaluatingHere = phase === 'evaluating' && activeGateIdx === origIdx;

          const gateTone: IsoTone = isTrue
            ? 'green'
            : isFalse
              ? 'rose'
              : isEvaluatingHere
                ? 'amber'
                : 'soil';

          const tip: IsoTooltipInfo = {
            id: `branch-gate-${origIdx}`,
            title: `Cổng ${condIdx + 1}: ${spec.keyword}`,
            badge: isTrue ? 'Đúng ✓' : isFalse ? 'Sai ✗' : isSkipped ? 'Bỏ qua' : 'Chờ',
            badgeTone: isTrue ? 'emerald' : isFalse ? 'rose' : isSkipped ? 'slate' : 'amber',
            valueText: spec.label,
            detail: isTrue
              ? `Điều kiện dòng ${spec.line} Đúng → chạy sang luống cây bên phải.`
              : isFalse
                ? `Điều kiện dòng ${spec.line} Sai → chuyển tín hiệu xuống cổng dưới.`
                : isSkipped
                  ? 'Bị bỏ qua vì cổng phía trên đã Đúng trước đó.'
                  : `Chờ kiểm tra điều kiện dòng ${spec.line}.`,
          };

          const condPillText = `${spec.keyword} ${truncateText(spec.label, 38)}`;
          const condPillW = Math.max(112, Math.min(220, condPillText.length * 5.9 + 20));
          // First gate pill sits cleanly above gate; subsequent elif pills sit cleanly to the LEFT so vertical arrow never crosses text!
          const condPillX = condIdx === 0 ? gateX : gateX - 56 - condPillW / 2;
          const condPillY = condIdx === 0 ? gy - 32 : gy + 2;

          return (
            <g
              key={spec.id}
              data-testid={`branch-gate-${origIdx}`}
              data-status={status}
              opacity={isSkipped ? 0.36 : 1}
              {...interactiveProps(tip)}
            >
              <g
                data-testid={isPrimary ? 'lab-logic-gate' : undefined}
                data-result={isPrimary ? overallResult : undefined}
              >
                <RoundedIsoBlock
                  prefix={defsPrefix}
                  cx={gateX}
                  cy={gy}
                  rx={46}
                  h={18}
                  tone={gateTone}
                  activeRing={isEvaluatingHere || isTrue}
                  ringColor={isTrue ? '#10B981' : '#2563EB'}
                >
                  <text
                    x={gateX}
                    y={gy + 3}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="800"
                    className="font-mono"
                    fill={ISO_INK}
                  >
                    {spec.keyword}
                  </text>
                </RoundedIsoBlock>
              </g>

              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={outX}
                cy={gy}
                rx={44}
                h={16}
                tone={isTrue ? 'green' : 'soil'}
                opacity={isFalse || isSkipped ? 0.38 : 1}
                activeRing={isTrue && phase === 'routed'}
                ringColor="#10B981"
              >
                <PlantGrowth cx={outX} cy={gy + 3} stage={isTrue ? 3 : 0} scale={0.78} />
              </RoundedIsoBlock>

              {condIdx > 0 && (
                <line
                  x1={condPillX + condPillW / 2}
                  y1={condPillY}
                  x2={gateX - 44}
                  y2={gy + 2}
                  stroke={isTrue ? '#10B981' : isFalse ? '#E11D48' : ISO_MUTED}
                  strokeWidth={1.3}
                  strokeDasharray="3 2"
                />
              )}
              <HardShadowPill
                cx={condPillX}
                cy={condPillY}
                text={condPillText}
                bg={
                  isTrue
                    ? '#DCFCE7'
                    : isFalse
                      ? '#FFE4E6'
                      : isEvaluatingHere
                        ? '#FEF3C7'
                        : '#FBF7F0'
                }
                color={isTrue ? '#047857' : isFalse ? '#BE123C' : ISO_INK}
                width={condPillW}
              />
              <HardShadowPill
                cx={outX}
                cy={gy + 42}
                text={isTrue ? 'Đúng (True) ✓' : isFalse ? 'Sai (False)' : isSkipped ? 'Bỏ qua' : 'Đúng (True)'}
                bg={isTrue ? '#DCFCE7' : isFalse ? '#FFE4E6' : '#FBF7F0'}
                color={isTrue ? '#047857' : isFalse ? '#BE123C' : '#7C756A'}
                width={104}
              />
            </g>
          );
        })}

        {elseEntry && (() => {
          const elseY = startY + condCount * rowGap;
          return (
            <g
              data-testid={`branch-gate-${elseEntry.origIdx}`}
              data-status={elseEntry.item.status}
              opacity={isElseSkipped ? 0.36 : 1}
              {...interactiveProps({
                id: 'branch-else-exit',
                title: 'Nhánh cuối: else',
                badge: isElseActive ? 'Đang chạy ✓' : isElseSkipped ? 'Bỏ qua' : 'Dự phòng',
                badgeTone: isElseActive ? 'emerald' : 'slate',
                detail:
                  'Khi tất cả các cổng if / elif phía trên đều Sai, chương trình đi vào nhánh else.',
              })}
            >
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={gateX}
                cy={elseY}
                rx={44}
                h={16}
                tone={isElseActive ? 'green' : 'soil'}
                activeRing={isElseActive}
                ringColor="#10B981"
              >
                <text
                  x={gateX}
                  y={elseY + 3}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  className="font-mono"
                  fill={ISO_INK}
                >
                  else
                </text>
              </RoundedIsoBlock>

              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={outX}
                cy={elseY}
                rx={44}
                h={16}
                tone={isElseActive ? 'green' : 'soil'}
                opacity={isElseSkipped ? 0.36 : 1}
                activeRing={isElseActive && phase === 'routed'}
                ringColor="#10B981"
              >
                <PlantGrowth cx={outX} cy={elseY + 3} stage={isElseActive ? 3 : 0} scale={0.78} />
              </RoundedIsoBlock>

              <HardShadowPill
                cx={outX}
                cy={elseY + 42}
                text={isElseActive ? 'Nhánh else ✓' : isElseSkipped ? 'Bỏ qua else' : 'Mặc định'}
                bg={isElseActive ? '#DCFCE7' : '#FBF7F0'}
                color={isElseActive ? '#047857' : '#7C756A'}
                width={96}
              />
            </g>
          );
        })()}
      </g>

      {/* Layer 6: All condition input variable pills stacked cleanly under Robot */}
      {robotInputVars.length > 0 ? (
        <g>
          {robotInputVars.map((v, idx) => {
            const label = truncateText(`${v.name} = ${formatPyValue(v.value)}`, 22);
            const isPrimaryVar = v.name === travellingVar?.name;
            return (
              <g
                key={v.name}
                data-testid={isPrimaryVar ? undefined : `branch-var-cube-${v.name}`}
              >
                <HardShadowPill
                  cx={robotX}
                  cy={robotY + 46 + idx * 26}
                  text={label}
                  bg={isPrimaryVar ? '#DBEAFE' : '#FBF7F0'}
                  color={isPrimaryVar ? '#1D4ED8' : ISO_INK}
                  width={Math.max(96, label.length * 6.2 + 20)}
                />
              </g>
            );
          })}
        </g>
      ) : (
        <HardShadowPill cx={robotX} cy={robotY + 46} text="Robot cảm biến" bg="#DBEAFE" color="#1D4ED8" width={114} />
      )}

      {/* Outcome variables created inside the matched branch */}
      {outcomeShelfVars.length > 0 && (
        <g data-testid="branch-var-shelf">
          {outcomeShelfVars.map((v, idx) => {
            const style = getTypeStyle(v.value);
            const valText = formatPyValue(v.value);
            const isChanged = changedSet.has(v.name);
            const spacing = 148;
            const sx = 320 - ((outcomeShelfVars.length - 1) * spacing) / 2 + idx * spacing;
            const label = truncateText(`${v.name} = ${valText}`, 20);
            return (
              <g
                key={v.name}
                data-testid={`branch-var-cube-${v.name}`}
                {...interactiveProps({
                  id: `branch-var-${v.name}`,
                  title: `Biến ${v.name}`,
                  badge: style.typeName,
                  badgeTone: style.badgeTone,
                  valueText: valText,
                  detail: `Biến '${v.name}' đang mang giá trị ${valText} (${style.labelVi}).`,
                })}
              >
                <HardShadowPill
                  cx={sx}
                  cy={shelfY}
                  text={label}
                  bg={isChanged ? '#DCFCE7' : '#FBF7F0'}
                  color={isChanged ? '#047857' : ISO_INK}
                  width={Math.max(110, label.length * 6.4 + 20)}
                />
              </g>
            );
          })}
        </g>
      )}
    </g>
  );

  return { content, viewBox };
}
