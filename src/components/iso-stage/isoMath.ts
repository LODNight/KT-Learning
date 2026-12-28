/**
 * Pure 2.5D Isometric (2:1) projection and SVG geometry helpers.
 * Zero DOM or framework dependencies.
 */

export const ISO_TILE_WIDTH = 72;
export const ISO_TILE_HEIGHT = 36;
export const ISO_Z_HEIGHT = 24;

/**
 * Projects grid coordinates (x, y, z) into 2D isometric screen coordinates.
 * +x travels lower-right (East), +y travels lower-left (South), +z travels up.
 */
export function projectIso(
  x: number,
  y: number,
  z = 0
): { sx: number; sy: number } {
  return {
    sx: (x - y) * (ISO_TILE_WIDTH / 2),
    sy: (x + y) * (ISO_TILE_HEIGHT / 2) - z * ISO_Z_HEIGHT,
  };
}

/**
 * Sorts renderables back-to-front using the painter's algorithm:
 * smaller (x + y) draws first, ties break by lower elevation z.
 * Never mutates the input array.
 */
export function sortPainterOrder<T extends { x: number; y: number; z?: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const depthDiff = a.x + a.y - (b.x + b.y);
    if (depthDiff !== 0) return depthDiff;
    const zDiff = (a.z ?? 0) - (b.z ?? 0);
    if (zDiff !== 0) return zDiff;
    const xDiff = a.x - b.x;
    if (xDiff !== 0) return xDiff;
    return a.y - b.y;
  });
}

function fmt(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/**
 * Returns SVG polygon points for an isometric diamond centered at (cx, cy).
 */
export function isoDiamondPoints(
  cx: number,
  cy: number,
  w = ISO_TILE_WIDTH,
  h = ISO_TILE_HEIGHT
): string {
  const hw = w / 2;
  const hh = h / 2;
  return [
    `${fmt(cx)},${fmt(cy - hh)}`,
    `${fmt(cx + hw)},${fmt(cy)}`,
    `${fmt(cx)},${fmt(cy + hh)}`,
    `${fmt(cx - hw)},${fmt(cy)}`,
  ].join(' ');
}

/**
 * Returns SVG polygon points for the top, left, and right faces of an
 * isometric block whose top diamond face is centered at (cx, cy) and
 * extrudes downward by `depth`.
 */
export function isoCubeFaces(
  cx: number,
  cy: number,
  w = ISO_TILE_WIDTH,
  h = ISO_TILE_HEIGHT,
  depth = ISO_Z_HEIGHT
): { top: string; left: string; right: string } {
  const hw = w / 2;
  const hh = h / 2;

  const top = isoDiamondPoints(cx, cy, w, h);
  const left = [
    `${fmt(cx - hw)},${fmt(cy)}`,
    `${fmt(cx)},${fmt(cy + hh)}`,
    `${fmt(cx)},${fmt(cy + hh + depth)}`,
    `${fmt(cx - hw)},${fmt(cy + depth)}`,
  ].join(' ');
  const right = [
    `${fmt(cx)},${fmt(cy + hh)}`,
    `${fmt(cx + hw)},${fmt(cy)}`,
    `${fmt(cx + hw)},${fmt(cy + depth)}`,
    `${fmt(cx)},${fmt(cy + hh + depth)}`,
  ].join(' ');

  return { top, left, right };
}
