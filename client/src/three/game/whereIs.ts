// R21-HB-E WHERE IS IT (pure): the bag's search found nothing in the bag; what of that name stands in your rooms (GameAPI
// getPlacedPlaces), and in which? One line per thing: '2 in your tavern, 1 in your cellar'.
import { getFurnitureType, getMaterialType, isMaterialId, rankOf, type PlacedPlace, type Rank, type RoomKind } from '@pixel-hotel/shared';
import { nameHas } from './inventoryModel3d.ts';

export interface WhereHit {
  id: string;
  kind: 'material' | 'furniture';
  name: string;
  rank: Rank;
  /** '2 in your tavern, 1 in your cellar': the room you are in first. */
  line: string;
  /** It stands in the room on screen: 'Show me' can point at it. */
  here: boolean;
}

export interface WhereAnswer {
  hits: WhereHit[];
  /** Things of that name past WHERE_MAX. */
  more: number;
}

/** At most this many things are named (a phone shows them without a scroll). */
export const WHERE_MAX = 3;
export const WHERE_HEAD = 'Not in your bag.';
export const WHERE_NOTHING = 'Nothing by that name in your bag or rooms.';

const PLACE: Record<RoomKind, string> = { shop: 'your tavern', hotel: 'your hotel room', cellar: 'your cellar', farm: 'your farm', lakeside: 'the park' };

/** The line past the named things, or null. */
export const whereMore = (more: number): string | null => (more > 0 ? `And ${more} more. Type more of the name.` : null);

/** `roomId` = the own room on screen, null = elsewhere (the town, the land, a visit). */
export function whereIs(query: string, placed: Readonly<Record<string, readonly PlacedPlace[]>>, roomId: number | null): WhereAnswer {
  if (query.trim() === '') return { hits: [], more: 0 };
  const all: (WhereHit & { count: number })[] = [];
  for (const [id, places] of Object.entries(placed)) {
    const kind = isMaterialId(id) ? 'material' : 'furniture';
    const name = isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name;
    if (!nameHas(name, query)) continue;
    const here = places.some((p) => p.roomId === roomId);
    const order = [...places].sort((a, b) => Number(b.roomId === roomId) - Number(a.roomId === roomId) || b.count - a.count);
    all.push({ id, kind, name, rank: rankOf(id), here, line: order.map((p) => `${p.count} in ${PLACE[p.kind]}`).join(', '), count: places.reduce((n, p) => n + p.count, 0) });
  }
  all.sort((a, b) => Number(b.here) - Number(a.here) || b.count - a.count || a.name.localeCompare(b.name));
  return { hits: all.slice(0, WHERE_MAX).map(({ count: _count, ...hit }) => hit), more: Math.max(0, all.length - WHERE_MAX) };
}
