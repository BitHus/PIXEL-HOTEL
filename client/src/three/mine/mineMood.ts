// EVERY RUN ANOTHER MINE (26 Dec; shared/src/dungeon/mineVariety.ts), the look, pure (no three.js, tested): the mood of a whole mine run as a light and
// things standing about, in the same form as a shaft's look (shaftLook.ts). A floor shows ONE look: its shaft's, else its special's, else the
// run's mood; under a shaft a few pieces of the mood still stand about, so the run stays itself. No rule here.
import { runMood, type DungeonRun, type MineMoodId } from '@pixel-hotel/shared';
import { shaftLook, type ShaftLook } from './shaftLook.ts';

export const MOOD_LOOKS: Readonly<Record<MineMoodId, ShaftLook>> = {
  flooded: { piece: 'puddle', count: 18, light: 'sky', lamp: 'sky', pull: 0.45, speck: 'cyan' },
  mushroom: { piece: 'bigcap', count: 14, light: 'lime', lamp: 'lime', pull: 0.4, speck: 'lime' },
  crystal: { piece: 'cluster', count: 14, light: 'orchid', lamp: 'orchid', pull: 0.45, speck: 'rose' },
  works: { piece: 'scaffold', count: 9, light: 'butter', lamp: 'butter', pull: 0.45, speck: null },
  dark: { piece: 'lantern', count: 12, light: 'clay', lamp: 'butter', pull: 0.4, speck: null, dim: 0.42 },
};
/** The pitch-dark floor: darker still, with more lanterns to walk by. */
const PITCH: ShaftLook = { ...MOOD_LOOKS.dark, count: 18, dim: 0.26 };

/** The look of the floor a run is on (null = the plain cave of its depth). */
export function floorLook(run: DungeonRun): ShaftLook | null {
  const d = run.dig;
  if (!d?.cave || (d.hollow && !d.hollow.pocket)) return null;
  if (d.shaft) return shaftLook(d.shaft);
  if (d.special?.id === 'dark') return PITCH;
  if (d.special?.id === 'caps') return MOOD_LOOKS.mushroom;
  const mood = runMood(run);
  return mood && MOOD_LOOKS[mood];
}

/** Under a shaft: a third of the mood's pieces (null when the shaft has the same ones, or there is no mood). */
export function underLook(run: DungeonRun): ShaftLook | null {
  const mood = run.dig?.shaft ? runMood(run) : null;
  const look = mood && MOOD_LOOKS[mood];
  return look && look.piece !== shaftLook(run.dig!.shaft!).piece ? { ...look, count: Math.ceil(look.count / 3) } : null;
}
