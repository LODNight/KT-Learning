import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import { isoDiamondPoints } from '../isoMath';
import {
  HardShadowPill,
  ISO_INK,
  ISO_MUTED,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  IsoCallout,
  IsoMotionSlab,
  IsoPacket,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  truncateText,
} from './labShared';

export interface FunctionSceneArgs {
  step: TraceStep | null;
  helpers: LabSceneHelpers;
}

function formatFrameLabel(functionName: string, args: Record<string, unknown>): string {
  const firstArg = Object.values(args)[0];
  if (firstArg !== undefined) {
    return `${functionName}(${formatPyValue(firstArg as Parameters<typeof formatPyValue>[0])})`;
  }
  return `${functionName}()`;
}

export function renderFunctionScene({
  step,
  helpers,
}: FunctionSceneArgs): React.ReactNode {
  const { defsPrefix, interactiveProps } = helpers;
  const stack = step?.callStack ?? [];
  const activeFrame = stack.length > 0 ? stack[stack.length - 1] : null;
  const isCalling = step?.event === 'call';
  const isReturning = step?.event === 'return';
  const fnLabel = activeFrame ? `${activeFrame.functionName}()` : 'Chờ gọi hàm';
  const argsEntries = activeFrame ? Object.entries(activeFrame.args).slice(0, 4) : [];

  const visibleFrames = stack.slice(-4);
  const hiddenCount = Math.max(0, stack.length - visibleFrames.length);

  // Stage geometry (viewBox 0 0 640 360)
  const inputCx = 94;
  const padCy = 228;
  const stackCx = 264;
  const stackBaseCy = 258;
  const slabBaseY = 232;
  const slabStepY = 38;
  const returnCx = 548;

  const topSlabY =
    visibleFrames.length > 0
      ? slabBaseY - (visibleFrames.length - 1) * slabStepY
      : slabBaseY;

  const inputTip: IsoTooltipInfo = {
    id: 'fn-input',
    title: 'Bệ tham số đầu vào',
    badge: `${argsEntries.length} tham số`,
    badgeTone: 'blue',
    valueText:
      argsEntries.length > 0
        ? argsEntries.map(([k, v]) => `${k}=${formatPyValue(v)}`).join(', ')
        : 'Không có tham số',
    detail: activeFrame
      ? `Các giá trị được truyền vào hàm ${activeFrame.functionName}() ở dòng ${activeFrame.callLine}.`
      : 'Tham số đầu vào sẽ xuất hiện ở đây khi hàm được gọi.',
  };

  const coreTip: IsoTooltipInfo = {
    id: 'fn-core',
    title: 'Ngăn xếp gọi (Call Stack)',
    badge: activeFrame ? `Độ sâu ${stack.length}` : 'Nghỉ',
    badgeTone: isReturning ? 'emerald' : activeFrame ? 'blue' : 'slate',
    valueText: fnLabel,
    detail: activeFrame
      ? `Đang thực thi khung gọi '${activeFrame.functionName}' (gọi tại dòng ${activeFrame.callLine}).`
      : 'Chưa có hàm nào nằm trên ngăn xếp gọi (Call Stack).',
  };

  const returnTip: IsoTooltipInfo = {
    id: 'fn-return',
    title: 'Bệ đầu ra (return)',
    badge: isReturning ? 'Đang trả về' : 'Chờ',
    badgeTone: isReturning ? 'emerald' : 'slate',
    detail: isReturning
      ? step?.explanationVi ?? 'Hàm đang trả kết quả về nơi đã gọi.'
      : 'Bệ return sẽ nảy mầm và sáng xanh lá khi hàm trả kết quả.',
  };

  const stepPacketKey = `${step?.stepIndex ?? 0}-${step?.event ?? 'idle'}`;
  const inPathD = `M ${inputCx + 42} ${padCy - 2} Q ${(inputCx + stackCx) / 2} ${padCy - 34} ${stackCx - 64} ${stackBaseCy - 6}`;
  const outPathD = `M ${stackCx + 64} ${topSlabY + 4} Q ${(stackCx + returnCx) / 2} ${Math.min(topSlabY, padCy) - 34} ${returnCx - 44} ${padCy - 2}`;

  return (
    <g>
      {/* Layer 3: Smooth isometric curved connector paths */}
      <g className="layer-links" pointerEvents="none">
        <path
          d={inPathD}
          fill="none"
          stroke={activeFrame ? '#2563EB' : ISO_MUTED}
          strokeWidth={activeFrame ? 2.2 : 1.5}
          strokeDasharray={activeFrame ? undefined : '5 4'}
          strokeLinecap="round"
          markerEnd={`url(#${defsPrefix}-${activeFrame ? 'arrow-ink' : 'arrow-muted'})`}
          opacity={activeFrame ? 0.9 : 0.55}
        />
        <path
          d={outPathD}
          fill="none"
          stroke={isReturning ? '#10B981' : ISO_MUTED}
          strokeWidth={isReturning ? 2.4 : 1.5}
          strokeDasharray={isReturning ? undefined : '5 4'}
          strokeLinecap="round"
          markerEnd={`url(#${defsPrefix}-${isReturning ? 'arrow-ink' : 'arrow-muted'})`}
          opacity={isReturning ? 0.95 : 0.5}
        />
      </g>

      {/* Input Pad (Left) */}
      <g {...interactiveProps(inputTip)} style={{ cursor: 'pointer' }}>
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={inputCx}
          cy={padCy - 2}
          rx={44}
          h={12}
          tone={argsEntries.length > 0 ? 'blue' : 'soil'}
          activeRing={isCalling}
          ringColor="#2563EB"
        />
        <HardShadowPill
          cx={inputCx}
          cy={padCy + 42}
          text="Đầu vào (args)"
          bg={argsEntries.length > 0 ? '#EAF4FE' : '#FBF7F0'}
          color={argsEntries.length > 0 ? '#1D4ED8' : ISO_INK}
          width={98}
        />
        {argsEntries.length === 0 ? (
          <text
            x={inputCx}
            y={padCy + 2}
            textAnchor="middle"
            fill={ISO_MUTED}
            fontSize="11"
            fontWeight="700"
            className="font-mono"
          >
            ( )
          </text>
        ) : (
          argsEntries.slice(0, 3).map(([k, v], i) => {
            const offset = (i - (Math.min(argsEntries.length, 3) - 1) / 2) * 30;
            const val = truncateText(`${k}=${formatPyValue(v)}`, 8);
            return (
              <g key={k} transform={`translate(${inputCx + offset}, ${padCy - 22 - i * 18})`}>
                <RoundedIsoBlock
                  prefix={defsPrefix}
                  cx={0}
                  cy={0}
                  rx={14}
                  h={9}
                  tone="cyan"
                />
                <HardShadowPill
                  cx={0}
                  cy={-16}
                  text={val}
                  bg="#FBF7F0"
                  color={ISO_INK}
                  width={Math.max(46, val.length * 6.2 + 14)}
                />
              </g>
            );
          })
        )}
      </g>

      {/* Center Stage: Eco-Lab CALL STACK Base Platform + Dashed Capacity Wireframe */}
      <g {...interactiveProps(coreTip)} style={{ cursor: 'pointer' }}>
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={stackCx}
          cy={stackBaseCy - 2}
          rx={68}
          h={14}
          tone="soil"
          activeRing={Boolean(activeFrame)}
          ringColor={isReturning ? '#10B981' : '#2563EB'}
        />

        {/* Subtle dashed capacity wireframe rising around the stack slot */}
        <g pointerEvents="none" opacity={0.38}>
          <polygon
            points={isoDiamondPoints(stackCx, 96, 114, 57)}
            fill="none"
            stroke={ISO_INK}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <line
            x1={stackCx - 57}
            y1={stackBaseCy}
            x2={stackCx - 57}
            y2={96}
            stroke={ISO_INK}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <line
            x1={stackCx + 57}
            y1={stackBaseCy}
            x2={stackCx + 57}
            y2={96}
            stroke={ISO_INK}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        </g>

        {/* Idle central station slab when stack is empty */}
        {stack.length === 0 && (
          <g>
            <RoundedIsoBlock
              prefix={defsPrefix}
              cx={stackCx}
              cy={slabBaseY - 2}
              rx={48}
              h={14}
              tone="soil"
            />
            <RobotEmblem cx={stackCx} cy={slabBaseY - 20} scale={0.78} />
            <HardShadowPill
              cx={stackCx}
              cy={slabBaseY + 2}
              text="Chờ gọi hàm"
              bg="#FBF7F0"
              color={ISO_INK}
              width={92}
            />
          </g>
        )}

        {/* Platform label */}
        <text
          x={stackCx}
          y={stackBaseCy + 56}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="700"
          className="font-mono"
        >
          {activeFrame ? `CALL STACK (${stack.length} tầng)` : 'CALL STACK'}
        </text>
        {hiddenCount > 0 && (
          <text
            x={stackCx}
            y={stackBaseCy + 71}
            textAnchor="middle"
            fill="var(--text-subtle)"
            fontSize="9.5"
            fontWeight="600"
            className="font-mono"
          >
            +{hiddenCount} khung phía dưới
          </text>
        )}
      </g>

      {/* Stacked 2.5D Call Stack Tower (up to last 4 frames, bottom-to-top) */}
      {stack.length > 0 && (
        <g data-testid="recursion-stack-tower">
          {visibleFrames.map((frame, idx) => {
            const isTop = idx === visibleFrames.length - 1;
            const slabY = slabBaseY - idx * slabStepY;
            const label = formatFrameLabel(frame.functionName, frame.args);
            const displayLabel = truncateText(label, 14);
            const nextFrame = !isTop ? visibleFrames[idx + 1] : null;
            const nextFrameLabel = nextFrame
              ? truncateText(formatFrameLabel(nextFrame.functionName, nextFrame.args), 10)
              : '';

            const slabTone = isTop ? (isReturning ? 'green' : 'blue') : 'soil';

            const frameTip: IsoTooltipInfo = {
              id: `fn-frame-${frame.functionName}-${frame.callLine}-${idx}`,
              title: `Khung gọi ${label}`,
              badge: isTop ? (isReturning ? 'return' : 'đang chạy') : 'đang chờ',
              badgeTone: isTop ? (isReturning ? 'emerald' : 'blue') : 'slate',
              valueText:
                Object.keys(frame.args).length > 0
                  ? Object.entries(frame.args)
                      .map(([k, v]) => `${k}=${formatPyValue(v)}`)
                      .join(', ')
                  : 'Không có tham số',
              detail: isTop
                ? `Khung trên cùng của Call Stack (gọi tại dòng ${frame.callLine}).`
                : `Đang tạm dừng ở dòng ${frame.callLine}, chờ ${nextFrameLabel} trả kết quả.`,
            };

            const pillW = Math.max(70, displayLabel.length * 6.8 + 18);

            return (
              <g
                key={`${frame.functionName}-${frame.callLine}-${idx}`}
                {...interactiveProps(frameTip)}
                style={{ cursor: 'pointer' }}
              >
                <IsoMotionSlab
                  x={stackCx}
                  y={slabY}
                  liftY={isTop ? -4 : 0}
                  spawnOffsetY={-44}
                  originY={28}
                  delay={idx * 0.07}
                  pulseKey={isTop ? `${step?.stepIndex ?? 0}-${isReturning}` : undefined}
                >
                  <RoundedIsoBlock
                    prefix={defsPrefix}
                    cx={0}
                    cy={-2}
                    rx={52}
                    h={16}
                    tone={slabTone}
                  />
                  {isTop && <RobotEmblem cx={-38} cy={-12} scale={0.62} />}
                  <HardShadowPill
                    cx={0}
                    cy={-3}
                    text={displayLabel}
                    bg={isTop ? (isReturning ? '#E6F7ED' : '#EAF4FE') : '#FBF7F0'}
                    color={isTop ? (isReturning ? '#047857' : '#1D4ED8') : ISO_INK}
                    width={pillW}
                  />
                </IsoMotionSlab>

                <IsoCallout
                  anchorX={stackCx + 52}
                  anchorY={slabY + (isTop ? -4 : 0)}
                  labelX={stackCx + 76}
                  labelY={slabY + (isTop ? -4 : 0)}
                  delay={0.16 + idx * 0.06}
                  text={
                    isTop
                      ? isReturning
                        ? 'trả về kết quả'
                        : 'đang chạy'
                      : `chờ ${nextFrameLabel}`
                  }
                  tone={isTop ? (isReturning ? 'emerald' : 'active') : 'muted'}
                  align="right"
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Animated Packet Travel: Input -> Stack on call, Stack -> Return on return */}
      {isCalling && (
        <IsoPacket
          fromX={inputCx + 36}
          fromY={padCy - 6}
          toX={stackCx - 42}
          toY={topSlabY}
          color="#2563EB"
          stepKey={stepPacketKey}
        />
      )}
      {isReturning && (
        <IsoPacket
          fromX={stackCx + 42}
          fromY={topSlabY}
          toX={returnCx - 36}
          toY={padCy - 10}
          color="#10B981"
          stepKey={stepPacketKey}
        />
      )}

      {/* Return Output Pad (Right) with Eco-Plant reward */}
      <g
        data-testid="lab-return-pad"
        data-active={String(isReturning)}
        {...interactiveProps(returnTip)}
        style={{ cursor: 'pointer' }}
      >
        <RoundedIsoBlock
          prefix={defsPrefix}
          cx={returnCx}
          cy={padCy - 2}
          rx={44}
          h={12}
          tone={isReturning ? 'green' : 'soil'}
          activeRing={isReturning}
          ringColor="#10B981"
        />
        <PlantGrowth cx={returnCx} cy={padCy - 6} stage={isReturning ? 3 : 0} scale={0.95} />
        <HardShadowPill
          cx={returnCx}
          cy={padCy + 42}
          text="Đầu ra (return)"
          bg={isReturning ? '#E6F7ED' : '#FBF7F0'}
          color={isReturning ? '#047857' : ISO_INK}
          width={106}
        />
      </g>
    </g>
  );
}
