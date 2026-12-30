// C5 SHOWCASE PIECES (docs/PLAN-WAVE-C.md C5, slice a): furniture that shows off what you found or caught.
// - 'items' (the Curio Shelf, 3 slots): ONE of a bag thing moves onto a ledge (ledger 'display', no find, no xp) and back; a piece that leaves
//   the room (picked up, a room change) gives everything back first (returnOrphanShown, the tap stand pattern). Nothing is made or lost.
// - 'fish' (the Catch Wall, 1 slot): names one species of Player.fishRecords; the length and weight are read LIVE, so the plaque
//   updates itself when you beat the record. Nothing is held.
// - 'jewel' (RB4 the Jewel Plinth, 1 slot): the shelf rule for ONE jewel block (jewels.ts isJewelBlock, RB11: the Sevenfold too): it moves out of the bag onto the plinth
//   (ledger 'display') and back, the same take-back and orphan return; nothing else may stand on it.
// - 'bug' (SAVE 86, the Bug Jar, 1 slot): the shelf rule for ONE insect of the mine (bugTypes.ts): it lives in the jar and goes back to the bag.
// - 'tank' (30 Dec, SAVE 91, the aquariums, 1 to 5 slots): the shelf rule for FISH of your bag, each with its size. Empty = your best catches swim by
//   themselves (look only, nobody can take those out); one of your own in it = only your own swim. roomSwimmers says what swims where.
// - 'trophy' (30 Dec, fishTrophy.ts): one species for good, its record read live like the plaque. Nothing goes on or off.
// Pure: time comes in as `at`; no rng.
import { AQUARIUM_ROOM_CHOSEN, AQUARIUM_ROOM_FISH, BUILD_CELL, FISH_SIZE_NAMES, FISH_SIZES, SHOWCASE_APPEAL_MAX, SHOWCASE_FILLED_APPEAL, TROPHY_LENGTH } from './config.ts';
import { isBugId } from './bugTypes.ts';
import { FISH_TYPES } from './fish.ts';
import { FIRST_FISH, shareFish, sizeShare, tankFish, type TankFish } from './fishShow.ts';
import { fishWeightG, formatWeight } from './fishWeight.ts';
import { fishDrawLength } from './fishWeight.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import { footprintCenter } from './placing.ts';
import type { GameState } from './gameState.ts';
import { isJewelBlock } from './jewels.ts';
import { addSizes, fishStock, oneSize, sizeCm, sizeCount, sizesGone, tookSize, type FishSize } from './fishMarket.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import type { FishRecord, FishSizeCount, FurnitureItem, MaterialId, Player, Point, Rank } from './types.ts';

export type ShowKind = 'items' | 'fish' | 'jewel' | 'bug' | 'tank' | 'trophy';

/** True for the kinds that HOLD a bag thing (shelf, plinth, jar, aquarium): it moves out of the bag while it is on show. */
export function holdsBagThings(kind: ShowKind | null): boolean {
  return kind === 'items' || kind === 'jewel' || kind === 'bug' || kind === 'tank';
}

/** What a piece shows off, or null for every other piece. */
export function showKindOf(typeId: string): ShowKind | null {
  return getFurnitureType(typeId).show ?? null;
}

/** How many things the piece shows (0 for a piece that is not a showcase). */
export function showSlotsOf(typeId: string): number {
  const t = getFurnitureType(typeId);
  return t.show ? Math.max(1, t.showSlots ?? 1) : 0;
}

/** The slots of a piece, padded with null to showSlotsOf. */
export function shownIds(item: Pick<FurnitureItem, 'typeId' | 'shown'>): (string | null)[] {
  const n = showSlotsOf(item.typeId);
  return Array.from({ length: n }, (_, i) => item.shown?.ids[i] ?? null);
}

/** True while the piece shows at least one thing. */
export function isShowcaseFilled(item: Pick<FurnitureItem, 'typeId' | 'shown'>): boolean {
  return shownIds(item).some((id) => id !== null);
}

/** The extra appeal of the filled showcase pieces among `items` (SHOWCASE_FILLED_APPEAL each, at most SHOWCASE_APPEAL_MAX together). */
export function showcaseAppeal(items: readonly Pick<FurnitureItem, 'typeId' | 'shown'>[]): number {
  const filled = items.filter((i) => ![null, 'tank'].includes(showKindOf(i.typeId)) && isShowcaseFilled(i)).length; // a tank has its appeal already
  return Math.min(SHOWCASE_APPEAL_MAX, filled * SHOWCASE_FILLED_APPEAL);
}

type ShownSizes = (FishSizeCount | null)[];

