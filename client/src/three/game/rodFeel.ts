// FISHING LADDER 27 DEC: what a better rod FEELS and LOOKS like with a line out (its rules: forge.json boxBonus, gravityScale, lineHold). The
// basic rod is soft and wobbles on after every tug, the copper one springs back, the mithril one is stiff and still at once. Every reel has its
// own ratchet (audio/fishCues3d.ts rodClick), every rod its own ring on the float, its own line and reel colour. Pure numbers.
import type { RodTier } from '../fx/toolTiers3d.ts';

export interface RodFeel {
  /** The bend spring (fishFeel.ts springStep) and how far the same load bends this pole. */
  readonly stiff: number;
  readonly damp: number;
  readonly bend: number;
  /** The reel clicks once every so many radians of the crank. */
  readonly clickEvery: number;
  /** The calm line's colour (a tight one goes red on every rod), and the ring on the float (null = the plain float). */
  readonly line: number;
  readonly ring: number | null;
}
export const ROD_FEEL: Readonly<Record<RodTier, RodFeel>> = {
  starter: { stiff: 110, damp: 7, bend: 1.12, clickEvery: Math.PI, line: 0xead4aa, ring: null },
  copper: { stiff: 170, damp: 14, bend: 1, clickEvery: Math.PI / 1.7, line: 0xf6e3b8, ring: 0xfeae34 },
  mithril: { stiff: 260, damp: 24, bend: 0.8, clickEvery: Math.PI / 3, line: 0xc4f1ff, ring: 0x2ce8f5 },
  // THE FISHMONGER'S RODS (29 Dec): the merrow rod is alive, quick and never stiff; the star rod is still at once and its float has a rose ring.
  merrow: { stiff: 230, damp: 17, bend: 0.95, clickEvery: Math.PI / 2.4, line: 0xb8f5e0, ring: 0x63c74d },
  star: { stiff: 290, damp: 26, bend: 0.85, clickEvery: Math.PI / 3.5, line: 0xffffff, ring: 0xf6757a },
};

/** The clicks between two crank angles (either way: a fish that takes line makes the reel tick too). */
export function reelClicks(was: number, now: number, every: number): number {
  return Math.abs(Math.floor(now / every) - Math.floor(was / every));
}
