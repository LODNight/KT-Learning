'use client';

import React from 'react';
import { isoCubeFaces } from '../isoMath';
import {
  DEFAULT_LAB_VIEWBOX,
  ShadedCube,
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
 * Renders the 2.5D character tape for Chapter 6 (Strings & Slicing):
 * displays the most recently updated (or first) string variable as indexed
 * isometric character tiles [0, 1, 2, ...] plus secondary string/list chips.
 */
export function renderStringScene({
  vars,
  changedSet,
  helpers,
}: StringSceneParams): { content: React.ReactNode; viewBox: LabViewBox } {
  const stringVars = vars.filter(
    (v): v is { name: string; value: string; scope: 'global' | 'local' } =>
      typeof v.value === 'string'
  );

  if (stringVars.length === 0) {
    const cx = 320;
    const cy = 182;
    const slab = isoCubeFaces(cx, cy, 112, 56, 14);
    return {
      viewBox: DEFAULT_LAB_VIEWBOX,
      content: (
        <g>
          <ellipse cx={cx} cy={cy + 26} rx={72} ry={18} fill="rgba(15,23,42,0.08)" />
          <polygon points={slab.top} fill="var(--iso-top)" stroke="var(--border-subtle)" />
          <polygon points={slab.left} fill="var(--iso-left)" stroke="var(--border-subtle)" />
          <polygon points={slab.right} fill="var(--iso-right)" stroke="var(--border-subtle)" />
          <text
            x={cx}
            y={cy + 64}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="12"
            fontWeight="500"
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

  const stepX = 56;
  const totalWidth = Math.max(1, visibleChars.length) * stepX;
  const startX = -((visibleChars.length - 1) * stepX) / 2;
  const viewW = Math.max(540, totalWidth + 140);
  const viewH = Math.round(viewW * (360 / 640));
  const viewBox: LabViewBox = {
    minX: Math.round(-viewW / 2),
    minY: Math.round(-viewH / 2 - 12),
    width: Math.round(viewW),
    height: Math.round(viewH),
  };

  return {
    viewBox,
    content: (
      <g data-testid={`lab-string-${activeVar.name}`}>
        {/* Active string name + length banner */}
        <g transform="translate(0, -82)">
          <rect
            x={-118}
            y={-15}
            width={236}
            height={30}
            rx={12}
            fill="var(--bg-elevated)"
            stroke={isChanged ? '#06b6d4' : 'var(--border-subtle)'}
            strokeWidth={isChanged ? 1.5 : 1}
          />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fill="var(--text-ink)"
            fontSize="12"
            fontWeight="700"
            className="font-mono"
          >
            {truncateText(activeVar.name, 14)} ({chars.length} ký tự)
          </text>
        </g>

        {/* Connecting tape rail */}
        {visibleChars.length > 1 && (
          <line
            x1={startX}
            y1={4}
            x2={startX + (visibleChars.length - 1) * stepX}
            y2={4}
            stroke="#06b6d4"
            strokeWidth={2}
            strokeDasharray="5 5"
            opacity={0.55}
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
              {...helpers.interactiveProps(tip)}
              style={{
                cursor: 'pointer',
                transform: `translate(${cx}px, 0px)`,
                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <ellipse cx={0} cy={18} rx={22} ry={7} fill="rgba(15,23,42,0.09)" />
              <ShadedCube
                cx={0}
                cy={-16}
                w={42}
                h={21}
                depth={22}
                fill={isSpace ? 'var(--iso-wall-top)' : '#06b6d4'}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth={1}
                glowFilter={isChanged && idx === 0 ? `url(#${helpers.softGlowId})` : undefined}
              />
              {/* Character value pill */}
              <g transform="translate(0, -18)">
                <rect
                  x={-13}
                  y={-10}
                  width={26}
                  height={19}
                  rx={8}
                  fill="var(--bg-elevated)"
                  stroke={isChanged ? '#06b6d4' : 'var(--border-subtle)'}
                  strokeWidth={1.2}
                />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fill="var(--text-ink)"
                  fontSize="12"
                  fontWeight="700"
                  className="font-mono"
                >
                  {displayChar}
                </text>
              </g>
              {/* Index plaque */}
              <text
                x={0}
                y={34}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10.5"
                fontWeight="700"
                className="font-mono"
              >
                {idx}
              </text>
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