function withShown(state: GameState, uid: number, ids: (string | null)[], sizes: ShownSizes = []): GameState {
  const keep = ids.some((id) => id !== null);
  const fishSizes = sizes.some((s) => s) ? { fishSizes: ids.map((_, i) => sizes[i] ?? null) } : {};
  return {
    ...state,
    items: state.items.map((i) => {
      if (i.uid !== uid) return i;
      const { shown: _old, ...rest } = i;
      return keep ? { ...rest, shown: { ids, ...fishSizes } } : rest;
    }),
  };
}

/**
 * Puts `id` on slot `slot` of a placed showcase piece (null = take it off). An 'items' piece takes ONE of the bag thing (a thing already on that
 * slot goes back to the bag first, in the same step); a 'fish' piece takes a species the player holds a record of. Null = refused: not a placed
 * showcase of the player, a bad slot, nothing in the bag, no record, or nothing would change. An aquarium ('tank') takes a fish of the asked `size`
 * (missing = medium) in an empty slot; taking it out gives back that very fish.
 */
export function setShown(state: GameState, uid: number, slot: number, id: string | null, at: number, size: FishSize = 'medium'): GameState | null {
  const item = state.items.find((i) => i.uid === uid);
  if (!item || item.roomId === null || item.ownerId !== state.player.id) return null;
  const kind = showKindOf(item.typeId);
  const ids = shownIds(item);
  if (!kind || kind === 'trophy' || !Number.isInteger(slot) || slot < 0 || slot >= ids.length) return null;
  const old = ids[slot] ?? null;
  if (old === id) return null;
  if (kind === 'fish') {
    if (id !== null && !state.player.fishRecords?.[id]) return null;
    ids[slot] = id;
    return withShown(state, uid, ids);
  }
  if (id !== null && (!isShowableId(kind, id) || (state.player.materials[id as MaterialId] ?? 0) < 1)) return null;
  if (kind === 'tank' && id !== null && (old !== null || !FISH_SIZES.includes(size) || fishStock(state.player, id)[size] < 1)) return null;
  if (kind === 'tank' && id !== null && tankRoomFull(state.items, item.roomId)) return null;
  const materials: Partial<Record<MaterialId, number>> = {};
  const notFound: Partial<Record<MaterialId, number>> = {};
  if (old !== null && isMaterialId(old)) {
    materials[old] = (materials[old] ?? 0) + 1;
    notFound[old] = 1;
  }
  const sizes: ShownSizes = [...(item.shown?.fishSizes ?? [])];
  const came = old !== null && sizes[slot] ? { fishSizes: { [old]: sizes[slot] } } : {};
  if (id !== null) materials[id as MaterialId] = (materials[id as MaterialId] ?? 0) - 1;
  const where = kind === 'jewel' ? 'plinth' : kind === 'bug' ? 'jar' : kind === 'tank' ? 'tank' : 'shelf';
  const note = id === null ? `off the ${where}: ${old}` : old === null ? `on the ${where}: ${id}` : `${where} swap: ${old} -> ${id}`;
  const moved = applyChange(state, { reason: 'display', materials, notFound, ...came, note }, at);
  if (!moved) return null;
  ids[slot] = id;
  if (kind === 'tank' && id !== null) {
    sizes[slot] = size === 'medium' ? null : sizeCount(size);
    return withShown({ ...moved, player: tookSize(moved.player, state.player, id, size) }, uid, ids, sizes);
  }
  sizes[slot] = (id !== null && sizesGone(state.player, moved.player)?.[id]) || null;
  return withShown(moved, uid, ids, sizes);
}

/** Takes everything off one piece: its bag things go back (one 'display' entry). Null when the return is refused (never for materials). */
export function clearShown(state: GameState, uid: number, at: number): GameState | null {
  const item = state.items.find((i) => i.uid === uid);
  if (!item?.shown) return state;
  const back: Partial<Record<MaterialId, number>> = {};
  const fishSizes: Record<string, FishSizeCount> = {};
  if (holdsBagThings(showKindOf(item.typeId))) {
    item.shown.ids.forEach((id, i) => {
      if (id === null || !isMaterialId(id)) return;
      back[id] = (back[id] ?? 0) + 1;
      const sum = addSizes(fishSizes[id], item.shown!.fishSizes?.[i]);
      if (sum) fishSizes[id] = sum;
    });
  }
  let next = state;
  if (Object.keys(back).length > 0) {
    const r = applyChange(state, { reason: 'display', materials: back, notFound: back, fishSizes, note: 'showcase emptied' }, at);
    if (!r) return null;
    next = r;
  }
  return withShown(next, uid, []);
}

