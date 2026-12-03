// TM3 TOWN SHADOWS: the stage's sun shadow box (40 x 40 units) is fixed on the start room's middle, so on the big town (48 x 36 cells)
// most of the map had no shadows. On the square the sun and its box FOLLOW the avatar. A shadow box that slides freely makes every
// shadow edge crawl (the shadow map's texels land on new spots each frame), so the followed centre is SNAPPED: it moves only in steps
// that are a whole number of shadow-map texels along the light's own right / up axes. Pure maths; core/stage.ts applies it.

export interface V3 {
  x: number;
  y: number;
  z: number;
}

const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: V3): V3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** The light's right and up axes (unit vectors) for a sun standing at `offset` from its target (world up = +y). */
export function lightAxes(offset: V3): { right: V3; up: V3 } {
  const fwd = norm({ x: -offset.x, y: -offset.y, z: -offset.z });
  const right = norm(cross(fwd, { x: 0, y: 1, z: 0 }));
  return { right, up: cross(right, fwd) };
}

/** World size of one shadow-map texel for a square box of `boxSize` units drawn into a map of `mapSize` px. */
export const shadowTexel = (boxSize: number, mapSize: number): number => boxSize / Math.max(1, mapSize);

/** The follow step: the whole number of texels nearest to `coarse` world units (at least one texel). The sun then moves about once per
 * `coarse` units walked instead of every frame, which also keeps the shadows-on-change gate (core/shadowDirty3d.ts) useful. */
export function followStep(texel: number, coarse: number): number {
  return texel * Math.max(1, Math.round(coarse / texel));
}

/** The shadow box's centre for an avatar at `at` (on the ground plane of `origin`, the stage's own fixed centre): the point of that
 * plane whose light-space right / up coordinates (measured from `origin`) are the whole multiples of `step` nearest to the avatar's.
 * It depends only on those two whole numbers, so it stands still until the avatar crosses a step line, then moves by exactly one step
 * (no drift, no shimmer); in the light's plane it is never farther than about 0.71 * step from the avatar. */
export function snapShadowCentre(at: V3, origin: V3, offset: V3, step: number): V3 {
  const { right, up } = lightAxes(offset);
  const fwd = norm({ x: -offset.x, y: -offset.y, z: -offset.z });
  const rel = sub({ x: at.x, y: origin.y, z: at.z }, origin);
  const r = Math.round(dot(rel, right) / step) * step;
  const u = Math.round(dot(rel, up) / step) * step;
  // Back onto the ground plane along the light's own direction (that slide does not move the shadow map's texels).
  const t = Math.abs(fwd.y) > 1e-6 ? -(right.y * r + up.y * u) / fwd.y : 0;
  return { x: origin.x + right.x * r + up.x * u + fwd.x * t, y: origin.y, z: origin.z + right.z * r + up.z * u + fwd.z * t };
}

/** How far the sun follows in one go (world units): see followStep. */
export const SUN_FOLLOW_COARSE = 1;
