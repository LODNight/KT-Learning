import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import { isPyDict, isPySet, isPyTuple, type PyDict, type PySet, type PyTuple, type TraceStep } from '@/types/trace';
import {
  ShadedCube,
  getTypeStyle,
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

/**
 * 2.5D Key-Value Locker scene for Chapter 7 (dict, tuple, set).
 * Renders dict entries as glowing 2.5D key-value lockers, tuples as locked
 * coordinate capsules, and sets as unique crystal badges.
 */
export function renderDictScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
  const { all, changedSet } = mergeVariables(step);

  const dictEntries = all.filter((entry): entry is typeof entry & { value: PyDict } =>
    isPyDict(entry.value)
  );
  const tupleEntries = all.filter((entry): entry is typeof entry & { value: PyTuple } =>
    isPyTuple(entry.value)
  );
  const setEntries = all.filter((entry): entry is typeof entry & { value: PySet } =>
    isPySet(entry.value)
  );
  const otherEntries = all.filter(
    (entry) => !isPyDict(entry.value) && !isPyTuple(entry.value) && !isPySet(entry.value)
  );

  // Pick the primary structured variable to highlight (prefer changed dict/set/tuple)
  const activeDict =
    dictEntries.find((e) => changedSet.has(e.name)) ?? dictEntries[dictEntries.length - 1];
  const activeSet =
    setEntries.find((e) => changedSet.has(e.name)) ?? setEntries[setEntries.length - 1];
  const activeTuple =
    tupleEntries.find((e) => changedSet.has(e.name)) ?? tupleEntries[tupleEntries.length - 1];

  const hasStructured = Boolean(activeDict || activeSet || activeTuple);
  if (!hasStructured && otherEntries.length === 0) {
    return null;
  }

  return (
    <g data-testid="scene-dict">
      {/* Primary Dict: 2.5D Key -> Value Lockers */}
      {activeDict && (() => {
        const isChanged = changedSet.has(activeDict.name);
        const visiblePairs = activeDict.value.entries.slice(0, 5);
        const count = Math.max(visiblePairs.length, 1);
        const spacing = count > 4 ? 104 : 118;
        const startX = 320 - ((count - 1) * spacing) / 2;

        return (
          <g key={activeDict.name}>
            {/* Header badge */}
            <rect
              x={210}
              y={54}
              width={220}
              height={24}
              rx={12}
              fill="var(--bg-elevated)"
              stroke={isChanged ? '#6366F1' : 'var(--border-subtle)'}
              strokeWidth={isChanged ? 1.8 : 1}
            />
            <text
              x={320}
              y={70}
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fontFamily="var(--font-mono)"
              fill="var(--text-ink)"
            >
              {`${activeDict.name} (dict • ${activeDict.value.entries.length} khóa)`}
            </text>

            {visiblePairs.length === 0 ? (
              <text
                x={320}
                y={152}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="var(--text-muted)"
              >
                {'Từ điển đang trống: {}'}
              </text>
            ) : (
              visiblePairs.map(([key, val], idx) => {
                const cx = startX + idx * spacing;
                const cy = 152;
                const keyStr = formatPyValue(key);
                const valStr = formatPyValue(val);
                const valStyle = getTypeStyle(val);
                return (
                  <g
                    key={`${activeDict.name}-${idx}`}
                    data-testid={`dict-entry-${idx}`}
                    {...helpers.interactiveProps({
                      id: `dict-${activeDict.name}-${idx}`,
                      title: `${activeDict.name}[${keyStr}]`,
                      badge: valStyle.typeName,
                      badgeTone: valStyle.badgeTone,
                      valueText: valStr,
                      detail: `Khóa ${keyStr} ánh xạ tới giá trị ${valStr} (${valStyle.labelVi}).`,
                    })}
                  >
                    {/* 2.5D Pedestal + Locker Cube */}
                    <ShadedCube
                      cx={cx}
                      cy={cy + 22}
                      w={86}
                      h={38}
                      depth={10}
                      fill="var(--iso-floor-top)"
                      stroke={isChanged ? '#6366F1' : 'var(--border-subtle)'}
                      strokeWidth={isChanged ? 1.5 : 1}
                      highlightTop={false}
                    />
                    <ShadedCube
                      cx={cx}
                      cy={cy - 4}
                      w={56}
                      h={26}
                      depth={28}
                      fill={valStyle.fill}
                      stroke="#6366F1"
                      strokeWidth={isChanged ? 1.6 : 1}
                      glowFilter={isChanged ? `url(#${helpers.softGlowId})` : undefined}
                    />
                    {/* Value pill */}
                    <rect
                      x={cx - 34}
                      y={cy - 44}
                      width={68}
                      height={21}
                      rx={10.5}
                      fill="var(--bg-elevated)"
                      stroke={valStyle.fill}
                      strokeWidth={1.3}
                    />
                    <text
                      x={cx}
                      y={cy - 30}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-ink)"
                    >
                      {truncateText(valStr, 9)}
                    </text>
                    {/* Key tag below */}
                    <rect
                      x={cx - 40}
                      y={cy + 36}
                      width={80}
                      height={21}
                      rx={6}
                      fill="#6366F1"
                    />
                    <text
                      x={cx}
                      y={cy + 50}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                      fill="#ffffff"
                    >
                      {truncateText(keyStr, 10)}
                    </text>
                  </g>
                );
              })
            )}
          </g>
        );
      })()}

      {/* Tuple / Set Row (primary if no dict, or secondary shelf below dict) */}
      {(activeTuple || activeSet) && (() => {
        const target = activeDict ? (activeSet ?? activeTuple)! : (activeTuple ?? activeSet)!;
        const isTuple = isPyTuple(target.value);
        const items = target.value.items.slice(0, 6);
        const yBase = activeDict ? 256 : 158;
        const accent = isTuple ? '#06B6D4' : '#14B8A6';
        const kindLabel = isTuple ? 'tuple • bất biến' : 'set • không trùng';
        const spacing = items.length > 4 ? 86 : 100;
        const startX = 320 - ((Math.max(items.length, 1) - 1) * spacing) / 2;

        return (
          <g data-testid={isTuple ? 'scene-tuple-shelf' : 'scene-set-shelf'}>
            <rect
              x={215}
              y={yBase - 62}
              width={210}
              height={22}
              rx={11}
              fill="var(--bg-elevated)"
              stroke={accent}
              strokeWidth={1.3}
            />
            <text
              x={320}
              y={yBase - 47}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={700}
              fontFamily="var(--font-mono)"
              fill="var(--text-ink)"
            >
              {`${target.name} (${kindLabel})`}
            </text>

            {items.map((item, idx) => {
              const cx = startX + idx * spacing;
              const text = formatPyValue(item);
              const style = getTypeStyle(item);
              return (
                <g
                  key={`${target.name}-${idx}`}
                  {...helpers.interactiveProps({
                    id: `${target.name}-${idx}`,
                    title: isTuple ? `${target.name}[${idx}]` : `Phần tử trong ${target.name}`,
                    badge: isTuple ? 'tuple' : 'set',
                    badgeTone: isTuple ? 'blue' : 'emerald',
                    valueText: text,
                    detail: isTuple
                      ? `Vị trí ${idx} của tuple bất biến ${target.name}.`
                      : `Giá trị duy nhất trong tập hợp ${target.name}.`,
                  })}
                >
                  <ShadedCube
                    cx={cx}
                    cy={yBase}
                    w={54}
                    h={24}
                    depth={22}
                    fill={accent}
                    stroke="var(--bg-elevated)"
                    strokeWidth={1.2}
                    glowFilter={changedSet.has(target.name) ? `url(#${helpers.softGlowId})` : undefined}
                  />
                  <rect
                    x={cx - 32}
                    y={yBase - 34}
                    width={64}
                    height={20}
                    rx={10}
                    fill="var(--bg-elevated)"
                    stroke={style.fill}
                    strokeWidth={1.2}
                  />
                  <text
                    x={cx}
                    y={yBase - 20}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-ink)"
                  >
                    {truncateText(text, 8)}
                  </text>
                  {isTuple && (
                    <text
                      x={cx}
                      y={yBase + 34}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      fontFamily="var(--font-mono)"
                      fill="var(--text-muted)"
                    >
                      [{idx}]
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Scalar variables chip bar at bottom */}
      {otherEntries.length > 0 && (
        <g>
          {otherEntries.slice(0, 4).map((entry, idx) => {
            const count = Math.min(otherEntries.length, 4);
            const spacing = 148;
            const cx = 320 - ((count - 1) * spacing) / 2 + idx * spacing;
            const isChanged = changedSet.has(entry.name);
            const valText = formatPyValue(entry.value);
            return (
              <g key={entry.name}>
                <rect
                  x={cx - 66}
                  y={312}
                  width={132}
                  height={24}
                  rx={12}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? 'var(--accent-emerald)' : 'var(--border-subtle)'}
                  strokeWidth={isChanged ? 1.6 : 1}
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
                  {truncateText(`${entry.name} = ${valText}`, 18)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}
