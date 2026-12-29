// TOOLS 21 DEC packages B + C (vault 03 Ontwerp 'Toolsysteem, spec' R5 to R7): where a tool works, and the words of its card (the tiers, the
// next piece at the forge with what you have of it). Pure: the bag (three/game/inventory3d.ts) adds the buttons.
import { GEAR_PIECES, getMaterialType, isWeaponId, nextPick, nextPiece, nextRod, nextRodLine, type GearId, type MaterialId, type Rank, type RoomKind, type ToolSlot } from '@pixel-hotel/shared';
import { starterTool } from './starterTools.ts';
import type { ToastPart } from './toast.ts';

/** Where the hand is now: a room kind, your land, or a public place where nothing in the bag is used. */
export type ToolSpot = RoomKind | 'land' | 'town' | 'beach';
/** The place 'Go there' leads to. */
export type ToolHome = 'lakeside' | 'mine' | 'realm';

interface ToolUse {
  spots: readonly ToolSpot[];
  home: ToolHome;
  /** After 'Used at ' / 'Used in '. */
  where: string;
}

const BLOCK_SPOTS: readonly ToolSpot[] = ['land', 'hotel', 'farm'];
/** Weapon and armor stay as they were (phase 2 of the spec): no entry = works anywhere. */
const USES: Partial<Record<ToolSlot, ToolUse>> = {
  rod: { spots: ['lakeside', 'land', 'beach'], home: 'lakeside', where: 'Hold it to fish: the park, South Beach and your land.' },
  axe: { spots: ['lakeside', 'beach', ...BLOCK_SPOTS], home: 'lakeside', where: 'Hold it to chop trees. Wooden blocks break faster with it.' },
  pickaxe: { spots: ['lakeside', 'beach', ...BLOCK_SPOTS], home: 'mine', where: 'Hold it for the mine and for ore rocks. Stone blocks break faster with it.' },
  net: { spots: [], home: 'mine', where: 'Hold it in the mine and tap an insect.' },
  shovel: { spots: BLOCK_SPOTS, home: 'realm', where: 'Hold it to dig soil blocks faster.' },
  bucket: { spots: ['land'], home: 'realm', where: 'Used on your land.' },
  can: { spots: ['land'], home: 'realm', where: 'Used on your land.' },
};

export const HOME_NAME: Readonly<Record<ToolHome, string>> = { lakeside: 'park', mine: 'mine', realm: 'land' };

/** The forge slot of a bag row (a starter row or a forged piece), or null. */
export function toolSlotOf(id: string): ToolSlot | null {
  return starterTool(id)?.slot ?? GEAR_PIECES.find((g) => g.id === id)?.slot ?? (isWeaponId(id) ? 'weapon' : null);
}

/** May this tool go in the hand here? */
export function toolWorksAt(id: string, spot: ToolSpot): boolean {
  const slot = toolSlotOf(id);
  const use = slot ? USES[slot] : undefined;
  return !use || use.spots.includes(spot);
}

export function toolUse(id: string): ToolUse | null {
  const slot = toolSlotOf(id);
  return (slot && USES[slot]) || null;
}

/** What the toast says when the player puts a tool in the hand. */
export function toolReadyText(id: string, name: string, spot: ToolSpot): string {
  const slot = toolSlotOf(id);
  const use = toolUse(id);
  if (use && !toolWorksAt(id, spot)) return `${name} in hand. Use it ${use.home === 'realm' ? 'on your land' : `in the ${HOME_NAME[use.home]}`}.`;
  if (slot === 'rod') return `${name} in hand. Tap water to cast.`;
  if (slot === 'axe' && (spot === 'lakeside' || spot === 'land')) return `${name} in hand. Tap a tree to chop it.`;
  if (slot === 'pickaxe' && (spot === 'lakeside' || spot === 'beach')) return `${name} in hand. Tap a rock to break it.`;
  if (slot === 'weapon') return `${name} in hand.`;
  return `${name} ready. Tap a matching block to break it.`;
}

/** The same line as toast parts: every tool and weapon shows its own picture (tester 29 Dec: an axe showed a bag, a spear a book). */
export function toolReadyToast(e: { id: string; name: string; rank: Rank }, icon: string, spot: ToolSpot): ToastPart[] {
  return [{ name: e.name, rank: e.rank, icon }, toolReadyText(e.id, e.name, spot).slice(e.name.length)];
}

export interface ToolTier {
  name: string;
  owned: boolean;
}
export interface ToolCard {
  /** The ladder of the slot, first tier first; `owned` up to the piece the player has. */
  tiers: ToolTier[];
  where: string;
  /** 'Next: Copper pickaxe, 3 copper bars (you have 1).' */
  next: string;
  /** The next piece when its bars are all in the bag. */
  ready: GearId | null;
}

const LADDERS: readonly ToolSlot[] = ['rod', 'axe', 'pickaxe', 'shovel'];

/** The tool part of an item card, or null for anything that is not a tool with tiers. */
export function toolCard(id: string, gear: readonly GearId[], stock: (id: MaterialId) => number): ToolCard | null {
  const slot = toolSlotOf(id);
  const use = toolUse(id);
  if (!slot || !use || !LADDERS.includes(slot)) return null;
  const pieces = GEAR_PIECES.filter((g) => g.slot === slot && (g.id !== 'star_rod' || gear.includes(g.id)));
  const have = pieces.reduce((top, g, i) => (gear.includes(g.id) ? i : top), -1);
  const tiers = pieces.map((g, i) => ({ name: g.id[0]!.toUpperCase() + g.id.slice(1).split('_')[0]!, owned: i <= have }));
  const up = nextPiece(gear, slot);
  // FISHING LADDER: after the best rod its fittings are the next step.
  const rod = slot === 'rod' ? nextRod(gear, stock) : null;
  if (!up && rod) return { tiers, where: use.where, next: nextRodLine(rod), ready: null };
  if (!up) return { tiers, where: use.where, next: 'This is the best one there is.', ready: null };
  const bars = Object.entries(up.bars) as [MaterialId, number][];
  if (bars.length === 0) return { tiers, where: use.where, next: 'Your first one is free: take it at the place itself.', ready: null };
  const cost = bars.map(([b, n]) => `${n} ${getMaterialType(b).name.toLowerCase()}${n === 1 ? '' : 's'} (you have ${stock(b)})`).join(', ');
  const gives = slot === 'pickaxe' ? nextPick(gear, stock)?.gives : undefined;
  const more = gives ? ` It breaks ${gives}.` : rod ? ` ${rod.gives[0]!.toUpperCase()}${rod.gives.slice(1)}.` : '';
  return { tiers, where: use.where, next: `Next: ${up.name}, ${cost}.${more}`, ready: bars.every(([b, n]) => stock(b) >= n) ? up.id : null };
}
