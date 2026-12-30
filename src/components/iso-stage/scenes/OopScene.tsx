import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { isPyInstance, type PyInstance, type TraceStep } from '@/types/trace';
import {
  ShadedCube,
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

/**
 * 2.5D Blueprint & Object Factory scene for Chapter 9 (OOP class / self / inheritance).
 * Displays live PyInstance objects as 2.5D Robot platforms with class tags and attribute lists.
 */
export function renderOopScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
  const { all, changedSet } = mergeVariables(step);

  const instanceEntries: Array<{ name: string; value: PyInstance }> = [];
  const otherEntries: typeof all = [];

  for (const entry of all) {
    if (isPyInstance(entry.value)) {
      instanceEntries.push({ name: entry.name, value: entry.value });
    } else if (Array.isArray(entry.value) && entry.value.some((el) => isPyInstance(el))) {
      entry.value.forEach((el, idx) => {
        if (isPyInstance(el)) {
          instanceEntries.push({ name: `${entry.name}[${idx}]`, value: el });
        }
      });
    } else {
      otherEntries.push(entry);
    }
  }

  const visibleInstances = instanceEntries.slice(0, 3);
  const activeCall = step?.callStack[step.callStack.length - 1];

  if (visibleInstances.length === 0 && !activeCall && otherEntries.length === 0) {
    return null;
  }

  const spacing = visibleInstances.length === 3 ? 186 : 220;
  const startX = 320 - ((Math.max(visibleInstances.length, 1) - 1) * spacing) / 2;

  return (
    <g data-testid="scene-oop">
      {/* Blueprint header strip */}
      <rect
        x={195}
        y={52}
        width={250}
        height={24}
        rx={12}
        fill="var(--bg-elevated)"
        stroke="#8B5CF6"
        strokeWidth={1.4}
      />
      <text
        x={320}
        y={68}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        fontFamily="var(--font-mono)"
        fill="var(--text-ink)"
      >
        {activeCall
          ? `Đang chạy: ${truncateText(activeCall.functionName, 22)}()`
          : `Xưởng đối tượng • ${instanceEntries.length} thực thể`}
      </text>

      {visibleInstances.length === 0 ? (
        <g>
          <ShadedCube
            cx={320}
            cy={172}
            w={120}
            h={54}
            depth={18}
            fill="#8B5CF6"
            stroke="var(--bg-elevated)"
            strokeWidth={1.4}
          />
          <text
            x={320}
            y={224}
            textAnchor="middle"
            fontSize={11.5}
            fontWeight={600}
            fill="var(--text-muted)"
          >
            Bản thiết kế class đã sẵn sàng — hãy tạo đối tượng!
          </text>
        </g>
      ) : (
        visibleInstances.map(({ name, value }, idx) => {
          const cx = startX + idx * spacing;
          const cy = 158;
          const isChanged = changedSet.has(name) || changedSet.has('self');
          const fields = Object.entries(value.fields).slice(0, 3);
          const fieldsSummary = fields
            .map(([k, v]) => `${k}=${formatPyValue(v)}`)
            .join(', ');

          return (
            <g
              key={`${name}-${idx}`}
              data-testid={`oop-instance-${idx}`}
              {...helpers.interactiveProps({
                id: `oop-${name}-${idx}`,
                title: `${name} (${value.className})`,
                badge: `class ${value.className}`,
                badgeTone: 'violet',
                valueText: fieldsSummary || 'Chưa có thuộc tính',
                detail: `Đối tượng '${name}' được tạo từ bản thiết kế class ${value.className}.`,
              })}
            >
              {/* 2.5D Object Pedestal + Core */}
              <ShadedCube
                cx={cx}
                cy={cy + 18}
                w={110}
                h={46}
                depth={10}
                fill="var(--iso-floor-top)"
                stroke={isChanged ? '#8B5CF6' : 'var(--border-subtle)'}
                strokeWidth={isChanged ? 1.6 : 1}
                highlightTop={false}
              />
              <ShadedCube
                cx={cx}
                cy={cy - 10}
                w={64}
                h={28}
                depth={32}
                fill="#8B5CF6"
                stroke="var(--bg-elevated)"
                strokeWidth={1.3}
                glowFilter={isChanged ? `url(#${helpers.softGlowId})` : undefined}
              />

              {/* Class badge above */}
              <rect
                x={cx - 48}
                y={cy - 54}
                width={96}
                height={20}
                rx={10}
                fill="#8B5CF6"
              />
              <text
                x={cx}
                y={cy - 40}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={700}
                fontFamily="var(--font-mono)"
                fill="#ffffff"
              >
                {truncateText(value.className, 12)}
              </text>

              {/* Variable name & fields card below */}
              <rect
                x={cx - 72}
                y={cy + 34}
                width={144}
                height={26 + fields.length * 16}
                rx={10}
                fill="var(--bg-elevated)"
                stroke={isChanged ? '#8B5CF6' : 'var(--border-subtle)'}
                strokeWidth={isChanged ? 1.5 : 1}
              />
              <text
                x={cx}
                y={cy + 50}
                textAnchor="middle"
                fontSize={11}
                fontWeight={800}
                fontFamily="var(--font-mono)"
                fill="var(--text-ink)"
              >
                {truncateText(name, 14)}
              </text>
              {fields.map(([k, v], fIdx) => (
                <text
                  key={k}
                  x={cx}
                  y={cy + 67 + fIdx * 15}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {truncateText(`.${k} = ${formatPyValue(v)}`, 18)}
                </text>
              ))}
            </g>
          );
        })
      )}

      {/* Scalar variables at bottom */}
      {otherEntries.length > 0 && (
        <g>
          {otherEntries.slice(0, 3).map((entry, idx) => {
            const count = Math.min(otherEntries.length, 3);
            const sp = 176;
            const cx = 320 - ((count - 1) * sp) / 2 + idx * sp;
            return (
              <g key={entry.name}>
                <rect
                  x={cx - 78}
                  y={316}
                  width={156}
                  height={22}
                  rx={11}
                  fill="var(--bg-elevated)"
                  stroke="var(--border-subtle)"
                />
                <text
                  x={cx}
                  y={331}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-ink)"
                >
                  {truncateText(`${entry.name} = ${formatPyValue(entry.value)}`, 20)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}
