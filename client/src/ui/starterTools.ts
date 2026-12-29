import { BASIC_TOOL, GEAR_PIECES, TOOLS_REQUIRED, isBasicTool, type GearId } from '@pixel-hotel/shared';
import { starterIconUrl } from './itemIcon.ts';

interface StarterTool {
  id: string;
  slot: 'rod' | 'weapon' | 'pickaxe' | 'axe' | 'net';
  name: string;
  iconId: GearId;
  line: string;
}

// These are display entries for the built-in tools. Never grant them as gear or materials.
const starters: readonly StarterTool[] = [
  { id: 'starter_rod', slot: 'rod', name: 'Fishing rod', iconId: 'copper_reel_rod',
    line: 'Tap it on the hotbar to hold it. Tap water to fish. Choose optional bait in your bag.' },
  { id: 'starter_sword', slot: 'weapon', name: 'Starting sword', iconId: 'copper_sword',
    line: 'Tap it on the hotbar to hold it. You need it to enter the crypt. Upgrade at the Forge.' },
  { id: 'starter_pickaxe', slot: 'pickaxe', name: 'Basic pickaxe', iconId: 'copper_pickaxe',
    line: 'Tap it on the hotbar to hold it. You need it to enter the mine and to break ore rocks.' },
  { id: 'starter_axe', slot: 'axe', name: 'Basic axe', iconId: 'copper_axe',
    line: 'Tap it on the hotbar to hold it. Tap a tree to chop it. Upgrade at the Forge.' },
  { id: 'starter_net', slot: 'net', name: 'Insect net', iconId: 'basic_net',
    line: 'Hold it in the mine and tap an insect. A shy one stays when you walk up calmly.' },
];

export function starterTool(id: string): StarterTool | undefined {
  return starters.find(t => t.id === id);
}

/** TOOLS 21 DEC: the basic rod, axe and pickaxe are real pieces now (forge.json basic_*; toolNeed.ts). Their bag row is still the starter
 *  row (its icon and line), shown only while the basic tier is owned; with TOOLS_REQUIRED off every starter row shows as before. */
export function starterTools(gear: readonly string[], required: boolean = TOOLS_REQUIRED) {
  const upgraded = new Set<string>(GEAR_PIECES.filter(g => gear.includes(g.id) && !isBasicTool(g.id)).map(g => g.slot));
  const owned = (t: StarterTool): boolean => !required || gear.includes(BASIC_TOOL[t.slot]);
  return starters.filter(t => !upgraded.has(t.slot) && owned(t)).map(t => ({
    id: t.id, name: t.name, icon: starterIconUrl(t.id, t.iconId), title: t.line,
  }));
}
