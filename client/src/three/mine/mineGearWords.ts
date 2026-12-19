// M-E MINE GEAR MOMENTS (NOTES M-E MINE GEAR): the mine HUD says ONCE per visit when a worn mine gear piece actually helped,
// so the player learns what the crafted clothes do without a busy HUD. Reads the run events' `saved` (Padded mine coat) and
// `held` (Surefoot boots) fields and the helm-only glint cells (shared helmGlintCells). Words only: no rule, no number.

import { getMineGear, mineGearName, type MineGearId, type RunEvent } from '@pixel-hotel/shared';

/** The piece a run event shows at work, or null (no gear acted in it). */
export function gearAtWork(e: RunEvent): MineGearId | null {
  if ((e.t === 'cave_in' || e.t === 'gas_burst') && (e.saved ?? 0) > 0) return 'padded_mine_coat';
  if (e.t === 'cave_crack' && (e.held ?? 0) > 0) return 'surefoot_boots';
  return null;
}

const nameOf = (id: MineGearId): string => {
  const g = getMineGear(id);
  return g ? mineGearName(g) : id;
};

/** The one calm line for a piece at work (the cave crack line keeps its 'Step away.'). */
export function gearLine(id: MineGearId, e?: RunEvent): string {
  if (id === 'padded_mine_coat') {
    const n = e && 'saved' in e ? (e.saved ?? 1) : 1;
    return `Your ${nameOf(id)} took the knock: ${n} less hurt.`;
  }
  if (id === 'surefoot_boots') return `The floor cracks! Your ${nameOf(id)} hold it a moment longer. Step away.`;
  return `Your ${nameOf(id)} catches a glint farther off.`;
}

/** The line to show for this event, or null when no gear acted or the piece was already named this visit (`said`). */
export function gearMoment(e: RunEvent, said: ReadonlySet<MineGearId>): { id: MineGearId; line: string } | null {
  const id = gearAtWork(e);
  if (!id || said.has(id)) return null;
  return { id, line: gearLine(id, e) };
}
