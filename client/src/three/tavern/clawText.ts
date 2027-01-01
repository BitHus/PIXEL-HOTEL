// F1 THE TAVERN CLAW: the panel's texts (pure, tested). The numbers come from the GameAPI (getClaw / playClaw, shared/src/claw.ts).
// F1b: a try is three timed presses (STOP sideways, STOP depth, DROP on the swing), then the grip meter against the prize's weight.
import { getFurnitureType, type ClawOutcome, type ClawRefusal, type ClawView } from '@pixel-hotel/shared';

export const CLAW_HOW =
  'Skill, never luck. Press 1: STOP the claw as it runs sideways. Press 2: STOP it as it runs in depth. Press 3: it swings, DROP when it hangs straight. ' +
  'The shadow shows where it lands. Inside a prize\'s inner ring it holds; between the rings it grips, but a heavier (rarer) prize slips on the way up and slides toward the chute. ' +
  'Two misses on one prize: the claw grips it a little better. Tries: 3 free each day, plus extra free tries from night cards, commissions and renown ranks.';

/** Said under the button, before any try: closing the panel does not give a started try back. */
export const CLAW_CLOSE_NOTE = 'A started try counts, also if you close.';

/** Only the main mouse button or a finger grabs: a right or middle click does nothing. */
export const isPrimaryPress = (e: { button: number }): boolean => e.button === 0;

/** "Free tries 2/3 · Extra tries 4/20" (TESTER 4 DEC DAY 3 #4: short, one line at 360 px, so the button below never moves). */
export function triesLine(v: Pick<ClawView, 'free' | 'freePerDay' | 'tokens' | 'tokenCap'>): string {
  return `Free tries ${v.free}/${v.freePerDay} · Extra tries ${v.tokens}/${v.tokenCap}`;
}

/** The special pile line: open, or how many claw prizes the Book still needs. */
export function specialLine(v: Pick<ClawView, 'special' | 'finds' | 'specialAfter'> & { prizes: Pick<ClawView['prizes'][number], 'rank'>[] }): string {
  if (v.special) return v.prizes.some(p => p.rank === 'legendary')
    ? 'Special pile: a legendary prize lies in the case today.'
    : 'Special pile: you won today’s legendary prize.';
  return `Special pile (legendary): find ${v.specialAfter} different claw prizes (${Math.min(v.finds, v.specialAfter)} / ${v.specialAfter} in the Book).`;
}

const nameOf = (id: string): string => {
  try {
    return getFurnitureType(id).name;
  } catch {
    return id;
  }
};

const pct = (n: number): number => Math.round(Math.max(0, Math.min(1, n)) * 100);

/** The grip needed to lift this prize, not a chance of winning. */
export function gripNeeded(hold: number): string {
  return `needs ${pct(hold)}% grip`;
}

export function gripLine(grip: number, hold: number): string {
  return `Grip ${pct(grip)}% · ${gripNeeded(hold)}`;
}

/** The line after a try. */
export function outcomeText(o: ClawOutcome): string {
  if (o.kind === 'grab') return `Got it: ${nameOf(o.id)}! Grip ${pct(o.grip)}%. It is in your bag.`;
  const crowd = o.kind !== 'empty' && o.blocked ? ' A neighbour was under a prong.' : '';
  if (o.kind === 'chute') {
    const how = o.lifted ? `slipped at grip ${pct(o.grip)}% and tumbled` : 'was pushed';
    return `${nameOf(o.id)} ${how} into the chute! It is in your bag.${crowd}`;
  }
  if (o.kind === 'nudge') {
    const why = o.lifted ? `It slipped: grip ${pct(o.grip)}%, ${nameOf(o.id)} ${gripNeeded(o.hold)}.` : `The prong edge pushed ${nameOf(o.id)}.`;
    return `${why} It slid toward the chute.${crowd}${o.helped ? ' The claw grips it a little better now.' : ''}`;
  }
  return 'The claw closed on nothing. Watch the shadow.';
}

export function refusalText(r: ClawRefusal): string {
  if (r === 'pile_changed') return 'New pile. Aim again. No try spent.';
  if (r === 'no_tries') return 'No tries left: the free ones come back tomorrow; extra free tries come from night cards, commissions and renown ranks.';
  if (r === 'empty') return 'The case is empty: a new pile comes tomorrow.';
  if (r === 'off') return 'The claw is switched off.';
  return 'That try did not count: try again.';
}

/** The try's stages: idle (waiting for START), x (running sideways), z (running in depth), swing (waiting for DROP), busy (the grab plays). */
export type ClawStage = 'idle' | 'x' | 'z' | 'swing' | 'busy';

/** The big button's label (idle: what the try will cost). */
export function actionLabel(stage: ClawStage, v: Pick<ClawView, 'free' | 'tokens'>): string {
  if (stage === 'x') return 'STOP (sideways)';
  if (stage === 'z') return 'STOP (depth)';
  if (stage === 'swing') return 'DROP';
  if (stage === 'busy') return '...';
  if (v.free > 0) return 'START (free)';
  if (v.tokens > 0) return 'START (extra try)';
  return 'START';
}

/** The hint over the view for each stage. */
export function stageHint(stage: ClawStage): string {
  if (stage === 'x') return '1 / 3  Aim left or right';
  if (stage === 'z') return '2 / 3  Aim near or far';
  if (stage === 'swing') return '3 / 3  Drop when it hangs straight';
  return '';
}
