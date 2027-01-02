// SHOWPIECES: big things the game itself puts on a land (owner 2 Jan 2027: nice for a story mode or other worlds, not in your own world).
// false = it does not appear on the player's own lands (the home island and the worlds he keeps). Models, rules and tests stay, ready to be
// placed elsewhere; what each one was and where it lives: vault '03 Ontwerp/Pronkstukken voor later'.
// The block rocks of the wild worlds (arch, leaning stone, old tree, balancing rock, pillars) are terrain, not switches: gen4/world.ts.
export type LandShowpiece =
  /** The seven discoveries of the home island with their flower markers and cards (realm/landmarks.ts, client realmLandmarks3d.ts). */
  | 'landmarks'
  /** The giant art of one old oak; off = that tree is an ordinary oak (client realmTrees3d.ts giantTreeKey). */
  | 'hollowOak'
  /** The keg wyrm (dragon) and the water clock on the wild worlds, and the cells they block (realm/gen4/wonders.ts, client wonders/). */
  | 'wonders'
  /** The tall lantern post beside the arrival point of the home island (client landLamp3d.ts). */
  | 'wayLantern';

export const SHOWPIECES_ON_OWN_LAND: Readonly<Record<LandShowpiece, boolean>> = { landmarks: false, hollowOak: false, wonders: false, wayLantern: false };