/** A showcase piece that is no longer in a room (picked up, moved to the bag by a room change) gives its things back to the bag first. */
export function returnOrphanShown(state: GameState, at: number): GameState {
  let next = state;
  for (const item of state.items) {
    if (item.roomId !== null || !item.shown) continue;
    next = clearShown(next, item.uid, at) ?? next;
  }
  return next;
}

/** What the plaque shows right now: the record of its species, read live. Null when it shows nothing. */
export interface PlaqueView {
  id: string;
  name: string;
  rank: Rank;
  cm: number;
  g: number;
  /** "45 cm, 1.5 kg" (no weight when the species has none). */
  line: string;
}

export function plaqueView(state: Pick<GameState, 'player'>, item: Pick<FurnitureItem, 'typeId' | 'shown'>): PlaqueView | null {
  const kind = showKindOf(item.typeId);
  if (kind === 'trophy') {
    const id = getFurnitureType(item.typeId).showFish!;
    // A save from before the records kept only the biggest length.
    const r = state.player.fishRecords?.[id];
    const cm = state.player.biggest?.[id] ?? 0;
    return plaqueOf(id, r && r.cm >= cm ? r : { cm, g: 0 });
  }
  if (kind !== 'fish') return null;
  const id = shownIds(item)[0];
  return id ? plaqueOf(id, state.player.fishRecords?.[id]) : null;
}

/** The plaque of one species from its record (cm, g); null for an unknown species or no record. */
export function plaqueOf(id: string, r: Pick<FishRecord, 'cm' | 'g'> | null | undefined): PlaqueView | null {
  const type = FISH_TYPES.find((f) => f.id === id);
  if (!r || !type || !Number.isFinite(r.cm) || r.cm <= 0) return null;
  const g = (Number.isFinite(r.g) && r.g > 0 ? r.g : 0) || fishWeightG(id, r.cm) || 0;
  return { id, name: type.name, rank: type.rank, cm: r.cm, g, line: `${r.cm} cm${g > 0 ? `, ${formatWeight(g)}` : ''}` };
}

/** How long a mounted fish is (cells): by its weight, longer with every centimetre (30 Dec: a heavy fish must really look bigger). */
export const trophyLength = (id: string, cm: number): number => fishDrawLength(id, cm, TROPHY_LENGTH);

/** The player's longest record (the heavier one on a tie, then by id): what 'Hang my biggest' hangs. Null without a record. */
export function biggestRecord(state: Pick<GameState, 'player'>): PlaqueView | null {
  let best: PlaqueView | null = null;
  for (const [id, r] of Object.entries(state.player.fishRecords ?? {})) {
    const v = plaqueOf(id, r);
    if (v && (!best || v.cm > best.cm || (v.cm === best.cm && (v.g > best.g || (v.g === best.g && v.id < best.id))))) best = v;
  }
  return best;
}

/** True when `id` may stand on a showcase of this kind (a bag material on a shelf, a jewel block on a plinth, a known species on a plaque). */
export function isShowableId(kind: ShowKind, id: string): boolean {
  // RB11: the Sevenfold may stand on the plinth too (isJewelBlock = the six + the Sevenfold).
  if (kind === 'jewel') return isJewelBlock(id) && isMaterialId(id);
  if (kind === 'bug') return isBugId(id);
  if (kind === 'trophy') return false;
  if (kind === 'tank') return FISH_TYPES.some((f) => f.id === id);
  return kind === 'items' ? isMaterialId(id) : FISH_TYPES.some((f) => f.id === id);
}

/** Every furniture type that shows fish swimming. */
const TANK_IDS: ReadonlySet<string> = new Set(FURNITURE_TYPES.filter((t) => t.show === 'tank').map((t) => t.id));
export const isTank = (typeId: string): boolean => TANK_IDS.has(typeId);

/** The fish YOU put in a tank, by slot order. Of a bag fish only its size class is known, so it is drawn at the middle of that class. */
export function chosenFish(item: Pick<FurnitureItem, 'typeId' | 'shown'>): (TankFish & { slot: number; sizeName: FishSize })[] {
  return shownIds(item).flatMap((id, slot) => {
    const type = id === null ? undefined : FISH_TYPES.find((f) => f.id === id);
    if (!type) return [];
    const sizeName = oneSize(item.shown?.fishSizes?.[slot] ?? undefined) ?? 'medium';
    const cm = sizeCm(type.id, sizeName);
    return [{ id: type.id, cm, rank: type.rank, size: sizeShare(type, cm), slot, sizeName }];
  });
}

