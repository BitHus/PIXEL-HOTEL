// STIR THE PAN (R22-KITCHEN-3), the pure part: which stove shows the spoon now, and the numbers of its gauge. The rule is shared
// cooking.ts (stirOpen, stirCook); the drawing is stir3d.ts.
import { FOOD_TYPES, STIR_GOOD, STIR_MAX_TURN, stirOpen, type Bonuses, type Cook, type Point, type SeenMap, type StirGrade } from '@pixel-hotel/shared';

/** The spoon shows within this distance of the avatar (world px; farther the plain timer ring stays). */
export const STIR_SHOW_PX = 150;

/** The nearest pan that can be stirred now, or null. Not before the first dish was ever cooked: the first batch belongs to the guide. */
export function stirTarget(cooks: readonly Cook[], now: number, seen: SeenMap, me: Point, at: (uid: number) => Point | null, skills?: Bonuses): Cook | null {
  if (!FOOD_TYPES.some((f) => seen[f.id])) return null;
  let best: { cook: Cook; d: number } | null = null;
  for (const cook of cooks) {
    if (!stirOpen(cook, now, skills)) continue;
    const p = at(cook.stoveUid);
    const d = p ? Math.hypot(p.x - me.x, p.y - me.y) : Infinity;
    if (d <= STIR_SHOW_PX && (!best || d < best.d)) best = { cook, d };
  }
  return best?.cook ?? null;
}

/** A turn (0..STIR_MAX_TURN) as degrees on the gauge: the whole circle is the longest hold. */
export const stirDeg = (turn: number): number => (Math.min(STIR_MAX_TURN, Math.max(0, turn)) / STIR_MAX_TURN) * 360;
/** The green part of the ring, degrees. */
export const STIR_GREEN = [stirDeg(STIR_GOOD[0]), stirDeg(STIR_GOOD[1])] as const;

/** What to do NOW, one line in the panel while you stand at the pan (the phases of pourLook.ts). */
export type StirPhase = 'idle' | 'filling' | 'window' | 'over';
export const stirPhase = (grade: StirGrade | null): StirPhase => (grade === null ? 'idle' : grade === 'short' ? 'filling' : grade === 'good' ? 'window' : 'over');
export const STIR_CUE: Readonly<Record<StirPhase, string>> = { idle: 'Hold to stir', filling: 'Let go in the green', window: 'Let go!', over: 'Too long!' };

/** The word that pops after a stir. */
export function stirPop(grade: StirGrade, savedMs: number): { word: string; sub: string; tone: 'perfect' | 'plain' } {
  if (grade === 'good') return { word: 'Well stirred!', sub: savedMs >= 1_000 ? `Ready ${Math.round(savedMs / 1000)} s sooner` : 'Ready now', tone: 'perfect' };
  return grade === 'short' ? { word: 'Hold longer', sub: 'Try again', tone: 'plain' } : { word: 'Let go sooner', sub: 'Try again', tone: 'plain' };
}
