import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { PyValue, TraceStep } from '@/types/trace';
import { projectIso, sortPainterOrder } from '../isoMath';
import {
  HardShadowPill,
  ISO_INK,
  type IsoTone,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  DEFAULT_LAB_VIEWBOX,
  getTypeStyle,
  IsoCallout,
  IsoMotionSlab,
  IsoPacket,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  type LabViewBox,
  truncateText,
} from './labShared';

export interface VariablesSceneArgs {
  step: TraceStep | null;
  vars: LabVarEntry[];
  changedSet: Set<string>;
  stableVarNames: string[];
  everHasOutput: boolean;
  layoutMode: 'grid' | 'row';
  helpers: LabSceneHelpers;
}

function toneForValue(val: PyValue): IsoTone {
  if (typeof val === 'number') return 'blue';
  if (typeof val === 'string') return 'amber';
  if (typeof val === 'boolean') return 'green';
  if (val === null) return 'soil';
  return 'cyan';
}

const PILL_BG: Record<IsoTone, string> = {
  blue: '#EAF4FE',
  green: '#E6F7ED',
  soil: '#F5EFE4',
  amber: '#FEF4DB',
  rose: '#FDE9E6',
  cyan: '#E6F6F9',
};

const PILL_COLOR: Record<IsoTone, string> = {
  blue: '#1D4ED8',
  green: '#047857',
  soil: ISO_INK,
  amber: '#92400E',
  rose: '#BE123C',
  cyan: '#0E7490',
};