/** The room shows no more fish of your own than this, so no more go in: a fish you put in is always seen. */
export const tankRoomFull = (items: readonly Pick<FurnitureItem, 'typeId' | 'roomId' | 'shown'>[], roomId: number | null): boolean =>
  items.reduce((n, i) => n + (i.roomId === roomId && isTank(i.typeId) ? chosenFish(i).length : 0), 0) >= AQUARIUM_ROOM_CHOSEN;

/**
 * What swims in every tank among the `items` of ONE room, by uid: your own choice where there is one, and in the other tanks your best catches by
 * themselves (as before 30 Dec: rarest first, `featured` in front when caught, shared out so that other tanks show other fish). Before the first catch two
 * perch swim. Own choices go before the drawing limit of a room.
 */
export function roomSwimmers(player: Partial<Pick<Player, 'fishRecords'>>, items: readonly Pick<FurnitureItem, 'uid' | 'typeId' | 'shown'>[], featured?: string): Map<number, TankFish[]> {
  const tanks = items.filter((i) => isTank(i.typeId)).sort((a, b) => a.uid - b.uid);
  const out = new Map<number, TankFish[]>();
  let drawn = 0;
  for (const t of tanks) {
    const own = chosenFish(t);
    if (own.length === 0) continue;
    const fish = own.slice(0, Math.max(0, AQUARIUM_ROOM_CHOSEN - drawn)).map(({ slot: _slot, sizeName: _size, ...f }) => f);
    drawn += fish.length;
    out.set(t.uid, fish);
  }
  const left = Math.max(0, AQUARIUM_ROOM_FISH - drawn);
  const auto = tanks.filter((t) => !out.has(t.uid)).slice(0, left);
  const best = tankFish(player.fishRecords, AQUARIUM_ROOM_FISH, featured);
  const shares = shareFish(best.length > 0 ? best : FIRST_FISH, auto.map((t) => showSlotsOf(t.typeId)), left);
  auto.forEach((t, i) => out.set(t.uid, shares[i]!));
  return out;
}

/**
 * SHOWCASES FOR VISITORS (19 Dec): what a VISITOR sees of a host's showcase piece (a visited room, shared/src/net/visitRoom.ts). The same
 * view as the host's, read only: no choices, `visit` true. `record` = the plaque species' record the host's room view carried. Null for a
 * piece that is not a showcase.
 */
export function visitShowcaseView(item: Pick<FurnitureItem, 'uid' | 'typeId' | 'shown'>, record?: Pick<FishRecord, 'cm' | 'g'> | null, swim: readonly TankFish[] = []): ShowcaseView | null {
  const kind = showKindOf(item.typeId);
  if (!kind) return null;
  if (kind === 'tank') return { uid: item.uid, typeId: item.typeId, kind, slots: [], plaque: null, choices: [], swim: [...swim], visit: true };
  const first = kind === 'trophy' ? getFurnitureType(item.typeId).showFish : shownIds(item)[0];
  const plaque = (kind === 'fish' || kind === 'trophy') && first ? plaqueOf(first, record) : null;
  if (kind === 'trophy') return { uid: item.uid, typeId: item.typeId, kind, slots: [], plaque, choices: [], visit: true };
  const slots = shownIds(item).map((id): ShownThing | null => {
    if (id === null || !isShowableId(kind, id)) return null;
    if (kind === 'fish') return plaque ? { id, name: plaque.name, rank: plaque.rank } : null;
    const m = getMaterialType(id as MaterialId);
    return { id, name: m.name, rank: m.rank };
  });
  return { uid: item.uid, typeId: item.typeId, kind, slots, plaque, choices: [], visit: true };
}

/** One choice in the showcase panel. */
export interface ShowChoice {
  id: string;
  name: string;
  rank: Rank;
  /** Bag count (items) or the record line (fish). */
  count?: number;
  line?: string;
  /** A fish for an aquarium: its size class (one choice per kind and size). */
  size?: FishSize;
}

