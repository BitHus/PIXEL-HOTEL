// F1 THE TAVERN CLAW: the panel's texts (pure, tested). The numbers come from the GameAPI (getClaw / playClaw, shared/src/claw.ts).
import { getFurnitureType, type ClawOutcome, type ClawRefusal, type ClawView } from '@pixel-hotel/shared';

export const CLAW_HOW =
  'Skill, never luck: the claw lands on its shadow. Inside a prize\'s ring it grabs and always holds. A near miss slides the prize toward the chute. ' +
  'Two misses on one prize make its ring a little wider. Tries: 3 free each day, plus extra free tries from night cards, commissions and renown ranks.';

/** "Free tries 2 / 3 · Extra tries 4 / 20". */
export function triesLine(v: Pick<ClawView, 'free' | 'freePerDay' | 'tokens' | 'tokenCap'>): string {
  return `Free tries ${v.free} / ${v.freePerDay} · Extra tries ${v.tokens} / ${v.tokenCap}`;
}

/** The special pile line: open, or how many claw prizes the Book still needs. */
export function specialLine(v: Pick<ClawView, 'special' | 'finds' | 'specialAfter'>): string {
  if (v.special) return 'Special pile: a legendary prize lies in the case today.';
  return `Special pile (legendary): find ${v.specialAfter} different claw prizes (${Math.min(v.finds, v.specialAfter)} / ${v.specialAfter} in the Book).`;
}

const nameOf = (id: string): string => {
  try {
    return getFurnitureType(id).name;
  } catch {
    return id;
  }
};

/** The line after a try. */
export function outcomeText(o: ClawOutcome): string {
  if (o.kind === 'grab') return `Got it: ${nameOf(o.id)}! It is in your bag.`;
  if (o.kind === 'chute') return `${nameOf(o.id)} slid into the chute! It is in your bag.`;
  if (o.kind === 'nudge') {
    const why = o.blocked ? 'A neighbour got in the way' : 'Almost';
    return `${why}: ${nameOf(o.id)} slid toward the chute.${o.helped ? ' Its ring is a little wider now.' : ''}`;
  }
  return 'The claw closed on nothing. Aim at a ring.';
}

export function refusalText(r: ClawRefusal): string {
  if (r === 'no_tries') return 'No tries left: the free ones come back tomorrow; extra free tries come from night cards, commissions and renown ranks.';
  if (r === 'empty') return 'The case is empty: a new pile comes tomorrow.';
  if (r === 'off') return 'The claw is switched off.';
  return 'Aim inside the case.';
}

/** The DROP button's label (what the try will cost). */
export function dropLabel(v: Pick<ClawView, 'free' | 'tokens'>): string {
  if (v.free > 0) return 'DROP (free)';
  if (v.tokens > 0) return 'DROP (extra try)';
  return 'DROP';
}
