// The words of one empty tap or plate slot (rule: shared/src/slotNeeds.ts): what to do next, short enough for a phone.
import { getMaterialType, isDrinkId, type SlotNeed } from '@pixel-hotel/shared';

/** What the panels draw for one empty slot. A tap on it runs `run`. */
export interface EmptySlot {
  item: SlotNeed['item'];
  name: string;
  line: string;
  label: string;
  run(): void;
}

/** "2 min", never a running clock: the line must not redraw under a finger every second. */
function about(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  return min <= 1 ? 'under a minute' : min < 60 ? `${min} min` : `${Math.ceil(min / 60)} h`;
}

/** `garden`: a missing crop can be planted now, so the tap goes to the garden. */
export function slotNeedText(n: SlotNeed, garden = false): { line: string; label: string } {
  const drink = isDrinkId(n.item);
  const place = drink ? 'barrel' : 'stove';
  switch (n.state) {
    case 'bag': return { line: `${n.have} in your bag`, label: drink ? 'Load' : 'Put out' };
    case 'ready': return { line: `Ready at the ${place}`, label: 'Collect' };
    case 'making': return { line: `${drink ? 'Brewing' : 'Cooking'}: ${about(n.leftMs)}`, label: 'Look' };
    case 'make': return { line: `Make it at the ${place}`, label: drink ? 'Brew' : 'Cook' };
    case 'busy': return { line: n.leftMs > 0 ? `Every ${place} is busy: ${about(n.leftMs)}` : `Empty the ${place} first`, label: 'Look' };
    case 'cellar': return { line: 'Ripens in the cellar', label: 'Cellar' };
    case 'missing': return {
      line: `Need ${n.lacks.map((l) => `${l.count} \u00d7 ${getMaterialType(l.id).name.toLowerCase()}`).join(', ')}`,
      label: garden ? 'Garden' : 'Recipe',
    };
  }
}
