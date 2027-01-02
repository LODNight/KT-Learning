import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import {
  HardShadowPill,
  ISO_INK,
  type IsoTone,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

const POINTER_NAMES = [
  'trai',
  'phai',
  'giua',
  'left',
  'right',
  'mid',
  'i',
  'j',
  'vi_tri_min',
];

/**
 * Eco-lab 2.5D Safety Fuse & Energy Column stage for Chapter 10
 * (try/except, min scan, Binary Search, Bubble Sort).
 */
export function renderAlgoScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
  const { defsPrefix, interactiveProps } = helpers;
  const { all, changedSet } = mergeVariables(step);

  const numericListVar = all.find(
    (entry) =>
      Array.isArray(entry.value) &&
      entry.value.length > 0 &&
      entry.value.every((v) => typeof v === 'number')
  );

  const isFuseTriggered = Boolean(
    step?.event === 'branch' && step.explanationVi.includes('Cầu chì except')
  );

  if (!numericListVar && all.length === 0 && !isFuseTriggered) {
    return (
      <g data-testid="scene-algo">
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
          Cầu chì try/except sẵn sàng bảo vệ chương trình
        </text>
      </g>
    );
  }

  const pointerLookup = new Map<string, number>();
  for (const entry of all) {
    if (
      typeof entry.value === 'number' &&
      Number.isInteger(entry.value) &&
      POINTER_NAMES.includes(entry.name)
    ) {
      pointerLookup.set(entry.name, entry.value);
    }
  }

  const nums = numericListVar ? (numericListVar.value as number[]).slice(0, 8) : [];
  const maxVal = nums.length > 0 ? Math.max(...nums.map((n) => Math.abs(n)), 1) : 1;
  const statusText = isFuseTriggered
    ? '⚡ Cầu chì except: Đã bắt lỗi an toàn!'
    : numericListVar
      ? `Sàn thuật toán: ${numericListVar.name} (${nums.length} phần tử)`
      : '⚡ Cầu chì try/except: Trạng thái an toàn';

  return (
    <g data-testid="scene-algo">
      <HardShadowPill
        cx={320}
        cy={46}
        text={statusText}
        bg={isFuseTriggered ? '#FEF4DB' : '#E6F7ED'}
        color={isFuseTriggered ? '#92400E' : '#047857'}
        width={Math.max(250, statusText.length * 6.4 + 26)}
      />

      {nums.length > 0 ? (
        <g data-testid="algo-bars">
          {nums.map((num, idx) => {
            const spacing = nums.length > 6 ? 70 : 86;
            const cx = 320 - ((nums.length - 1) * spacing) / 2 + idx * spacing;
            const barDepth = Math.max(18, Math.round((Math.abs(num) / maxVal) * 88));
            const baseY = 232;
            const topY = baseY - barDepth;

            const isMid = pointerLookup.get('giua') === idx || pointerLookup.get('mid') === idx;
            const isJ = pointerLookup.get('j') === idx;
            const isMinPtr = pointerLookup.get('vi_tri_min') === idx;
            const leftBound = pointerLookup.get('trai') ?? pointerLookup.get('left');
            const rightBound = pointerLookup.get('phai') ?? pointerLookup.get('right');
            const inRange =
              leftBound !== undefined && rightBound !== undefined
                ? idx >= leftBound && idx <= rightBound
                : true;

            const barTone: IsoTone = isMid
              ? 'amber'
              : isMinPtr
                ? 'rose'
                : isJ
                  ? 'blue'
                  : inRange
                    ? 'green'
                    : 'soil';

            const tags: string[] = [];
            for (const [pName, pIdx] of pointerLookup.entries()) {
              if (pIdx === idx) {
                tags.push(pName === 'vi_tri_min' ? 'min' : pName);
              }
            }

            return (
              <g
                key={`${numericListVar?.name}-${idx}`}
                data-testid={`algo-bar-${idx}`}
                {...interactiveProps({
                  id: `algo-bar-${idx}`,
                  title: `${numericListVar?.name}[${idx}] = ${num}`,
                  badge: `chỉ số ${idx}`,
                  badgeTone: isMid ? 'amber' : 'emerald',
                  valueText: String(num),
                  detail:
                    tags.length > 0
                      ? `Con trỏ đang đứng tại đây: ${tags.join(', ')}.`
                      : `Cột năng lượng tại vị trí ${idx} có giá trị ${num}.`,
                })}
                style={{ cursor: 'pointer' }}
              >
                <RoundedIsoBlock
                  prefix={defsPrefix}
                  cx={cx}
                  cy={topY}
                  rx={24}
                  h={barDepth}
                  tone={barTone}
                  opacity={inRange ? 1 : 0.45}
                  activeRing={isMid || isJ || isMinPtr}
                  ringColor={isMid ? '#D97706' : isMinPtr ? '#E11D48' : '#2563EB'}
                />
                {/* Crisp value label */}
                <HardShadowPill
                  cx={cx}
                  cy={topY - 22}
                  text={String(num)}
                  bg="#FBF7F0"
                  color={ISO_INK}
                  width={Math.max(34, String(num).length * 7 + 16)}
                />
                {/* Crisp ink index badge */}
                <g transform={`translate(${cx}, ${baseY + 26})`}>
                  <rect x={-13} y={-8} width={26} height={16} rx={5} fill={ISO_INK} />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={800}
                    className="font-mono"
                    fill="#FFFFFF"
                  >
                    [{idx}]
                  </text>
                </g>
                {/* Pointer tag pill */}
                {tags.length > 0 && (
                  <HardShadowPill
                    cx={cx}
                    cy={baseY + 52}
                    text={truncateText(tags.join('/'), 10)}
                    bg={isMid ? '#FEF4DB' : isMinPtr ? '#FDE9E6' : '#EAF4FE'}
                    color={isMid ? '#92400E' : isMinPtr ? '#BE123C' : '#1D4ED8'}
                    width={Math.max(46, truncateText(tags.join('/'), 10).length * 6.5 + 16)}
                  />
                )}
              </g>
            );
          })}
        </g>
      ) : (
        /* Eco-lab Safety Fuse 2.5D visual when running try/except without a numeric array */
        <g data-testid="algo-fuse">
          <RoundedIsoBlock
            prefix={defsPrefix}
            cx={320}
            cy={186}
            rx={68}
            h={14}
            tone="soil"
            activeRing={isFuseTriggered}
            ringColor={isFuseTriggered ? '#D97706' : '#10B981'}
          />
          <RoundedIsoBlock
            prefix={defsPrefix}
            cx={320}
            cy={152}
            rx={36}
            h={26}
            tone={isFuseTriggered ? 'amber' : 'green'}
          />
          <RobotEmblem cx={320} cy={140} scale={0.85} />
          <text
            x={320}
            y={254}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fill="var(--text-muted)"
          >
            {isFuseTriggered
              ? 'Nhánh except đã chặn lỗi — chương trình tiếp tục chạy!'
              : 'Khối try đang bảo vệ các câu lệnh bên trong'}
          </text>
        </g>
      )}

      {/* Scalar variable summary bar */}
      {all.filter((e) => e !== numericListVar).length > 0 && (
        <g>
          {all
            .filter((e) => e !== numericListVar)
            .slice(0, 4)
            .map((entry, idx, visible) => {
              const sp = 148;
              const cx = 320 - ((visible.length - 1) * sp) / 2 + idx * sp;
              const isChanged = changedSet.has(entry.name);
              const label = truncateText(`${entry.name} = ${formatPyValue(entry.value)}`, 18);
              return (
                <HardShadowPill
                  key={entry.name}
                  cx={cx}
                  cy={328}
                  text={label}
                  bg={isChanged ? '#E6F7ED' : '#FBF7F0'}
                  color={isChanged ? '#047857' : ISO_INK}
                  width={Math.max(106, label.length * 6.2 + 20)}
                />
              );
            })}
        </g>
      )}
    </g>
  );
}
