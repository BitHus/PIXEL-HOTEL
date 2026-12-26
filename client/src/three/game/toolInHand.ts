// WG10 TOOL IN HAND: which tool a punch swings: the one in the player's own hand when it fits the block (shovel = soil, axe = wood, pickaxe =
// stone + metal, any on glass), else the fist. 26 DEC: nothing is put in the hand by itself any more.
import { bestToolFor, FAMILY_TOOL, kindFamily, type ToolKit } from '@pixel-hotel/shared';
import type { HeldId } from '../people/look3d.ts';

/** The held model for a punch on this block id or realm kind with this kit; null = the fist (or no block). Pure. */
export function toolInHand(kind: string, kit: ToolKit, heldBagTool: HeldId | null = null): HeldId | null {
  const fam = kindFamily(kind);
  if (!fam) return null;
  const forged = bestToolFor(fam, kit).tool;
  if (forged) return forged;
  // Only the swing changes. Starter tools have no forged tier or hit bonus.
  if (heldBagTool !== 'axe' && heldBagTool !== 'pickaxe') return null;
  const match = FAMILY_TOOL[fam];
  return kit[heldBagTool] === 'hand' && (match === null || match === heldBagTool) ? heldBagTool : null;
}
