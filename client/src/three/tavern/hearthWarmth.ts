// THE FIRE WARMS THE ROOM (23 Dec, vault 'Vergelijking per spelmoment' 6): what the hall fire does to the light of the whole tavern. Looks only.
// Warmth 1 = the approved indoor light, never more; a cold hearth leaves the room dim and blue, and lighting it wakes the lamps one by one, the
// nearest first. Pure numbers; core/stage.ts (lamps, sky light) and world.ts (floor pools) draw them.

/** The room's warmth (0..1) for how high the fire burns (0 = one ember, 1 = freshly fed). Half a fire already gives most of it: a low fire is never dark. */
export function roomWarmth(burn: number): number {
  const cold = 1 - Math.min(1, Math.max(0, burn));
  return 1 - cold * cold * cold;
}

/** How much later (in warmth) each lamp further from the hearth wakes. */
const LAMP_STEP = 0.35;

/** Lamp `rank` (0 = nearest the hearth) of `count`: 0..1. All dark at warmth 0, all full at 1. */
export function lampWarmth(warmth: number, rank: number, count: number): number {
  return Math.min(1, Math.max(0, warmth * (1 + LAMP_STEP * (count - 1)) - LAMP_STEP * rank));
}

/** `cold` at warmth 0, 1 at warmth 1: the share of a light that stays without the fire. */
export const warmShare = (warmth: number, cold: number): number => cold + (1 - cold) * warmth;
