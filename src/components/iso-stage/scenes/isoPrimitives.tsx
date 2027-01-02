'use client';

import React, { useEffect, useRef } from 'react';

export type IsoTone = 'blue' | 'green' | 'soil' | 'amber' | 'rose' | 'cyan';

export const ISO_INK = '#23221F';
export const ISO_MUTED = '#9E9689';

/**
 * Scoped SVG <defs> for the 9-layer KT-Learning "Robot & Cây xanh" 2.5D standard.
 * Includes paired top/side linearGradients, blur filters, cylinder sheen,
 * crisp arrowheads, and a feathered 28x14 isometric diamond grid.
 */
export function IsoStageDefs({
  prefix,
  viewBox = { minX: 0, minY: 0, width: 640, height: 360 },
}: {
  prefix: string;
  viewBox?: { minX: number; minY: number; width: number; height: number };
}) {
  return (
    <>
      <pattern
        id={`${prefix}-iso-grid`}
        width="28"
        height="14"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M 0 7 L 14 0 L 28 7 L 14 14 Z"
          fill="none"
          stroke="var(--border-strong)"
          strokeOpacity="0.34"
          strokeWidth="0.9"
        />
      </pattern>
      <radialGradient
        id={`${prefix}-grid-fade`}
        cx="50%"
        cy="50%"
        r="50%"
        gradientTransform="translate(0.5 0.5) scale(1 0.68) translate(-0.5 -0.5)"
      >
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
        <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.72" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </radialGradient>
      <mask id={`${prefix}-grid-mask`}>
        <rect
          x={viewBox.minX - 40}
          y={viewBox.minY - 40}
          width={viewBox.width + 80}
          height={viewBox.height + 80}
          fill={`url(#${prefix}-grid-fade)`}
        />
      </mask>

      <filter id={`${prefix}-blur-sm`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.1" />
      </filter>
      <filter id={`${prefix}-blur-md`} x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <filter id={`${prefix}-blur-lg`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="6" />
      </filter>

      {/* Paired Top / Side Gradients */}
      <linearGradient id={`${prefix}-g-blue-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#BFDDFB" />
        <stop offset="100%" stopColor="#8BC0F7" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-blue-side`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#76B2F2" />
        <stop offset="100%" stopColor="#4F93DF" />
      </linearGradient>

      <linearGradient id={`${prefix}-g-green-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#CCEED9" />
        <stop offset="100%" stopColor="#9BDAB4" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-green-side`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#86CC9F" />
        <stop offset="100%" stopColor="#5EB37E" />
      </linearGradient>

      <linearGradient id={`${prefix}-g-soil-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#EFE7D8" />
        <stop offset="100%" stopColor="#DFD2BC" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-soil-side`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D4C3A8" />
        <stop offset="100%" stopColor="#BDA889" />
      </linearGradient>

      <linearGradient id={`${prefix}-g-amber-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FBE5B0" />
        <stop offset="100%" stopColor="#F4CA74" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-amber-side`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E7B858" />
        <stop offset="100%" stopColor="#D49E3B" />
      </linearGradient>

      <linearGradient id={`${prefix}-g-rose-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FCD5D0" />
        <stop offset="100%" stopColor="#F5ACA3" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-rose-side`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#EB9489" />
        <stop offset="100%" stopColor="#D87367" />
      </linearGradient>

      <linearGradient id={`${prefix}-g-cyan-top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#CCF0F4" />
        <stop offset="100%" stopColor="#8FD9E3" />
      </linearGradient>
      <linearGradient id={`${prefix}-g-cyan-side`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#5DB9C7" />
        <stop offset="45%" stopColor="#8DD6E1" />
        <stop offset="100%" stopColor="#4A9FAD" />
      </linearGradient>

      <linearGradient id={`${prefix}-cyl-sheen`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.38" />
        <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#1E2420" stopOpacity="0.14" />
      </linearGradient>

      <marker
        id={`${prefix}-arrow-ink`}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5.5"
        markerHeight="5.5"
        orient="auto-start-reverse"
      >
        <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={ISO_INK} />
      </marker>
      <marker
        id={`${prefix}-arrow-muted`}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5.5"
        markerHeight="5.5"
        orient="auto-start-reverse"
      >
        <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={ISO_MUTED} />
      </marker>
    </>
  );
}

export function roundedIsoDiamondPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  r = 9
): string {
  const dx = r * 0.894;
  const dy = r * 0.447;
  return [
    `M ${cx - dx} ${cy - ry + dy}`,
    `Q ${cx} ${cy - ry} ${cx + dx} ${cy - ry + dy}`,
    `L ${cx + rx - dx} ${cy - dy}`,
    `Q ${cx + rx} ${cy} ${cx + rx - dx} ${cy + dy}`,
    `L ${cx + dx} ${cy + ry - dy}`,
    `Q ${cx} ${cy + ry} ${cx - dx} ${cy + ry - dy}`,
    `L ${cx - rx + dx} ${cy + dy}`,
    `Q ${cx - rx} ${cy} ${cx - rx + dx} ${cy - dy}`,
    'Z',
  ].join(' ');
}

export function roundedIsoBodyPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  h: number,
  r = 9
): string {
  const dx = r * 0.894;
  const dy = r * 0.447;
  // Exact quadratic Bezier tangent extrema at West/East corners of roundedIsoDiamondPath
  const edgeX = rx - 0.5 * dx;
  return [
    `M ${cx - edgeX} ${cy}`,
    `L ${cx - edgeX} ${cy + h}`,
    `Q ${cx - edgeX} ${cy + h + dy * 0.6} ${cx - rx + dx} ${cy + h + dy}`,
    `L ${cx - dx} ${cy + ry + h - dy}`,
    `Q ${cx} ${cy + ry + h} ${cx + dx} ${cy + ry + h - dy}`,
    `L ${cx + rx - dx} ${cy + h + dy}`,
    `Q ${cx + edgeX} ${cy + h + dy * 0.6} ${cx + edgeX} ${cy + h}`,
    `L ${cx + edgeX} ${cy}`,
    `Q ${cx + edgeX} ${cy + dy * 0.6} ${cx + rx - dx} ${cy + dy}`,
    `L ${cx + dx} ${cy + ry - dy}`,
    `Q ${cx} ${cy + ry} ${cx - dx} ${cy + ry - dy}`,
    `L ${cx - rx + dx} ${cy + dy}`,
    `Q ${cx - edgeX} ${cy + dy * 0.6} ${cx - edgeX} ${cy}`,
    'Z',
  ].join(' ');
}

export interface RoundedIsoBlockProps {
  prefix: string;
  cx: number;
  cy: number;
  rx: number;
  h: number;
  tone: IsoTone;
  opacity?: number;
  activeRing?: boolean;
  ringColor?: string;
  children?: React.ReactNode;
}

/**
 * 8-pass rounded 2:1 isometric prism with blurred ground shadow, paired top/side
 * gradients, right-plane shade separation, top specular wash, white rim highlight,
 * and crisp dark ink contour.
 */
export function RoundedIsoBlock({
  prefix,
  cx,
  cy,
  rx,
  h,
  tone,
  opacity = 1,
  activeRing = false,
  ringColor = '#2563EB',
  children,
}: RoundedIsoBlockProps) {
  const ry = rx / 2;
  const r = Math.min(10, rx * 0.2);
  const edgeX = rx - 0.5 * r * 0.894;
  const topD = roundedIsoDiamondPath(cx, cy, rx, ry, r);
  const bodyD = roundedIsoBodyPath(cx, cy, rx, ry, h, r);
  const rightOverlay = `M ${cx} ${cy + ry} L ${cx + rx - r * 0.894} ${cy + r * 0.447} Q ${cx + edgeX} ${cy + r * 0.25} ${cx + edgeX} ${cy + 2} L ${cx + edgeX} ${cy + h} L ${cx} ${cy + ry + h} Z`;

  return (
    <g opacity={opacity} style={{ transition: 'opacity 280ms ease' }}>
      {activeRing && (
        <path
          d={roundedIsoDiamondPath(cx, cy + h + 3, rx + 7, ry + 3.5, r + 2)}
          fill="none"
          stroke={ringColor}
          strokeWidth={1.8}
          strokeDasharray="5 4"
          opacity={0.85}
        />
      )}
      <path
        d={roundedIsoDiamondPath(cx, cy + h + 7, rx * 0.96, ry * 0.96, r)}
        fill="#6B5A42"
        opacity={0.22}
        filter={`url(#${prefix}-blur-lg)`}
      />
      <path
        d={bodyD}
        fill={`url(#${prefix}-g-${tone}-side)`}
        stroke={ISO_INK}
        strokeWidth={1.55}
        strokeLinejoin="round"
      />
      <path d={rightOverlay} fill="#1E2420" opacity={0.07} />
      <path
        d={topD}
        fill={`url(#${prefix}-g-${tone}-top)`}
        stroke={ISO_INK}
        strokeWidth={1.55}
        strokeLinejoin="round"
      />
      <path
        d={roundedIsoDiamondPath(cx, cy - 1, rx * 0.72, ry * 0.72, r * 0.7)}
        fill="#FFFFFF"
        opacity={0.22}
        filter={`url(#${prefix}-blur-sm)`}
      />
      <path
        d={`M ${cx - rx + 9} ${cy + 3.5} L ${cx - 5} ${cy + ry - 2} Q ${cx} ${cy + ry + 1} ${cx + 5} ${cy + ry - 2} L ${cx + rx - 9} ${cy + 3.5}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={1.5}
        strokeLinecap="round"
        opacity={0.72}
      />
      {children}
    </g>
  );
}

/** 2.5D Water Tank Cylinder with dynamic fill level and horizontal specular sheen. */
export function IsoCylinder({
  prefix,
  cx,
  cy,
  rx,
  h,
  waterRatio = 0.8,
  showDropEmblem = true,
}: {
  prefix: string;
  cx: number;
  cy: number;
  rx: number;
  h: number;
  waterRatio?: number;
  showDropEmblem?: boolean;
}) {
  const ry = rx / 2;
  const clamped = Math.min(1, Math.max(0.06, waterRatio));
  const fillH = Math.max(6, Math.round(h * clamped));
  const waterTopY = cy + h - fillH;

  return (
    <g>
      <ellipse
        cx={cx}
        cy={cy + h + 7}
        rx={rx + 2}
        ry={ry + 2}
        fill="#6B5A42"
        opacity={0.22}
        filter={`url(#${prefix}-blur-md)`}
      />
      <path
        d={`M ${cx - rx} ${cy} L ${cx - rx} ${cy + h} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h} L ${cx + rx} ${cy} Z`}
        fill="#F2F7F8"
        stroke={ISO_INK}
        strokeWidth={1.55}
      />
      <path
        d={`M ${cx - rx + 2} ${waterTopY} L ${cx - rx + 2} ${cy + h - 1} A ${rx - 2} ${ry - 1} 0 0 0 ${cx + rx - 2} ${cy + h - 1} L ${cx + rx - 2} ${waterTopY} Z`}
        fill={`url(#${prefix}-g-cyan-side)`}
        opacity={0.92}
      />
      <ellipse
        cx={cx}
        cy={waterTopY}
        rx={rx - 2}
        ry={ry - 1}
        fill={`url(#${prefix}-g-cyan-top)`}
        stroke="#4A9FAD"
        strokeWidth={1}
      />
      <path
        d={`M ${cx - rx + 1} ${cy} L ${cx - rx + 1} ${cy + h} A ${rx - 1} ${ry - 1} 0 0 0 ${cx + rx - 1} ${cy + h} L ${cx + rx - 1} ${cy} Z`}
        fill={`url(#${prefix}-cyl-sheen)`}
        pointerEvents="none"
      />
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="#FFFFFF"
        fillOpacity={0.72}
        stroke={ISO_INK}
        strokeWidth={1.55}
      />
      <path
        d={`M ${cx - rx + 5} ${cy + 2} A ${rx - 5} ${ry - 2} 0 0 0 ${cx + rx - 5} ${cy + 2}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={1.4}
        opacity={0.85}
      />
      {showDropEmblem && (
        <path
          d={`M ${cx} ${cy + h * 0.42} C ${cx + 6.5} ${cy + h * 0.56} ${cx + 6.5} ${cy + h * 0.67} ${cx} ${cy + h * 0.67} C ${cx - 6.5} ${cy + h * 0.67} ${cx - 6.5} ${cy + h * 0.56} ${cx} ${cy + h * 0.42} Z`}
          fill="#FFFFFF"
          fillOpacity={0.86}
          stroke={ISO_INK}
          strokeWidth={1.15}
        />
      )}
    </g>
  );
}

/** 4-stage growing eco-plant: 0=seeds, 1=sprout, 2=sapling, 3=blooming tree. */
export function PlantGrowth({
  cx,
  cy,
  stage,
  scale = 1,
}: {
  cx: number;
  cy: number;
  stage: number;
  scale?: number;
}) {
  const clamped = Math.max(0, Math.min(3, Math.round(stage)));
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {clamped === 0 && (
        <g>
          <ellipse cx={0} cy={0} rx={11} ry={5} fill="#8C6D4F" opacity={0.45} />
          <circle cx={-3} cy={-1} r={2.8} fill="#7A5A3A" stroke={ISO_INK} strokeWidth={1} />
          <circle cx={3.5} cy={0.5} r={2.5} fill="#7A5A3A" stroke={ISO_INK} strokeWidth={1} />
        </g>
      )}
      {clamped === 1 && (
        <g>
          <ellipse cx={0} cy={1} rx={10} ry={4.5} fill="#5D4732" opacity={0.35} />
          <path d="M 0 0 Q 0 -10 0 -18" fill="none" stroke="#2D7A4D" strokeWidth={2.5} strokeLinecap="round" />
          <path d="M 0 -12 Q -12 -19 -10 -8 Q -4 -7 0 -12 Z" fill="#52C47E" stroke={ISO_INK} strokeWidth={1.2} />
          <path d="M 0 -15 Q 12 -22 10 -11 Q 4 -9 0 -15 Z" fill="#7AE0A0" stroke={ISO_INK} strokeWidth={1.2} />
        </g>
      )}
      {clamped === 2 && (
        <g>
          <ellipse cx={0} cy={1} rx={12} ry={5.5} fill="#5D4732" opacity={0.35} />
          <path d="M 0 0 L 0 -26" fill="none" stroke="#6E4E32" strokeWidth={3.6} strokeLinecap="round" />
          <circle cx={-9} cy={-22} r={9.5} fill="#46B872" stroke={ISO_INK} strokeWidth={1.3} />
          <circle cx={9} cy={-22} r={9} fill="#5ED189" stroke={ISO_INK} strokeWidth={1.3} />
          <circle cx={0} cy={-30} r={10} fill="#7EE3A4" stroke={ISO_INK} strokeWidth={1.3} />
        </g>
      )}
      {clamped >= 3 && (
        <g>
          <ellipse cx={0} cy={1} rx={14} ry={6} fill="#4A3A28" opacity={0.35} />
          <path d="M 0 0 L 0 -33" fill="none" stroke="#6E4E32" strokeWidth={4.4} strokeLinecap="round" />
          <circle cx={-12} cy={-28} r={11.5} fill="#2FA360" stroke={ISO_INK} strokeWidth={1.35} />
          <circle cx={12} cy={-27} r={11} fill="#43BC75" stroke={ISO_INK} strokeWidth={1.35} />
          <circle cx={0} cy={-39} r={13} fill="#6BE098" stroke={ISO_INK} strokeWidth={1.35} />
          <circle cx={-4} cy={-42} r={3.8} fill="#FFFFFF" opacity={0.35} />
          <circle cx={9.5} cy={-37} r={3.5} fill="#FDE047" stroke={ISO_INK} strokeWidth={1} />
          <circle cx={-8.5} cy={-31} r={3} fill="#FCA5A5" stroke={ISO_INK} strokeWidth={1} />
        </g>
      )}
    </g>
  );
}

/** Friendly Robot face emblem placed on Robot Coordinator blocks. */
export function RobotEmblem({ cx, cy, scale = 1 }: { cx: number; cy: number; scale?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      <line x1={0} y1={-14} x2={0} y2={-8} stroke={ISO_INK} strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={0} cy={-16} r={2.8} fill="#34D399" stroke={ISO_INK} strokeWidth={1.2} />
      <rect x={-13} y={-8} width={26} height={18} rx={5.5} fill="#FFFFFF" stroke={ISO_INK} strokeWidth={1.5} />
      <rect x={-8.5} y={-3.5} width={17} height={8.5} rx={2.5} fill="#1E293B" />
      <circle cx={-3.5} cy={0.8} r={1.8} fill="#60A5FA" />
      <circle cx={3.5} cy={0.8} r={1.8} fill="#60A5FA" />
    </g>
  );
}

/** Hard-shadow 2D pill for crisp readable labels on Layer 6. */
export function HardShadowPill({
  cx,
  cy,
  text,
  bg = '#FBF7F0',
  color = ISO_INK,
  width,
}: {
  cx: number;
  cy: number;
  text: string;
  bg?: string;
  color?: string;
  width?: number;
}) {
  const w = width ?? Math.max(60, text.length * 6.4 + 20);
  const h = 21;
  const x = cx - w / 2;
  const y = cy - h / 2;
  return (
    <g>
      <rect x={x} y={y + 2} width={w} height={h} rx={10.5} fill={ISO_INK} />
      <rect x={x} y={y} width={w} height={h} rx={10.5} fill={bg} stroke={ISO_INK} strokeWidth={1.35} />
      <text
        x={cx}
        y={cy + 3.5}
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        className="font-mono"
        fill={color}
      >
        {text}
      </text>
    </g>
  );
}

export interface IsoPacketSpec {
  pathId: string;
  kind: 'water' | 'cmd' | 'ok' | 'fail';
  phase?: number;
}

const PACKET_FILL: Record<IsoPacketSpec['kind'], string> = {
  water: '#38BDF8',
  cmd: '#2563EB',
  ok: '#10B981',
  fail: '#E11D48',
};

/**
 * Drives moving data/water packets smoothly along existing SVG <path id={pathId}> elements
 * using requestAnimationFrame + SVGPathElement.getPointAtLength(), with arrival ripples.
 * Safely no-ops in SSR / jsdom / prefers-reduced-motion environments.
 */
export function IsoPacketLayer({ packets }: { packets: IsoPacketSpec[] }) {
  const groupRef = useRef<SVGGElement | null>(null);
  const packetKey = packets.map((p) => `${p.pathId}:${p.kind}:${p.phase ?? 0}`).join('|');

  useEffect(() => {
    const container = groupRef.current;
    if (!container || packets.length === 0) return;
    if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const svgRoot = container.ownerSVGElement;
    if (!svgRoot) return;

    const nodes = packets
      .map((spec, idx) => {
        const pathEl = svgRoot.querySelector(`#${CSS.escape(spec.pathId)}`) as SVGPathElement | null;
        if (!pathEl || typeof pathEl.getTotalLength !== 'function') return null;
        const len = pathEl.getTotalLength();
        if (!Number.isFinite(len) || len <= 0) return null;
        const pktEl = container.querySelector(`[data-pkt-idx="${idx}"]`) as SVGGElement | null;
        const ringEl = container.querySelector(`[data-ring-idx="${idx}"]`) as SVGCircleElement | null;
        if (!pktEl) return null;
        const endPt = pathEl.getPointAtLength(len);
        if (ringEl) {
          ringEl.setAttribute('cx', String(endPt.x));
          ringEl.setAttribute('cy', String(endPt.y));
        }
        return { pathEl, len, pktEl, ringEl, t: spec.phase ?? 0 };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (nodes.length === 0) return;

    let rafId = 0;
    let lastTs = 0;
    const tick = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      for (const n of nodes) {
        n.t = (n.t + dt * 0.65) % 1;
        const pt = n.pathEl.getPointAtLength(n.t * n.len);
        n.pktEl.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        const alpha = n.t < 0.08 ? n.t / 0.08 : n.t > 0.9 ? (1 - n.t) / 0.1 : 1;
        n.pktEl.setAttribute('opacity', alpha.toFixed(2));

        if (n.ringEl) {
          if (n.t > 0.84) {
            const rp = (n.t - 0.84) / 0.16;
            n.ringEl.setAttribute('r', (4.5 + rp * 12).toFixed(1));
            n.ringEl.setAttribute('opacity', (1 - rp).toFixed(2));
          } else {
            n.ringEl.setAttribute('opacity', '0');
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [packetKey, packets]);

  return (
    <g ref={groupRef} data-testid="iso-packet-layer" pointerEvents="none">
      {packets.map((p, idx) => {
        const fill = PACKET_FILL[p.kind];
        return (
          <React.Fragment key={`${p.pathId}-${idx}`}>
            <g data-pkt-idx={idx} opacity={0}>
              {p.kind === 'cmd' ? (
                <rect x={-4.5} y={-4.5} width={9} height={9} rx={2.3} fill={fill} stroke={ISO_INK} strokeWidth={1.2} />
              ) : (
                <circle r={4.5} fill={fill} stroke={ISO_INK} strokeWidth={1.2} />
              )}
            </g>
            <circle
              data-ring-idx={idx}
              r={4.5}
              fill="none"
              stroke={fill}
              strokeWidth={1.8}
              opacity={0}
            />
          </React.Fragment>
        );
      })}
    </g>
  );
}