/** What may go on a piece: bag things the player has (rarest first, then name), or the species with a record (heaviest first). */
export function showChoices(state: Pick<GameState, 'player'>, typeId: string): ShowChoice[] {
  const kind = showKindOf(typeId);
  const rankOrder: Record<Rank, number> = { legendary: 0, ultra_rare: 1, rare: 2, common: 3 };
  if (kind === 'items' || kind === 'jewel') {
    return (Object.entries(state.player.materials) as [MaterialId, number][])
      .filter(([id, n]) => n > 0 && isShowableId(kind, id))
      .map(([id, n]) => {
        const m = getMaterialType(id);
        return { id, name: m.name, rank: m.rank, count: n };
      })
      .sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank] || a.name.localeCompare(b.name));
  }
  if (kind === 'tank') {
    return FISH_TYPES.flatMap((f) => {
      const stock = fishStock(state.player, f.id);
      return [...FISH_SIZES].reverse().filter((size) => stock[size] > 0).map((size) => ({ id: f.id, name: f.name, rank: f.rank, count: stock[size], size, line: FISH_SIZE_NAMES[size] }));
    }).sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank]);
  }
  if (kind === 'fish') {
    const out: (ShowChoice & { g: number })[] = [];
    for (const f of FISH_TYPES) {
      const v = plaqueView(state, { typeId, shown: { ids: [f.id] } });
      if (v) out.push({ id: f.id, name: v.name, rank: v.rank, line: v.line, g: v.g });
    }
    return out.sort((a, b) => b.g - a.g).map(({ g: _g, ...c }) => c);
  }
  return [];
}

/** The display name of a thing on a curio shelf. */
export function shownName(id: string): string {
  return isMaterialId(id) ? getMaterialType(id).name : id;
}

/** True when a filled showcase piece stands in `roomId` within `cells` build cells of `at` (guest talk). */
export function showcaseNear(items: readonly FurnitureItem[], roomId: number, at: Point, cells: number): boolean {
  const reach = cells * BUILD_CELL;
  return items.some((i) => {
    if (i.roomId !== roomId || !i.shown || [null, 'tank'].includes(showKindOf(i.typeId)) || !isShowcaseFilled(i)) return false;
    const c = footprintCenter(i, i.typeId);
    return Math.hypot(c.x - at.x, c.y - at.y) <= reach;
  });
}

/** One filled slot as the panel and the room draw it. */
export interface ShownThing {
  id: string;
  name: string;
  rank: Rank;
  /** A fish in an aquarium: its size class. */
  size?: FishSize;
}

/** Everything the client needs about one placed showcase piece (GameAPI.getShowcase / setShown). */
export interface ShowcaseView {
  uid: number;
  typeId: string;
  kind: ShowKind;
  /** One entry per slot (null = empty). */
  slots: (ShownThing | null)[];
  /** What swims in this aquarium now (tank kind only): your own choice, else your best catches. */
  swim?: TankFish[];
  /** This room shows as many of your own fish as it can: none can go in until one comes out (tank kind only). */
  roomFull?: boolean;
  /** The plaque's live record (fish and trophy kind). */
  plaque: PlaqueView | null;
  /** Your longest record (fish kind, own room only): the 'Hang my biggest' button. */
  biggest?: PlaqueView | null;
  /** What may go on it now. */
  choices: ShowChoice[];
  /** True = someone else's piece seen on a visit: look only (visitShowcaseView). */
  visit?: boolean;
}

/** `featured` = the fish of the week, for the tanks that fill themselves. */
export function showcaseView(state: Pick<GameState, 'player' | 'items'>, uid: number, featured?: string): ShowcaseView | null {
  const item = state.items.find((i) => i.uid === uid);
  const kind = item ? showKindOf(item.typeId) : null;
  if (!item || !kind || item.roomId === null) return null;
  if (kind === 'tank') {
    const own = chosenFish(item);
    const slots = shownIds(item).map((_, i): ShownThing | null => {
      const f = own.find((o) => o.slot === i);
      return f ? { id: f.id, name: getMaterialType(f.id as MaterialId).name, rank: f.rank, size: f.sizeName } : null;
    });
    const swim = roomSwimmers(state.player, state.items.filter((i) => i.roomId === item.roomId), featured).get(uid) ?? [];
    return { uid, typeId: item.typeId, kind, slots, plaque: null, swim, ...(tankRoomFull(state.items, item.roomId) ? { roomFull: true } : {}), choices: showChoices(state, item.typeId) };
  }
  const plaque = plaqueView(state, item);
  if (kind === 'trophy') return { uid, typeId: item.typeId, kind, slots: [], plaque, choices: [] };
  const slots = shownIds(item).map((id): ShownThing | null => {
    if (id === null) return null;
    if (kind === 'fish') return plaque ? { id, name: plaque.name, rank: plaque.rank } : null;
    return isShowableId(kind, id) ? { id, name: getMaterialType(id as MaterialId).name, rank: getMaterialType(id as MaterialId).rank } : null;
  });
  return { uid, typeId: item.typeId, kind, slots, plaque, ...(kind === 'fish' ? { biggest: biggestRecord(state) } : {}), choices: showChoices(state, item.typeId) };
}
