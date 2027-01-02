import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { isPyInstance, type PyInstance, type TraceStep } from '@/types/trace';
import {
  HardShadowPill,
  ISO_INK,
  type IsoTone,
  PlantGrowth,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

function classToneAndVisual(className: string): {
  tone: IsoTone;
  kind: 'plant' | 'power' | 'robot';
  pillBg: string;
  pillColor: string;
} {
  const lower = className.toLowerCase();
  if (lower.includes('cay') || lower.includes('vuon') || lower.includes('plant')) {
    return { tone: 'green', kind: 'plant', pillBg: '#E6F7ED', pillColor: '#047857' };
  }
  if (lower.includes('pin') || lower.includes('tram') || lower.includes('bo')) {
    return { tone: 'amber', kind: 'power', pillBg: '#FEF4DB', pillColor: '#92400E' };
  }
  return { tone: 'blue', kind: 'robot', pillBg: '#EAF4FE', pillColor: '#1D4ED8' };
}

/**
 * Eco-lab 2.5D Robot & Plant Object Factory for Chapter 9 (OOP class / self / inheritance).
 */
export function renderOopScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
  const { defsPrefix, interactiveProps } = helpers;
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
    return (
      <g data-testid="scene-oop">
        <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={176} rx={58} h={14} tone="soil" />
        <RobotEmblem cx={320} cy={156} scale={0.92} />
        <text
          x={320}
          y={242}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="12"
          fontWeight="600"
        >
          Bản thiết kế class đã sẵn sàng — hãy tạo đối tượng!
        </text>
      </g>
    );
  }

  const spacing = visibleInstances.length === 3 ? 190 : 230;
  const startX = 320 - ((Math.max(visibleInstances.length, 1) - 1) * spacing) / 2;
  const headerText = activeCall
    ? `Đang chạy: ${truncateText(activeCall.functionName, 22)}()`
    : `Xưởng đối tượng • ${instanceEntries.length} thực thể`;

  return (
    <g data-testid="scene-oop">
      <HardShadowPill
        cx={320}
        cy={44}
        text={headerText}
        bg="#EAF4FE"
        color="#1D4ED8"
        width={Math.max(210, headerText.length * 6.8 + 26)}
      />

      {visibleInstances.length === 0 ? (
        <g>
          <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={172} rx={56} h={14} tone="soil" />
          <RobotEmblem cx={320} cy={152} scale={0.92} />
          <text
            x={320}
            y={236}
            textAnchor="middle"
            fontSize={12}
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
          const visual = classToneAndVisual(value.className);
          const cardH = 26 + fields.length * 16;

          return (
            <g
              key={`${name}-${idx}`}
              data-testid={`oop-instance-${idx}`}
              {...interactiveProps({
                id: `oop-${name}-${idx}`,
                title: `${name} (${value.className})`,
                badge: `class ${value.className}`,
                badgeTone: 'violet',
                valueText: fieldsSummary || 'Chưa có thuộc tính',
                detail: `Đối tượng '${name}' được tạo từ bản thiết kế class ${value.className}.`,
              })}
              style={{ cursor: 'pointer' }}
            >
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={cx}
                cy={cy + 8}
                rx={52}
                h={11}
                tone="soil"
                activeRing={isChanged}
                ringColor="#2563EB"
              />
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={cx}
                cy={cy - 16}
                rx={32}
                h={20}
                tone={visual.tone}
              />

              {visual.kind === 'plant' ? (
                <PlantGrowth
                  cx={cx}
                  cy={cy - 18}
                  stage={typeof value.fields.do_am === 'number' ? Math.min(3, Math.floor(value.fields.do_am / 20)) : 2}
                  scale={0.76}
                />
              ) : visual.kind === 'robot' ? (
                <RobotEmblem cx={cx} cy={cy - 22} scale={0.78} />
              ) : null}

              {/* Class pill above */}
              <HardShadowPill
                cx={cx}
                cy={cy - 68}
                text={truncateText(value.className, 12)}
                bg={visual.pillBg}
                color={visual.pillColor}
                width={Math.max(82, truncateText(value.className, 12).length * 6.8 + 22)}
              />

              {/* Instance name & fields card below */}
              <rect
                x={cx - 72}
                y={cy + 36}
                width={144}
                height={cardH}
                rx={10}
                fill={ISO_INK}
              />
              <rect
                x={cx - 72}
                y={cy + 34}
                width={144}
                height={cardH}
                rx={10}
                fill="#FBF7F0"
                stroke={ISO_INK}
                strokeWidth={1.5}
              />
              <text
                x={cx}
                y={cy + 50}
                textAnchor="middle"
                fontSize={11}
                fontWeight={800}
                className="font-mono"
                fill={ISO_INK}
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
                  fontWeight={700}
                  className="font-mono"
                  fill="#57534E"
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
          {otherEntries.slice(0, 3).map((entry, idx, visible) => {
            const sp = 176;
            const cx = 320 - ((visible.length - 1) * sp) / 2 + idx * sp;
            const label = truncateText(`${entry.name} = ${formatPyValue(entry.value)}`, 20);
            return (
              <HardShadowPill
                key={entry.name}
                cx={cx}
                cy={328}
                text={label}
                bg="#FBF7F0"
                color={ISO_INK}
                width={Math.max(120, label.length * 6.2 + 20)}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}
