// FIRST MINUTES HUD REVEAL (owner 8 Dec: new players did not see where to tap; manager review: after the first serve everything popped in at
// once). Pure: which HUD parts show for the guide's state. While the first-steps guide runs, a part shows only when the guide (or a stuck
// player) needs it, one at a time; once the guide is over everything shows. The client (progress3d.ts) turns each false into a class on #ui
// (g2-hide-<part>, guideCard3d.css).

export interface HudReveal {
  /** The Worlds disc (travel). */
  worlds: boolean;
  /** Catalog and Build (the right column's shop and build discs). */
  shop: boolean;
  /** The letter envelope. */
  letter: boolean;
  /** The hotbar row with the bag and the drawer handle. */
  hotbar: boolean;
  /** The compass under the top bar. */
  compass: boolean;
}

export const HUD_ALL: HudReveal = { worlds: true, shop: true, letter: true, hotbar: true, compass: true };

/** The guide steps that need Catalog and Build (hang a wall piece) and the one that needs Worlds (walk out to the square). */
const SHOP_STEPS = ['decorate', 'square'];

/** inTavern: TUTORIAL 10 DEC (cold reader): a stuck player INSIDE the tavern never needs Worlds (every tavern step is in that room; the
 *  globe popped in 5 s into the walk step as a second thing to press). Away from it (the square, the land) stuck still brings it back. */
export function hudReveal(g: { active: boolean; done: readonly string[]; skipped: readonly string[] }, current: string | null, stuck: boolean, inTavern = false, onSquare = false): HudReveal {
  if (!g.active) return { ...HUD_ALL };
  const resolved = (id: string): boolean => g.done.includes(id) || g.skipped.includes(id);
  const served = resolved('pour');
  const shopTime = (current !== null && SHOP_STEPS.includes(current)) || resolved('decorate');
  return {
    // On the square the globe opens the town map, even for an early walk through the tavern door.
    worlds: onSquare || (stuck && !inTavern) || current === 'square' || resolved('square'),
    shop: served && (shopTime || (inTavern && resolved('brew') && !resolved('collect_brew'))),
    letter: served && shopTime,
    hotbar: served,
    compass: served,
  };
}
