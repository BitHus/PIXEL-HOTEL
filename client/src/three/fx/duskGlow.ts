// D27 SMALL JOYS 2 (IDEAS-14DEC I2): GLOWING BLOCKS SWITCH ON AT DUSK. The pure part: how strongly a glowing block's light burns at a local
// hour (a low ember by day, full from dusk to dawn, eased over an hour each way). null = no clock: full, as before. The hook that applies it
// to the block materials and the block lights is the blocks owner's (blocks/blocks3d.ts: emissiveIntensity = look.glow * duskGlow(hour)).
/** By full daylight a glowing block still burns at this share (it reads as a lamp that is off, not as a dead block). */
export const DUSK_GLOW_DAY = 0.25;
/** Dusk: from 18:00 to 19:00 the glow comes up; dawn: from 6:00 to 7:00 it goes down. */
export const DUSK_ON_H = 18;
export const DAWN_OFF_H = 6;

const ease = (k: number): number => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};

/** The glow share (DUSK_GLOW_DAY .. 1) at a local hour (fractional, 0..24); null = no clock = 1. */
export function duskGlow(hour: number | null): number {
  if (hour === null || !Number.isFinite(hour)) return 1;
  const h = ((hour % 24) + 24) % 24;
  let night: number;
  if (h >= DUSK_ON_H) night = ease(h - DUSK_ON_H);
  else if (h < DAWN_OFF_H) night = 1;
  else night = 1 - ease(h - DAWN_OFF_H);
  return DUSK_GLOW_DAY + (1 - DUSK_GLOW_DAY) * night;
}