export function renderVariablesScene({
  step,
  vars,
  changedSet,
  stableVarNames,
  everHasOutput,
  layoutMode,
  helpers,
}: VariablesSceneArgs): {
  content: React.ReactNode;
  viewBox: LabViewBox;
} {
  const { defsPrefix, glowId, softGlowId, beamPathId, interactiveProps } = helpers;

  if (vars.length === 0) {
    const cx = 320;
    const cy = 178;
    return {
      viewBox: DEFAULT_LAB_VIEWBOX,
      content: (
        <g>
          <RoundedIsoBlock prefix={defsPrefix} cx={cx} cy={cy} rx={58} h={14} tone="soil" />
          <RobotEmblem cx={cx} cy={cy - 18} scale={0.95} />
          <text
            x={cx}
            y={cy + 62}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="12"
            fontWeight="600"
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

  const padX = 112;
  const padTop = 124;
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

  const primaryChangedNode =
    positioned.find((node) => changedSet.has(node.item.name)) ?? null;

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
        } ${Math.min(printSourceNode.cy, consolePos.cy) - 104} ${
          consolePos.cx - 46
        } ${consolePos.cy - 24}`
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
            stroke={ISO_INK}
            strokeOpacity={0.22}
            strokeWidth={2}
            strokeDasharray="6 6"
          />
        )}

        {positioned.map(({ item: node, cx, cy }) => {
          const isChanged = changedSet.has(node.name);
          const isPrintSource = printSourceNode?.item.name === node.name;
          const lift = isChanged ? 10 : isPrintSource ? 5 : 0;
          const style = getTypeStyle(node.value);
          const tone = toneForValue(node.value);
          const formatted = formatPyValue(node.value);
          const displayVal = truncateText(formatted, 11);
          const displayName = truncateText(node.name, 13);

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

          const plaqueTone: IsoTone = isPrintSource ? 'green' : tone;
          const isHighlighted = isChanged || isPrintSource;

          return (
            <g
              key={node.name}
              data-testid={`lab-var-${node.name}`}
              data-changed={String(isChanged)}
              transform={`translate(${cx}, ${cy})`}
              {...interactiveProps(tip)}
            >
              {/* Layer 5: Grounded rounded soil pedestal */}
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={0}
                cy={-2}
                rx={42}
                h={11}
                tone="soil"
                activeRing={isHighlighted}
                ringColor={isPrintSource ? '#10B981' : '#2563EB'}
              />

              {/* Energy prism drops & squashes onto the grounded pedestal */}
              <IsoMotionSlab
                x={0}
                y={0}
                liftY={-lift}
                spawnOffsetY={-40}
                originY={2}
                pulseKey={
                  isChanged
                    ? `${node.name}-${formatted}-${step?.stepIndex ?? 0}`
                    : undefined
                }
              >
                <RoundedIsoBlock
                  prefix={defsPrefix}
                  cx={0}
                  cy={-30}
                  rx={27}
                  h={22}
                  tone={tone}
                />

                {/* Hard-shadow pill for crisp value readability */}
                <HardShadowPill
                  cx={0}
                  cy={-33}
                  text={displayVal}
                  bg={isChanged ? PILL_BG[tone] : '#FBF7F0'}
                  color={isChanged ? PILL_COLOR[tone] : ISO_INK}
                  width={Math.max(48, displayVal.length * 6.8 + 18)}
                />

                {isHighlighted && (
                  <circle
                    cx={22}
                    cy={-44}
                    r={4.5}
                    fill="#10B981"
                    stroke={ISO_INK}
                    strokeWidth={1.3}
                  />
                )}
              </IsoMotionSlab>

              {/* Layer 6: Variable name plaque grounded cleanly below pedestal */}
              <HardShadowPill
                cx={0}
                cy={38}
                text={displayName}
                bg={isHighlighted ? PILL_BG[plaqueTone] : '#FBF7F0'}
                color={isHighlighted ? PILL_COLOR[plaqueTone] : ISO_INK}
                width={Math.max(64, displayName.length * 6.6 + 22)}
              />
            </g>
          );
        })}

        {/* Direct leader-line callout on primary changed variable */}
        {primaryChangedNode && (() => {
          const formatted = formatPyValue(primaryChangedNode.item.value);
          const calloutText = `${primaryChangedNode.item.name} = ${truncateText(formatted, 12)}`;
          const alignLeft = primaryChangedNode.cx > centerX + 40;
          return (
            <IsoCallout
              anchorX={primaryChangedNode.cx + (alignLeft ? -20 : 20)}
              anchorY={primaryChangedNode.cy - 54}
              labelX={primaryChangedNode.cx + (alignLeft ? -42 : 42)}
              labelY={primaryChangedNode.cy - 82}
              text={calloutText}
              tone="active"
              align={alignLeft ? 'left' : 'right'}
            />
          );
        })()}

        {/* Energy beam + flying packet from printed variable -> 2.5D Console Monitor Station */}
        {isPrintEvent && printSourceNode && consolePos && beamD && (
          <g data-testid="lab-print-beam" pointerEvents="none">
            <path
              id={beamPathId}
              d={beamD}
              fill="none"
              stroke="#10B981"
              strokeWidth={2.5}
              strokeDasharray="6 5"
              strokeLinecap="round"
              style={{ animation: 'isoBeamFlow 0.85s linear infinite' }}
              filter={`url(#${softGlowId})`}
            />
            <circle
              data-testid="lab-print-orb"
              r={5}
              fill="#10B981"
              stroke="#FBF7F0"
              strokeWidth={1.5}
              filter={`url(#${glowId})`}
            >
              <animateMotion dur="0.75s" repeatCount="indefinite" path={beamD} />
            </circle>
            <IsoPacket
              fromX={printSourceNode.cx + 24}
              fromY={printSourceNode.cy - 22}
              toX={consolePos.cx - 38}
              toY={consolePos.cy - 22}
              color="#10B981"
              stepKey={`print-${step?.stepIndex ?? 0}`}
            />
            <circle
              cx={consolePos.cx - 38}
              cy={consolePos.cy - 22}
              r={3.5}
              fill="#10B981"
              stroke={ISO_INK}
              strokeWidth={1}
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
              {(() => {
                const screenVal = truncateText(lastOutputLine || '...', 10);
                return (
                  <>
                    <RoundedIsoBlock
                      prefix={defsPrefix}
                      cx={0}
                      cy={-2}
                      rx={44}
                      h={11}
                      tone={isPrintEvent ? 'green' : 'soil'}
                      activeRing={isPrintEvent}
                      ringColor="#10B981"
                    />

                    {/* Console monitor chassis */}
                    <rect
                      x={-46}
                      y={-46}
                      width={92}
                      height={42}
                      rx={9}
                      fill="#FBF7F0"
                      stroke={ISO_INK}
                      strokeWidth={1.65}
                    />
                    <rect
                      x={-40}
                      y={-40}
                      width={80}
                      height={30}
                      rx={5}
                      fill="#1E2430"
                    />
                    <text
                      key={`screen-${step!.output.length}-${lastOutputLine}`}
                      x={-34}
                      y={-21.5}
                      fill="#34D399"
                      fontSize="9.5"
                      fontWeight="700"
                      className="font-mono"
                    >
                      &gt; {screenVal}
                    </text>

                    <HardShadowPill
                      cx={0}
                      cy={38}
                      text="Console"
                      bg={isPrintEvent ? PILL_BG.green : '#FBF7F0'}
                      color={isPrintEvent ? PILL_COLOR.green : ISO_INK}
                      width={74}
                    />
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
}
