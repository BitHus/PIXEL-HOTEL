// BLOCK WORLD LOOKS (ROADMAP K2, docs/RESEARCH-VISUAL.md VS 2 height reads + VS 17 depth haze): ONE small tuning file. Pure numbers and
// helpers (no three.js), used by the voxel realm mesher (vertex colours) and the room block layer (instance colours). Draws only.

/** TOY-BRIGHT REALM BY DAY (STYLE-GUIDE-FIVE slice 2, R5/R7): ONE switch. On = realm terrain tops one ramp step lighter (voxel/chunks.ts reads
 * topLift: the mix toward the next lighter palette neighbour) and a bit more tone per level. Off (false) = the old look. Realm only; the tavern is untouched. */
export const TOY_BRIGHT_REALM = true;
export const REALM_TOY = { topLift: TOY_BRIGHT_REALM ? 0.1 : 0, perLevel: TOY_BRIGHT_REALM ? 0.03 : 0.025 };

/** Shade per block level: every level up is a little lighter, every level down a little darker (clamped). */
export const LEVEL_TONE = { ref: 16, perLevel: REALM_TOY.perLevel, min: 0.82, max: 1.16 };
/** Per-block tone jitter, +- this (small: the cube pattern must not read as noise). */
export const TONE_JITTER = 0.035;
/** A dark lip on every drop edge: the top corners of an exposed side face, and the edge of a top face that has air beside it. */
export const DROP_LIP = { side: 0.8, top: 0.9 };
/** The atlas bevel (the grid between blocks): rim and inner highlight, about half of the old strength (was 0.8 and 1.06). */
export const SEAM = { rim: 0.9, glint: 1.03 };
/** Room blocks (stack levels 0..2): tone per level above the bottom one, the bottom one a bit darker (a foot shade). */
export const ROOM_LEVEL_TONE = [0.9, 1.0, 1.08] as const;
/** Depth haze: distance fog (view depth; the orthographic camera sits ISO_DISTANCE = 60 from the player, so the far top of the screen is what fades, toward the sky colour) and a fade for what lies below the player's feet. */
export const HAZE = { near: 63, far: 88, belowStart: 2.5, belowRange: 9, belowMax: 0.6 };

/** The tone of a block layer at height y (a realm level), 1 at LEVEL_TONE.ref. */
export function levelTone(y: number): number {
  return Math.max(LEVEL_TONE.min, Math.min(LEVEL_TONE.max, 1 + (y - LEVEL_TONE.ref) * LEVEL_TONE.perLevel));
}

/** A stable per-block tone in 1 +- TONE_JITTER from its cell. */
export function toneJitter(x: number, y: number, z: number): number {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return 1 + (((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5) * 2 * TONE_JITTER;
}

/** The tone of a room block at stack level 0.. (levels above the table reuse the top entry). */
export function roomTone(level: number, c: number, r: number): number {
  return ROOM_LEVEL_TONE[Math.min(level, ROOM_LEVEL_TONE.length - 1)]! * toneJitter(c, level, r);
}

/** How far a point `drop` units below the player's feet fades toward the haze colour (0..belowMax). */
export function belowHaze(drop: number): number {
  const k = Math.max(0, Math.min(1, (drop - HAZE.belowStart) / HAZE.belowRange));
  return k * k * (3 - 2 * k) * HAZE.belowMax;
}
