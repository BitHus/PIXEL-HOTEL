// WG10 TOOL IN HAND: a punch on a block shows the tool the rule picked for it (shared toolClass.ts bestToolFor: shovel = soil, axe = wood,
// pickaxe = stone + metal, glass = the best owned tool) in the avatar's right hand for a moment; the fist (no fitting tool) shows nothing.
// It never takes the hand from something else held (a mug, a tray, the tree axe): only an empty hand or one of these tools is changed.
import { bestToolFor, FAMILY_TOOL, kindFamily, type ToolKit } from '@pixel-hotel/shared';
import type { HeldId } from '../people/look3d.ts';

/** How long the tool stays in the hand after the last hit (ms). */
export const TOOL_SHOW_MS = 900;

const TOOLS: readonly HeldId[] = ['pickaxe', 'axe', 'shovel'];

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

interface Hand {
  readonly held: HeldId | null;
  hold(id: HeldId | null): void;
}

/** Shows the tool for a punch on `kind`, and puts it away TOOL_SHOW_MS after the last call (if the hand still holds it). */
export function createToolFlash(hand: () => Hand): (kind: string, kit: ToolKit) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let shown: HeldId | null = null;
  return (kind, kit) => {
    const c = hand();
    const tool = toolInHand(kind, kit);
    if (!tool || (c.held !== null && !TOOLS.includes(c.held))) return;
    c.hold(tool);
    shown = tool;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const h = hand();
      if (h.held === shown) h.hold(null);
      shown = null;
    }, TOOL_SHOW_MS);
  };
}
