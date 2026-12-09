// SQ3 BUDGET ROOM (docs/PLAN-SQUARE-POLISH.md): the pure picks of the castle square's cull. BOX NPCS 9 DEC (owner: "NPCs turning into
// squares does not work well"): the near / far switch by distance to the avatar is GONE (it swapped dolls for 6-box figures and stalls for
// fewer goods whenever the view showed things far from the avatar: a pan, a zoom out, the top of a tall phone). The camera is orthographic,
// so a doll far from you is exactly as big on screen as one next to you: every doll on screen is the real doll, every stall shows all its
// goods; what is off screen is skipped by the frustum (squareQuadrants.ts cullDolls, squareCull.ts). No three.js, no rules.
/** The ground footprint a caster's shadow can reach, for the tight box cull: the sun stands at offset (-14, +24, +10) from its target
 * (core/stage.ts SUN_OFFSET), so a thing `h` high throws its shadow h * 14 / 24 toward +x and h * 10 / 24 toward -z. A little slack. */
export function shadowReach(h: number): { x: number; z: number } {
  const top = Math.max(0, h);
  return { x: (top * 14) / 24 + 0.5, z: (top * 10) / 24 + 0.5 };
}
