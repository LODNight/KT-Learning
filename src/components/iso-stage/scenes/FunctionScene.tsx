import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import {
  type IsoTooltipInfo,
  type LabSceneHelpers,
  ShadedCube,
  truncateText,
} from './labShared';

export interface FunctionSceneArgs {
  step: TraceStep | null;
  helpers: LabSceneHelpers;
}

export function renderFunctionScene({
  step,
  helpers,
}: FunctionSceneArgs): React.ReactNode {
  const { glowId, softGlowId, interactiveProps } = helpers;
  const stack = step?.callStack ?? [];
  const activeFrame = stack.length > 0 ? stack[stack.length - 1] : null;
  const isReturning = step?.event === 'return';
  const fnLabel = activeFrame ? `${activeFrame.functionName}()` : 'Chờ gọi hàm';
  const argsEntries = activeFrame ? Object.entries(activeFrame.args).slice(0, 4) : [];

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
    title: 'Trạm xử lý hàm',
    badge: activeFrame ? `Độ sâu ${stack.length}` : 'Nghỉ',
    badgeTone: 'violet',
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
      : 'Bệ return sẽ sáng màu ngọc lục bảo khi hàm trả kết quả.',
  };

  return (
    <g>
      {/* Conduit beams connecting pads */}
      <line
        x1={164}
        y1={192}
        x2={278}
        y2={192}
        stroke="var(--accent-blue)"
        strokeWidth={4}
        strokeDasharray="6 4"
        opacity={activeFrame ? 0.9 : 0.3}
      />
      <line
        x1={362}
        y1={192}
        x2={474}
        y2={192}
        stroke="var(--accent-emerald)"
        strokeWidth={4}
        strokeDasharray="6 4"
        opacity={isReturning ? 1 : 0.3}
      />

      {/* Input Pad */}
      <g {...interactiveProps(inputTip)}>
        <ellipse cx={128} cy={216} rx={58} ry={16} fill="rgba(15,23,42,0.08)" />
        <ShadedCube
          cx={128}
          cy={192}
          w={92}
          h={46}
          depth={14}
          fill="var(--iso-top)"
          stroke={argsEntries.length > 0 ? 'var(--accent-blue)' : 'var(--border-subtle)'}
        />
        <text
          x={128}
          y={242}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="700"
        >
          Đầu vào (args)
        </text>
        {argsEntries.length === 0 ? (
          <text
            x={128}
            y={196}
            textAnchor="middle"
            fill="var(--text-subtle)"
            fontSize="10.5"
            className="font-mono"
          >
            ( )
          </text>
        ) : (
          argsEntries.slice(0, 3).map(([k, v], i) => {
            const offset = (i - (Math.min(argsEntries.length, 3) - 1) / 2) * 32;
            const val = truncateText(`${k}=${formatPyValue(v)}`, 8);
            return (
              <g key={k} transform={`translate(${128 + offset}, ${170 - i * 12})`}>
                <ShadedCube
                  cx={0}
                  cy={0}
                  w={28}
                  h={14}
                  depth={14}
                  fill="var(--accent-blue)"
                />
                <rect
                  x={-26}
                  y={-22}
                  width={52}
                  height={16}
                  rx={6}
                  fill="var(--bg-elevated)"
                  stroke="var(--accent-blue)"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={-11}
                  textAnchor="middle"
                  fill="var(--text-ink)"
                  fontSize="9.5"
                  fontWeight="700"
                  className="font-mono"
                >
                  {val}
                </text>
              </g>
            );
          })
        )}
      </g>

      {/* Central Function Station Core */}
      <g {...interactiveProps(coreTip)}>
        <ellipse cx={320} cy={228} rx={72} ry={20} fill="rgba(15,23,42,0.1)" />
        {/* Call stack shadow plates beneath station */}
        {Array.from({ length: Math.min(stack.length, 4) }).map((_, i) => (
          <ShadedCube
            key={`stack-${i}`}
            cx={320}
            cy={208 - i * 9}
            w={116 - i * 6}
            h={58 - i * 3}
            depth={7}
            fill={i === Math.min(stack.length, 4) - 1 ? '#8B5CF6' : 'var(--iso-wall-top)'}
            stroke="rgba(255,255,255,0.35)"
          />
        ))}
        <ShadedCube
          cx={320}
          cy={168}
          w={92}
          h={46}
          depth={40}
          fill={activeFrame ? '#8B5CF6' : 'var(--iso-wall-top)'}
          stroke="rgba(255,255,255,0.48)"
          glowFilter={activeFrame ? `url(#${softGlowId})` : undefined}
        />
        {/* Floating crown crystal */}
        <polygon
          points="320,104 334,122 320,136 306,122"
          fill={isReturning ? 'var(--accent-emerald)' : '#A78BFA'}
          stroke="var(--bg-elevated)"
          strokeWidth={1.5}
          filter={`url(#${glowId})`}
        />
        {/* Function name badge */}
        <g transform="translate(320, 82)">
          <rect
            x={-Math.max(58, fnLabel.length * 4.5 + 16)}
            y={-13}
            width={Math.max(116, fnLabel.length * 9 + 32)}
            height={26}
            rx={13}
            fill="var(--bg-elevated)"
            stroke={activeFrame ? '#8B5CF6' : 'var(--border-subtle)'}
            strokeWidth={1.6}
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fill="var(--text-ink)"
            fontSize="12"
            fontWeight="800"
            className="font-mono"
          >
            {truncateText(fnLabel, 20)}
          </text>
        </g>
        <text
          x={320}
          y={246}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="700"
        >
          {activeFrame ? `Call Stack: ${stack.length} tầng` : 'Trạm Hàm'}
        </text>
      </g>

      {/* Recursion Call Stack Breadcrumb Bar (visible when depth > 1) */}
      {stack.length > 1 && (
        <g data-testid="recursion-stack-tower">
          {stack.slice(-5).map((frame, idx, visible) => {
            const count = visible.length;
            const spacing = count > 4 ? 116 : 128;
            const cx = 320 - ((count - 1) * spacing) / 2 + idx * spacing;
            const isTop = idx === count - 1;
            const firstArg = Object.values(frame.args)[0];
            const label =
              firstArg !== undefined
                ? `${frame.functionName}(${formatPyValue(firstArg)})`
                : `${frame.functionName}()`;
            return (
              <g key={`${frame.functionName}-${frame.callLine}-${idx}`}>
                {idx > 0 && (
                  <line
                    x1={cx - spacing + 52}
                    y1={300}
                    x2={cx - 52}
                    y2={300}
                    stroke="#F43F5E"
                    strokeWidth={1.6}
                    strokeDasharray="3 2"
                  />
                )}
                <rect
                  x={cx - 52}
                  y={288}
                  width={104}
                  height={24}
                  rx={12}
                  fill={isTop ? '#F43F5E' : 'var(--bg-elevated)'}
                  stroke="#F43F5E"
                  strokeWidth={isTop ? 0 : 1.3}
                />
                <text
                  x={cx}
                  y={304}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  className="font-mono"
                  fill={isTop ? '#ffffff' : 'var(--text-ink)'}
                >
                  {truncateText(label, 14)}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* Return Output Pad */}
      <g
        data-testid="lab-return-pad"
        data-active={String(isReturning)}
        {...interactiveProps(returnTip)}
      >
        <ellipse cx={512} cy={216} rx={58} ry={16} fill="rgba(15,23,42,0.08)" />
        <ShadedCube
          cx={512}
          cy={192}
          w={92}
          h={46}
          depth={14}
          fill={isReturning ? 'var(--accent-emerald)' : 'var(--iso-top)'}
          stroke={isReturning ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
          glowFilter={isReturning ? `url(#${glowId})` : undefined}
        />
        {isReturning && (
          <g filter={`url(#${glowId})`}>
            <polygon
              points="512,134 528,154 512,172 496,154"
              fill="var(--accent-emerald)"
              stroke="var(--bg-elevated)"
              strokeWidth={1.5}
            />
          </g>
        )}
        <text
          x={512}
          y={242}
          textAnchor="middle"
          fill={isReturning ? 'var(--accent-emerald)' : 'var(--text-muted)'}
          fontSize="11"
          fontWeight="700"
        >
          Đầu ra (return)
        </text>
      </g>
    </g>
  );
}
