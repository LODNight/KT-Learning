'use client';

import React from 'react';
import {
  HardShadowPill,
  ISO_INK,
  RobotEmblem,
  RoundedIsoBlock,
} from './isoPrimitives';
import {
  DEFAULT_LAB_VIEWBOX,
  truncateText,
  type IsoTooltipInfo,
  type LabSceneHelpers,
  type LabVarEntry,
  type LabViewBox,
} from './labShared';

export interface StringSceneParams {
  vars: LabVarEntry[];
  changedSet: Set<string>;
  helpers: LabSceneHelpers;
}

/**
 * Eco-lab 2.5D character signal tape for Chapter 6 (Strings, Slicing & Sensor Parsing):
 * renders the active string variable as rounded isometric tiles with crisp index badges.
 */
export function renderStringScene({
  vars,
  changedSet,
  helpers,
}: StringSceneParams): { content: React.ReactNode; viewBox: LabViewBox } {
  const { defsPrefix, interactiveProps } = helpers;
  const stringVars = vars.filter(
    (v): v is { name: string; value: string; scope: 'global' | 'local' } =>
      typeof v.value === 'string'
  );

  if (stringVars.length === 0) {
    const cx = 320;
    const cy = 176;
    return {
      viewBox: DEFAULT_LAB_VIEWBOX,
      content: (
        <g>
          <RoundedIsoBlock prefix={defsPrefix} cx={cx} cy={cy} rx={58} h={14} tone="soil" />
          <RobotEmblem cx={cx} cy={cy - 18} scale={0.92} />
          <text
            x={cx}
            y={cy + 62}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="12"
            fontWeight="600"
          >
            Chưa có biến chuỗi (str) nào ở bước này
          </text>
        </g>
      ),
    };
  }

  const activeVar =
    stringVars.find((v) => changedSet.has(v.name)) ?? stringVars[stringVars.length - 1];
  const chars = Array.from(activeVar.value);
  const visibleChars = chars.slice(0, 12);
  const overflow = chars.length - visibleChars.length;
  const isChanged = changedSet.has(activeVar.name);

  const stepX = 58;
  const totalWidth = Math.max(1, visibleChars.length) * stepX;
  const startX = -((visibleChars.length - 1) * stepX) / 2;
  const viewW = Math.max(540, totalWidth + 148);
  const viewH = Math.round(viewW * (360 / 640));
  const viewBox: LabViewBox = {
    minX: Math.round(-viewW / 2),
    minY: Math.round(-viewH / 2 - 10),
    width: Math.round(viewW),
    height: Math.round(viewH),
  };

  const headerText = `${truncateText(activeVar.name, 14)} (${chars.length} ký tự)`;

  return {
    viewBox,
    content: (
      <g data-testid={`lab-string-${activeVar.name}`}>
        <HardShadowPill
          cx={0}
          cy={-84}
          text={headerText}
          bg={isChanged ? '#E6F6F9' : '#FBF7F0'}
          color={isChanged ? '#0E7490' : ISO_INK}
          width={Math.max(180, headerText.length * 6.8 + 26)}
        />

        {/* Connecting eco-tape rail */}
        {visibleChars.length > 1 && (
          <line
            x1={startX}
            y1={4}
            x2={startX + (visibleChars.length - 1) * stepX}
            y2={4}
            stroke="#0E7490"
            strokeOpacity={0.45}
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        )}

        {/* Indexed 2.5D character tiles */}
        {visibleChars.map((ch, idx) => {
          const cx = startX + idx * stepX;
          const isSpace = ch === ' ';
          const displayChar = isSpace ? '␣' : ch;
          const tip: IsoTooltipInfo = {
            id: `str-char-${activeVar.name}-${idx}`,
            title: `${activeVar.name}[${idx}]`,
            badge: `index ${idx}`,
            badgeTone: 'blue',
            valueText: isSpace ? '" " (khoảng trắng)' : `"${ch}"`,
            detail: `Ký tự thứ ${idx + 1} (chỉ số dương ${idx}, chỉ số âm ${idx - chars.length}).`,
          };

          return (
            <g
              key={`${activeVar.name}-${idx}`}
              data-testid={`lab-str-char-${idx}`}
              {...interactiveProps(tip)}
              style={{
                cursor: 'pointer',
                transform: `translate(${cx}px, 0px)`,
                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <RoundedIsoBlock
                prefix={defsPrefix}
                cx={0}
                cy={-16}
                rx={24}
                h={18}
                tone={isSpace ? 'soil' : 'cyan'}
                activeRing={isChanged && idx === 0}
                ringColor="#0E7490"
              />
              <HardShadowPill
                cx={0}
                cy={-19}
                text={displayChar}
                bg="#FBF7F0"
                color={isSpace ? '#78716C' : ISO_INK}
                width={28}
              />
              {/* Crisp ink index badge */}
              <g transform="translate(0, 34)">
                <rect x={-13} y={-9} width={26} height={17} rx={5} fill={ISO_INK} />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9.5"
                  fontWeight="800"
                  className="font-mono"
                >
                  [{idx}]
                </text>
              </g>
            </g>
          );
        })}

        {overflow > 0 && (
          <text
            x={viewBox.minX + viewBox.width - 16}
            y={viewBox.minY + viewBox.height - 14}
            textAnchor="end"
            fill="var(--text-muted)"
            fontSize="11"
            fontWeight="600"
          >
            +{overflow} ký tự khác
          </text>
        )}
      </g>
    ),
  };
}
