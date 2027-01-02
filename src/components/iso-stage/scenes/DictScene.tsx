import React from 'react';
import { formatPyValue } from '@/engine/python/builtins';
import {
  isPyDict,
  isPySet,
  isPyTuple,
  type PyDict,
  type PySet,
  type PyTuple,
  type PyValue,
  type TraceStep,
} from '@/types/trace';
import {
  HardShadowPill,
  ISO_INK,
  type IsoTone,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  getTypeStyle,
  mergeVariables,
  truncateText,
  type LabSceneHelpers,
} from './labShared';

function toneForValue(val: PyValue): IsoTone {
  if (typeof val === 'number') return 'blue';
  if (typeof val === 'string') return 'amber';
  if (typeof val === 'boolean') return 'green';
  if (val === null) return 'soil';
  return 'cyan';
}

/**
 * Eco-lab 2.5D Key-Value Locker scene for Chapter 7 (dict, tuple, set).
 */
export function renderDictScene(
  step: TraceStep | null,
  helpers: LabSceneHelpers
): React.ReactNode {
  const { defsPrefix, interactiveProps } = helpers;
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

  const activeDict =
    dictEntries.find((e) => changedSet.has(e.name)) ?? dictEntries[dictEntries.length - 1];
  const activeSet =
    setEntries.find((e) => changedSet.has(e.name)) ?? setEntries[setEntries.length - 1];
  const activeTuple =
    tupleEntries.find((e) => changedSet.has(e.name)) ?? tupleEntries[tupleEntries.length - 1];

  const hasStructured = Boolean(activeDict || activeSet || activeTuple);
  if (!hasStructured && otherEntries.length === 0) {
    return (
      <g data-testid="scene-dict">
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
          Chưa có từ điển, tuple hoặc set nào
        </text>
      </g>
    );
  }

  return (
    <g data-testid="scene-dict">
      {/* Primary Dict: Eco-Lab Key -> Value Lockers */}
      {activeDict && (() => {
        const isChanged = changedSet.has(activeDict.name);
        const visiblePairs = activeDict.value.entries.slice(0, 5);
        const count = Math.max(visiblePairs.length, 1);
        const spacing = count > 4 ? 108 : 122;
        const startX = 320 - ((count - 1) * spacing) / 2;
        const headerText = `${activeDict.name} (dict • ${activeDict.value.entries.length} khóa)`;

        return (
          <g key={activeDict.name}>
            <HardShadowPill
              cx={320}
              cy={40}
              text={headerText}
              bg="#EAF4FE"
              color="#1D4ED8"
              width={Math.max(190, headerText.length * 6.8 + 26)}
            />

            {visiblePairs.length === 0 ? (
              <g>
                <RoundedIsoBlock prefix={defsPrefix} cx={320} cy={146} rx={50} h={12} tone="soil" />
                <text
                  x={320}
                  y={192}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill="var(--text-muted)"
                >
                  {'Từ điển đang trống: {}'}
                </text>
              </g>
            ) : (
              visiblePairs.map(([key, val], idx) => {
                const cx = startX + idx * spacing;
                const cy = 128;
                const keyStr = formatPyValue(key);
                const valStr = formatPyValue(val);
                const valStyle = getTypeStyle(val);
                const valTone = toneForValue(val);
                return (
                  <g
                    key={`${activeDict.name}-${idx}`}
                    data-testid={`dict-entry-${idx}`}
                    {...interactiveProps({
                      id: `dict-${activeDict.name}-${idx}`,
                      title: `${activeDict.name}[${keyStr}]`,
                      badge: valStyle.typeName,
                      badgeTone: valStyle.badgeTone,
                      valueText: valStr,
                      detail: `Khóa ${keyStr} ánh xạ tới giá trị ${valStr} (${valStyle.labelVi}).`,
                    })}
                    style={{ cursor: 'pointer' }}
                  >
                    <RoundedIsoBlock
                      prefix={defsPrefix}
                      cx={cx}
                      cy={cy + 8}
                      rx={42}
                      h={10}
                      tone="soil"
                      activeRing={isChanged}
                      ringColor="#2563EB"
                    />
                    <RoundedIsoBlock
                      prefix={defsPrefix}
                      cx={cx}
                      cy={cy - 18}
                      rx={26}
                      h={20}
                      tone={valTone}
                    />
                    <HardShadowPill
                      cx={cx}
                      cy={cy - 22}
                      text={truncateText(valStr, 9)}
                      bg="#FBF7F0"
                      color={ISO_INK}
                      width={Math.max(46, truncateText(valStr, 9).length * 6.8 + 18)}
                    />
                    {/* Crisp ink key badge below */}
                    <g transform={`translate(${cx}, ${cy + 44})`}>
                      <rect x={-40} y={-10} width={80} height={20} rx={6} fill={ISO_INK} />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={800}
                        className="font-mono"
                        fill="#FFFFFF"
                      >
                        {truncateText(keyStr, 10)}
                      </text>
                    </g>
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
        const yBase = activeDict ? 256 : 162;
        const shelfTone: IsoTone = isTuple ? 'cyan' : 'green';
        const kindLabel = isTuple ? 'tuple • bất biến' : 'set • không trùng';
        const spacing = items.length > 4 ? 90 : 104;
        const startX = 320 - ((Math.max(items.length, 1) - 1) * spacing) / 2;
        const shelfHeader = `${target.name} (${kindLabel})`;

        return (
          <g data-testid={isTuple ? 'scene-tuple-shelf' : 'scene-set-shelf'}>
            <HardShadowPill
              cx={320}
              cy={yBase - 42}
              text={shelfHeader}
              bg={isTuple ? '#E6F6F9' : '#E6F7ED'}
              color={isTuple ? '#0E7490' : '#047857'}
              width={Math.max(185, shelfHeader.length * 6.5 + 24)}
            />

            {items.map((item, idx) => {
              const cx = startX + idx * spacing;
              const text = formatPyValue(item);
              const shortText = truncateText(text, 8);
              return (
                <g
                  key={`${target.name}-${idx}`}
                  {...interactiveProps({
                    id: `${target.name}-${idx}`,
                    title: isTuple ? `${target.name}[${idx}]` : `Phần tử trong ${target.name}`,
                    badge: isTuple ? 'tuple' : 'set',
                    badgeTone: isTuple ? 'blue' : 'emerald',
                    valueText: text,
                    detail: isTuple
                      ? `Vị trí ${idx} của tuple bất biến ${target.name}.`
                      : `Giá trị duy nhất trong tập hợp ${target.name}.`,
                  })}
                  style={{ cursor: 'pointer' }}
                >
                  <RoundedIsoBlock
                    prefix={defsPrefix}
                    cx={cx}
                    cy={yBase}
                    rx={26}
                    h={16}
                    tone={shelfTone}
                    activeRing={changedSet.has(target.name)}
                    ringColor={isTuple ? '#0E7490' : '#10B981'}
                  />
                  <HardShadowPill
                    cx={cx}
                    cy={yBase - 4}
                    text={shortText}
                    bg="#FBF7F0"
                    color={ISO_INK}
                    width={Math.max(46, shortText.length * 6.6 + 16)}
                  />
                  {isTuple && (
                    <g transform={`translate(${cx}, ${yBase + 34})`}>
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
          {otherEntries.slice(0, 4).map((entry, idx, visible) => {
            const spacing = 148;
            const cx = 320 - ((visible.length - 1) * spacing) / 2 + idx * spacing;
            const isChanged = changedSet.has(entry.name);
            const label = truncateText(`${entry.name} = ${formatPyValue(entry.value)}`, 18);
            return (
              <HardShadowPill
                key={entry.name}
                cx={cx}
                cy={332}
                text={label}
                bg={isChanged ? '#E6F7ED' : '#FBF7F0'}
                color={isChanged ? '#047857' : ISO_INK}
                width={Math.max(108, label.length * 6.2 + 20)}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}
