// F-C WEIGH-IN TALK (19 Dec, follow-up of the weekly weigh-in, weighIn.ts): the town park's strollers spread the word. At the pier and
// now and then when tapped, one says this week's weigh-in fish (with its bite hint), next week's fish, or a word on the player's best.
// The same view the fishing line shows (weighInView); words only: nothing here pays, stores or changes the save. Pure: the seed is passed in.
import { getCatchType } from './fish.ts';
import { formatWeight } from './fishWeight.ts';
import type { WeighInView } from './weighIn.ts';

/** Longest line a stroller bubble carries (the park lines' own cap). */
export const WEIGH_IN_TALK_MAX = 70;

/** Every 3rd tap on a park stroller talks about the weigh-in (the others stay park / TK1 lines). */
export const WEIGH_IN_TAP_EVERY = 3;

const lower = (s: string): string => s.toLowerCase();

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** All weigh-in lines that fit the view now (none while the weigh-in is off). Each at most WEIGH_IN_TALK_MAX characters. */
export function weighInTalkLines(v: WeighInView | null): string[] {
  if (!v) return [];
  const fish = lower(v.targetName);
  const next = lower(v.nextWeekName);
  const out: string[] = [];
  if (v.next) {
    out.push(`This week's weigh-in fish is the ${fish}.`);
    out.push(`A ${fish} over ${formatWeight(v.next.g)} takes the next weigh-in mark.`);
    const hint = getCatchType(v.targetId).hint;
    if (hint) out.push(`Weigh-in fish: the ${fish}. ${hint}`);
    if (v.bestG > 0) out.push(`Your ${fish} weighed ${formatWeight(v.bestG)}? A bigger one is out there.`);
  } else {
    out.push(`Every weigh-in mark on the ${fish} this week. Well fished!`);
  }
  out.push(`Next week the weigh-in wants a ${next}.`);
  return out.filter((l) => l.length <= WEIGH_IN_TALK_MAX);
}

/** One weigh-in line for a stroller (seed picks), or null when the weigh-in is off. */
export function weighInTalkLine(v: WeighInView | null, seed: number): string | null {
  const lines = weighInTalkLines(v);
  if (lines.length === 0) return null;
  return lines[hash(seed) % lines.length]!;
}
