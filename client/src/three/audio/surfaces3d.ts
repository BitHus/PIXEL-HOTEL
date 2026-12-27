// PURE (surfaces3d.test.ts): FOOTSTEPS BY SURFACE. The surface of a place (room kind, run) or of the block under the feet (realm),
// and the step sound of each surface: grass = a soft high rustle, stone = a hard short tap, wood = a hollow knock, dirt = a dull scuff, straw = a dry crunch.
import { blockMaterial } from './blockVoice.ts';
import type { CuePart, Rng } from './cues3d.ts';

export type Surface = 'grass' | 'stone' | 'wood' | 'dirt' | 'straw' | 'sand';

interface StepSpec {
  filter: BiquadFilterType;
  /** Noise filter Hz (left foot; the right foot is `flip` higher). */
  hz: number;
  flip: number;
  s: number;
  g: number;
  /** A low knock under the noise (wood, stone), 0 = none. */
  knockHz: number;
}

/** The step sound per surface. */
export const STEP_SOUND: Record<Surface, StepSpec> = {
  grass: { filter: 'highpass', hz: 2600, flip: 400, s: 0.07, g: 0.032, knockHz: 0 },
  stone: { filter: 'bandpass', hz: 1500, flip: 200, s: 0.035, g: 0.08, knockHz: 240 },
  wood: { filter: 'lowpass', hz: 1000, flip: 140, s: 0.05, g: 0.1, knockHz: 230 },
  dirt: { filter: 'lowpass', hz: 900, flip: 120, s: 0.06, g: 0.12, knockHz: 0 },
  // SQ8: the straw of the town's gate yard: a dry, brighter crunch.
  straw: { filter: 'bandpass', hz: 3600, flip: 500, s: 0.09, g: 0.06, knockHz: 0 },
  // The beach: a dry, low scuff that gives way, no knock.
  sand: { filter: 'bandpass', hz: 760, flip: 140, s: 0.08, g: 0.11, knockHz: 0 },
};

/** The surface of a place: a room kind, 'title', 'mine', 'crypt', 'dungeon'. The realm uses 'farm' (grass) unless a block says otherwise. */
export function placeSurface(place: string | null): Surface {
  switch (place) {
    case 'farm':
    case 'lakeside':
    case 'carnival':
      return 'grass';
    case 'beach':
      return 'sand';
    case 'mine':
    case 'crypt':
    case 'dungeon':
    case 'cellar':
      return 'stone';
    default:
      return 'wood'; // hotel, tavern (shop), kitchen: plank floors
  }
}

/** The surface of a block id under the feet (realm), or null when unknown. */
export function blockSurface(id: string | null | undefined): Surface | null {
  if (!id) return null;
  if (id.includes('grass') || (id.includes('moss') && !id.includes('stone'))) return 'grass';
  switch (blockMaterial(id)) {
    case 'wood':
      return 'wood';
    case 'soil':
    case 'sand':
      return 'dirt';
    case 'leaf':
      return 'grass';
    default:
      return 'stone';
  }
}

/** One footstep on a surface; `flip` alternates the feet; rng adds +-4% pitch so steps never sound like a loop. */
export function footstep(surface: Surface, flip: boolean, rng: Rng): CuePart[] {
  const sp = STEP_SOUND[surface];
  const v = 0.96 + rng() * 0.08;
  const parts: CuePart[] = [{ t: 'hiss', s: sp.s, g: sp.g, filter: sp.filter, freq: (sp.hz + (flip ? sp.flip : 0)) * v }];
  if (sp.knockHz > 0) parts.push({ t: 'tone', wave: 'sine', f0: sp.knockHz * v, f1: sp.knockHz * v * 0.7, s: 0.05, g: 0.05 });
  return parts;
}
