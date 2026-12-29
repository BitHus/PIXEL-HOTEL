// MINE M2 22 DEC (vault 'Mijn opnieuw', package M2): the words of the mine HUD. The screen shows ONE line (the depth and its name, the same
// name as the sign in the cave); everything you can count on this floor stands behind one tap on it, in plain words. Pure, tested.
import { hollowLabel, isHarmless, mineDepthLook, shaftName, nextCartDepth, seamCount, tallyCount, type DungeonRun, type MineShaft } from '@pixel-hotel/shared';

/** The hp bar shows while you are hurt or an enemy is this near (px), so a calm walk has one line only. */
export const HP_NEAR_PX = 128;

/** TWO SHAFTS: a floor reached by a shaft carries the shaft's name. */
export const depthTitle = (floor: number, shaft?: MineShaft): string => `Depth ${floor} \u00b7 ${shaft ? shaftName(shaft) : mineDepthLook(floor).name.replace(/^The /, '')}`;

export function showHp(r: Pick<DungeonRun, 'player' | 'enemies'>): boolean {
  return r.player.hp < r.player.maxHp || r.enemies.some((e) => e.hp > 0 && !isHarmless(e) && Math.hypot(e.x - r.player.x, e.y - r.player.y) <= HP_NEAR_PX);
}

/** What this floor holds, one plain sentence part per line (empty = nothing to count). */
export function floorLines(r: Pick<DungeonRun, 'floor' | 'maxFloors' | 'dig' | 'seam' | 'bugs'>, deepest: number): string[] {
  const out: string[] = [];
  const hollow = hollowLabel(r.dig);
  const lit = hollow ? /(\d+)\/(\d+)/.exec(hollow) : null;
  const veins = tallyCount(r.dig);
  if (hollow) out.push(lit ? `Lanterns lit: ${lit[1]} of ${lit[2]}` : "The miners' chest is open");
  else if (veins && veins.total > 0) out.push(`Ore veins dug: ${veins.cleared} of ${veins.total}`);
  if (r.dig?.cave && r.seam && r.floor <= r.seam.depth) {
    const n = seamCount(r.dig);
    const kind = r.seam.kind;
    if (r.floor < r.seam.depth) out.push(`Rich ${kind} today: at depth ${r.seam.depth}`);
    else if (r.dig.seamPaid) out.push(`Rich ${kind} today: all dug`);
    else if (n) out.push(`Rich ${kind} here: ${n.broken} of ${n.total}`);
  }
  // M3: veins in the wall whose fork is not decided yet.
  const wall = (r.dig?.walls ?? []).filter((v) => v.took === undefined).length;
  if (wall > 0) out.push(wall === 1 ? 'A vein runs into the wall here' : `Veins that run into the wall: ${wall}`);
  const netted = Object.values(r.bugs ?? {}).reduce((n, x) => n + (x ?? 0), 0);
  if (netted > 0) out.push(netted === 1 ? '1 insect in your jar' : `${netted} insects in your jars`);
  const cart = r.dig?.cave ? nextCartDepth(r.floor, r.maxFloors) : null;
  if (cart !== null) out.push(cart === r.floor ? 'Ore cart: on this floor' : `Ore cart: at depth ${cart}`);
  if (deepest > r.floor) out.push(`Your deepest: ${deepest}`);
  return out;
}
