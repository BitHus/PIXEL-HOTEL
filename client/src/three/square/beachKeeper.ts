// Hobb, the lighthouse keeper on South Beach (three/beach/beach3d.ts), and the lighthouse's one calm line. Pure: words only, no shop, no
// rewards, no save.

import type { stormBottleProgress } from '@pixel-hotel/shared';

export type StormStep = ReturnType<typeof stormBottleProgress>;
export const KEEPER_NAME = 'Hobb';
export const KEEPER_LINES: readonly string[] = [
  'I trim the wick at dusk, and the boats find their way home.',
  'The gulls know the tide before I do. I just keep the lamp.',
  'Mind the rock pools. That starfish was here before both of us.',
  'On a still night you can hear the tavern singing all the way up the coast.',
  'Forty winters on this point, and the stones have not moved once.',
  'Fog is the only visitor who never knocks.',
];

/** His n-th line of a visit; the first line moves on by one each UTC day, so a returning walker hears something new. */
export function keeperLine(n: number, dayIndex: number): string {
  const k = KEEPER_LINES.length;
  return KEEPER_NAME + ': ' + KEEPER_LINES[(((n + dayIndex) % k) + k) % k];
}

/** What he says about the storm bottle while you are on that step ('done' = nothing more to ask). */
const KEEPER_STORY: Partial<Record<StormStep, string>> = {
  shore: 'The storm left something at the far end of the pier. My knees say it is yours.',
  lighthouse: 'My knees cannot do those stairs. Go up and light her, will you?',
  nella: 'Look at her burn! Now take Nella a shell and some driftwood.',
};
/** His `n`-th line since you reached this step of the storm bottle: first what matters now, then two of his own, then again. */
export function keeperReply(step: StormStep, n: number, said: number, dayIndex: number): string {
  const story = KEEPER_STORY[step];
  return story && n % 3 === 0 ? `${KEEPER_NAME}: ${story}` : keeperLine(said, dayIndex);
}

/** The lighthouse's one calm line (tap it): lit after dark, resting by day. */
export function lighthouseLine(dark: boolean): string {
  return dark
    ? 'The lighthouse lamp burns steady over the water. Out at sea, someone is glad of it.'
    : 'Red and cream stone, wind in the rope rail. By day the lamp rests, but it is lit.';
}
