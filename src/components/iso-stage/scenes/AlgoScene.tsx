import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import type { TraceStep } from '@/types/trace';
import {
  ShadedCube,
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

/**
 * 2.5D Safety Fuse & Algorithm Bar Stage for Chapter 10 (try/except, Binary Search, Bubble Sort).
 * - When a numeric list exists, renders proportional 2.5D energy columns with pointer tags (trai/phai/giua or i/j).
 * - Highlights safety-fuse events whenever `except` catches an error safely.
 */
export function renderAlgoScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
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
    return null;
  }

  const pointerLookup = new Map<string, number>();
  for (const entry of all) {
    if (typeof entry.value === 'number' && Number.isInteger(entry.value)) {
      if (['trai', 'phai', 'giua', 'left', 'right', 'mid', 'i', 'j'].includes(entry.name)) {
        pointerLookup.set(entry.name, entry.value);
      }
    }
  }

  const nums = numericListVar ? (numericListVar.value as number[]).slice(0, 8) : [];
  const maxVal = nums.length > 0 ? Math.max(...nums.map((n) => Math.abs(n)), 1) : 1;

  return (
    <g data-testid="scene-algo">
      {/* Safety Fuse status pill */}
      <rect
        x={180}
        y={50}
        width={280}
        height={24}
        rx={12}
        fill={isFuseTriggered ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)'}
        stroke={isFuseTriggered ? 'var(--accent-amber)' : '#10B981'}
        strokeWidth={1.5}
      />
      <text
        x={320}
        y={66}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        fontFamily="var(--font-mono)"
        fill="var(--text-ink)"
      >
        {isFuseTriggered
          ? '⚡ Cầu chì except: Đã bắt lỗi an toàn!'
          : numericListVar
            ? `Sàn thuật toán: ${numericListVar.name} (${nums.length} phần tử)`
            : '⚡ Cầu chì try/except: Trạng thái an toàn'}
      </text>

      {nums.length > 0 ? (
        <g data-testid="algo-bars">
          {nums.map((num, idx) => {
            const spacing = nums.length > 6 ? 68 : 82;
            const cx = 320 - ((nums.length - 1) * spacing) / 2 + idx * spacing;
            const barDepth = Math.max(16, Math.round((Math.abs(num) / maxVal) * 86));
            const baseY = 236;
            const topY = baseY - barDepth;

            const isMid = pointerLookup.get('giua') === idx || pointerLookup.get('mid') === idx;
            const isJ = pointerLookup.get('j') === idx;
            const leftBound = pointerLookup.get('trai') ?? pointerLookup.get('left');
            const rightBound = pointerLookup.get('phai') ?? pointerLookup.get('right');
            const inRange =
              leftBound !== undefined && rightBound !== undefined
                ? idx >= leftBound && idx <= rightBound
                : true;

            const fill = isMid
              ? '#F59E0B'
              : isJ
                ? '#3B82F6'
                : inRange
                  ? '#10B981'
                  : 'var(--iso-wall-top)';

            const tags: string[] = [];
            for (const [pName, pIdx] of pointerLookup.entries()) {
              if (pIdx === idx) tags.push(pName);
            }

            return (
              <g
                key={`${numericListVar?.name}-${idx}`}
                data-testid={`algo-bar-${idx}`}
                {...helpers.interactiveProps({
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
              >
                <ShadedCube
                  cx={cx}
                  cy={topY}
                  w={42}
                  h={20}
                  depth={barDepth}
                  fill={fill}
                  stroke="var(--bg-elevated)"
                  strokeWidth={1.2}
                  glowFilter={isMid || isJ ? `url(#${helpers.softGlowId})` : undefined}
                />
                {/* Value label */}
                <text
                  x={cx}
                  y={topY - 14}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={800}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-ink)"
                >
                  {num}
                </text>
                {/* Index label */}
                <text
                  x={cx}
                  y={baseY + 26}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  [{idx}]
                </text>
                {/* Pointer tags */}
                {tags.length > 0 && (
                  <g>
                    <rect
                      x={cx - 26}
                      y={baseY + 34}
                      width={52}
                      height={18}
                      rx={9}
                      fill={isMid ? '#F59E0B' : '#3B82F6'}
                    />
                    <text
                      x={cx}
                      y={baseY + 46}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                      fill="#ffffff"
                    >
                      {truncateText(tags.join('/'), 8)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      ) : (
        /* Safety Fuse 2.5D visual when running try/except without a numeric array */
        <g data-testid="algo-fuse">
          <ShadedCube
            cx={320}
            cy={186}
            w={150}
            h={64}
            depth={18}
            fill="var(--iso-floor-top)"
            stroke={isFuseTriggered ? 'var(--accent-amber)' : '#10B981'}
            strokeWidth={1.6}
            highlightTop={false}
          />
          <ShadedCube
            cx={320}
            cy={152}
            w={78}
            h={34}
            depth={34}
            fill={isFuseTriggered ? '#F59E0B' : '#10B981'}
            stroke="var(--bg-elevated)"
            strokeWidth={1.4}
            glowFilter={`url(#${helpers.softGlowId})`}
          />
          <text
            x={320}
            y={246}
            textAnchor="middle"
            fontSize={11.5}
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
              return (
                <g key={entry.name}>
                  <rect
                    x={cx - 66}
                    y={312}
                    width={132}
                    height={24}
                    rx={12}
                    fill="var(--bg-elevated)"
                    stroke={isChanged ? '#10B981' : 'var(--border-subtle)'}
                    strokeWidth={isChanged ? 1.5 : 1}
                  />
                  <text
                    x={cx}
                    y={328}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-ink)"
                  >
                    {truncateText(`${entry.name} = ${formatPyValue(entry.value)}`, 18)}
                  </text>
                </g>
              );
            })}
        </g>
      )}
    </g>
  );
}
