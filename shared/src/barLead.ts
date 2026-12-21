// BAR LEADS (BIG-MINE-1: "follow one copper haul to a lamp for the bar"). After a mine trip the card says what a bar is FOR: the
// nearest thing the player does not own yet that uses it (a mine clothing piece, a pick fitting, the lantern block), with what is
// still missing. Pure reading of the player's bag and gear; nothing changes, no new field, no money.

import { getClothing } from './clothing.ts';
import { getRecipe } from './crafting.ts';
import { MINE_GEAR, mineGearCost } from './mineGear.ts';
import { PICK_UPGRADES_ENABLED } from './config/pickUpgrades.ts';
import { pickUpgradeCost, pickUpgradesFor } from './pickUpgrades.ts';
import { getMaterialType } from './materials.ts';
import type { Player } from './types.ts';
import type { BarId, MaterialId } from './types.ts';

export interface BarLead {
  /** Display name of what the bar leads to. */
  name: string;
  /** Where it is made. */
  where: 'Forge' | 'Carpentry';
  /** Missing materials (positive counts), bars the player holds included; empty = ready to make. */
  missing: Partial<Record<MaterialId, number>>;
}

type Cost = Partial<Record<MaterialId, number>>;

function missingOf(cost: Cost, mats: Player['materials']): Cost {
  const out: Cost = {};
  for (const [id, n] of Object.entries(cost)) {
    const short = (n ?? 0) - (mats[id as MaterialId] ?? 0);
    if (short > 0) out[id as MaterialId] = short;
  }
  return out;
}

const total = (c: Cost): number => Object.values(c).reduce<number>((a, n) => a + (n ?? 0), 0);

/** The unowned thing that uses `bar` and is nearest to made (fewest missing pieces; data order breaks ties), or null. */
export function barLead(
  player: Pick<Player, 'materials' | 'gear' | 'wardrobe'>,
  bar: BarId,
  pickFittings: boolean = PICK_UPGRADES_ENABLED,
): BarLead | null {
  const mats = player.materials;
  const found: BarLead[] = [];
  for (const g of MINE_GEAR) {
    if ((g.bars[bar] ?? 0) <= 0 || (player.wardrobe[g.id] ?? 0) > 0) continue;
    found.push({ name: getClothing(g.id)?.name ?? g.id, where: 'Forge', missing: missingOf(mineGearCost(g), mats) });
  }
  if (pickFittings) {
    for (const u of pickUpgradesFor(player.gear)) {
      if ((u.bars[bar] ?? 0) <= 0 || player.gear.includes(u.id)) continue;
      found.push({ name: u.name, where: 'Forge', missing: missingOf(pickUpgradeCost(u), mats) });
    }
  }
  const lamp = getRecipe('lantern_block');
  if ((lamp.inputs[bar] ?? 0) > 0) {
    found.push({ name: 'Lantern block', where: 'Carpentry', missing: missingOf(lamp.inputs as Cost, mats) });
  }
  let best: BarLead | null = null;
  for (const f of found) if (!best || total(f.missing) < total(best.missing)) best = f;
  return best;
}

/** One short line, e.g. 'Copper bar: for Glowcap helm (Forge), still needs 3 crystal.'; ready = 'ready to make'. */
export function barLeadLine(bar: BarId, lead: BarLead): string {
  const bits = Object.entries(lead.missing).map(([id, n]) => `${n} ${getMaterialType(id as MaterialId).name.toLowerCase()}`);
  const tail = bits.length ? `still needs ${bits.join(', ')}` : 'you have everything for it';
  return `${getMaterialType(bar).name}: for ${lead.name} (${lead.where}), ${tail}.`;
}
