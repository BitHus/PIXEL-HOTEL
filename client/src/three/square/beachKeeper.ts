// Hobb, the lighthouse keeper on South Beach (three/beach/beach3d.ts), and the lighthouse's one calm line. Pure: words only, no shop, no
// rewards, no save.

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

/** The lighthouse's one calm line (tap it): lit after dark, resting by day. */
export function lighthouseLine(dark: boolean): string {
  return dark
    ? 'The lighthouse lamp burns steady over the water. Out at sea, someone is glad of it.'
    : 'Red and cream stone, wind in the rope rail. By day the lamp rests, but it is lit.';
}
