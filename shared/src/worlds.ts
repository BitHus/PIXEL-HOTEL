// OWN WORLDS WITH A LOCK BLOCK (owner 23 Dec; vault spec 'Eigen werelden en wereldslot'). Beside the home land (GameState.realm, never
// changed here) a player has at most ONE WILD world to explore and up to WORLDS_KEPT_MAX KEPT ones. Seeking a new wild world replaces the
// old one: everything the player put there comes back to the bag in the same change. Placing the world lock in the wild world keeps it:
// it can be named and a new wild one may be sought. Searching pays nothing. Pure: time passed in, no rng (offers follow from the seed).
import { REALM_GEN_WORLD, WORLD_CHARS_MAX, WORLD_LOCK_GEMS, WORLD_LOCK_ID, WORLD_LOCK_SPARE_MAX, WORLD_OFFERS, WORLDS_ENABLED, WORLDS_KEPT_MAX, WORLD_NAME_MAX } from './config/worlds.ts';
import { cleanDisplayName } from './clothing.ts';
import type { GainList } from './gains.ts';
import type { GameState } from './gameState.ts';
import { addSizes } from './fishMarket.ts';
import { applyChange } from './ledger.ts';
import { isMaterialId } from './materials.ts';
import { publicNameAllowed } from './net/chatFilter.ts';
import { decodeChunk } from './realm/codec.ts';
import { WORLD_KINDS, type WorldKind } from './realm/gen4/config.ts';
import { worldKindOf } from './realm/gen4/world.ts';
import { realmPaletteFull, type RealmCell, type RealmGrid } from './realm/grid.ts';
import { isTerrainKind, realmBlockId } from './realm/kinds.ts';
import { realmPlaceProblem, realmReachBonus, writePlacedBlock, type RealmProblem } from './realm/place.ts';
import { pondBaseChunk } from './realm/pond.ts';
import { newRealm, type RealmState } from './realm/state.ts';
import { placeCellOf, type Face } from './realm/target.ts';
import { realmRegrowMs, realmTreeTrunkAt } from './realm/trees.ts';
import type { RealmBody } from './realm/walk.ts';
import { worldById, type OwnWorld, type WorldsState } from './realm/worldState.ts';
import type { FishSizeCount, MaterialId } from './types.ts';

export type WorldProblem =
  | RealmProblem
  | 'off' // WORLDS_ENABLED is off
  | 'run' // a dungeon or mine run is going
  | 'no_offer' // not one of the worlds on offer now
  | 'replace' // there is a wild world already: ask first, then seek with replace
  | 'no_world' // no such world
  | 'not_kept' // only a locked world has a name
  | 'bad_name' // not 1..16 letters, digits and spaces
  | 'blocked_name'; // the word filter

export type WorldItems = Partial<Record<MaterialId, number>>;

/** A world on the list. `id` 0 = the home land. */
export interface WorldCard {
  id: number;
  kind: WorldKind | 'home';
  /** The player's name for it, else its title. */
  title: string;
  name: string | null;
  /** 'home' = always yours, 'kept' = locked, 'wild' = replaced by the next one you seek. */
  status: 'home' | 'kept' | 'wild';
  foundAt: number | null;
  keptAt: number | null;
  /** The player is there now. */
  here: boolean;
  /** How full it is, 0..1 (1 = 'world_full'); the home land has no limit: 0. */
  full: number;
}

/** A world on offer: only its kind (for the silhouette) and a title, never what is in it. */
export interface WorldOffer {
  id: string;
  kind: WorldKind;
  title: string;
}

/** Everything the Worlds screen needs. */
export interface WorldsView {
  on: boolean;
  home: WorldCard;
  wild: WorldCard | null;
  kept: WorldCard[];
  keptMax: number;
  offers: WorldOffer[];
  /** What comes back to the bag when the wild world is replaced now (empty = nothing was put there). */
  returns: WorldItems;
  /** `spare` = locks in the bag; `problem` null = one may be bought now ('spare' has one already, 'kept_max' no world left to lock, 'gems'). */
  lock: { spare: number; price: number; problem: WorldLockProblem | null };
}

export type SeekResult = { kind: 'found'; world: WorldCard; returned: WorldItems } | { kind: 'refused'; problem: WorldProblem };
/** The answer to placing the lock; 'walk' as in RealmResult (walk the path, then ask again). */
export type LockResult =
  | { kind: 'locked'; world: WorldCard; cell: RealmCell; changed: { cx: number; cz: number }[]; gains: GainList }
  | { kind: 'walk'; path: RealmCell[] }
  | { kind: 'refused'; problem: RealmProblem };
export type NameResult = { ok: true; world: WorldCard } | { ok: false; problem: WorldProblem };

// ---------- offers ----------

const TITLE_WORDS: Readonly<Record<WorldKind, { first: readonly string[]; last: readonly string[] }>> = {
  island: { first: ['Gull', 'Salt', 'Shell', 'Far', 'Windy'], last: ['island', 'isle', 'shore'] },
  valley: { first: ['Willow', 'Quiet', 'Long', 'Clover', 'Honey'], last: ['valley', 'dale', 'river'] },
  marsh: { first: ['Misty', 'Reed', 'Frog', 'Moss', 'Lantern'], last: ['marsh', 'fen', 'mire'] },
  heights: { first: ['Grey', 'Eagle', 'Echo', 'High', 'Thunder'], last: ['crags', 'heights', 'peaks'] },
  dunes: { first: ['Amber', 'Palm', 'Sun', 'Whisper', 'Golden'], last: ['dunes', 'sands', 'oasis'] },
};

/** The title of a world without a name: from its seed ("Misty fen"). */
export function worldTitle(seed: number): string {
  const w = TITLE_WORDS[worldKindOf(seed)];
  const n = Math.floor((seed >>> 0) / WORLD_KINDS.length);
  return `${w.first[n % w.first.length]} ${w.last[Math.floor(n / w.first.length) % w.last.length]}`;
}

function mix(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x5bd1e995, 2654435761) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 374761393);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The seeds on offer now: WORLD_OFFERS different kinds, fixed until a world is sought (no rerolling). */
export function offerSeeds(state: Pick<GameState, 'realm' | 'worlds'>): { id: string; seed: number }[] {
  const n = WORLD_KINDS.length;
  const { sought } = state.worlds;
  const from = mix(state.realm.seed, sought, 99) % n;
  return Array.from({ length: WORLD_OFFERS }, (_, i) => {
    const base = mix(state.realm.seed, sought, i) % 0xfffffff0;
    return { id: `${sought}-${i}`, seed: base - (base % n) + ((from + i) % n) }; // worldKindOf = seed % n
  });
}

// ---------- what is in a world ----------

/** What a full world is measured by: everything that grows with building, digging and planting (no cracks, drops or finds). */
export const worldChars = (r: RealmState): number => JSON.stringify([r.chunks, r.palette, r.plants, r.trees, r.water, r.pouredAt, r.pondStock]).length;

/** True when a change must be refused because the world is full: past the limit AND bigger than it was (taking things away always goes). */
export function worldOverfull(before: RealmState, after: RealmState): boolean {
  if (after.gen !== REALM_GEN_WORLD) return false;
  if (after.chunks === before.chunks && after.plants === before.plants && after.trees === before.trees && after.water === before.water && after.pouredAt === before.pouredAt) return false;
  const n = worldChars(after);
  return n > WORLD_CHARS_MAX && n > worldChars(before);
}

/** Everything the player put in a world (or left lying): placed blocks, the seeds of its plants, saplings, stocked fish and drops. */
export function worldReturns(realm: RealmState): WorldItems {
  const out: Record<string, number> = {};
  const add = (id: string | null | undefined, n = 1): void => {
    if (id && n > 0 && isMaterialId(id)) out[id] = (out[id] ?? 0) + n;
  };
  const ids = realm.palette.map((kind) => (isTerrainKind(kind) ? null : realmBlockId(kind)));
  for (const [key, diff] of Object.entries(realm.chunks)) {
    const [cx, cz] = key.split(',').map(Number) as [number, number];
    const base = pondBaseChunk(realm.gen, realm.seed, realm.size, cx, cz);
    const cells = decodeChunk(diff, base, realm.palette.length);
    for (let i = 0; i < cells.length; i++) if (cells[i] !== base[i]) add(ids[cells[i]!]);
  }
  for (const p of Object.values(realm.plants)) {
    add(p.seed);
    add(p.with);
  }
  for (const t of Object.values(realm.trees ?? {})) if ('plantedAt' in t) add(`${t.kind}_sapling`);
  for (const fish of Object.values(realm.pondStock ?? {})) for (const f of fish) add(f);
  for (const d of realm.drops) add(d.item, d.qty);
  return out as WorldItems;
}

/** The sizes of the fish among worldReturns, in the pond or lying about. */
function worldFishSizes(realm: RealmState): Record<string, FishSizeCount> {
  const out: Record<string, FishSizeCount> = {};
  const add = (id: string, s: FishSizeCount | undefined): void => {
    const sum = addSizes(out[id], s);
    if (sum) out[id] = sum;
  };
  for (const [cell, fish] of Object.entries(realm.pondStock ?? {})) for (const f of fish) add(f, realm.pondSizes?.[`${cell}|${f}`]);
  for (const d of realm.drops) add(d.item, d.fishSizes);
  return out;
}

// ---------- the screen ----------

function cardOf(w: OwnWorld, here: number): WorldCard {
  const { seed } = w.realm;
  return {
    id: w.id, kind: worldKindOf(seed), title: w.name ?? worldTitle(seed), name: w.name ?? null, status: w.keptAt === undefined ? 'wild' : 'kept', foundAt: w.foundAt, keptAt: w.keptAt ?? null,
    here: here === w.id, full: Math.min(1, worldChars(w.realm) / WORLD_CHARS_MAX),
  };
}

/** The card of one world (null = no such world). */
export function worldCard(state: GameState, id: number, here = 0): WorldCard | null {
  if (id === 0) return { id: 0, kind: 'home', title: 'Your Land', name: null, status: 'home', foundAt: null, keptAt: null, here: here === 0, full: 0 };
  const w = worldById(state.worlds, id);
  return w ? cardOf(w, here) : null;
}

/** `here` = the world the player stands in (0 home, null = in none of them). `state` is never a lensed one. */
export function worldsView(state: GameState, here: number | null, on: boolean = WORLDS_ENABLED): WorldsView {
  const at = here ?? -1;
  const { wild, kept } = state.worlds;
  return {
    on,
    home: worldCard(state, 0, at)!,
    wild: wild && cardOf(wild, at),
    kept: kept.map((w) => cardOf(w, at)),
    keptMax: WORLDS_KEPT_MAX,
    offers: on ? offerSeeds(state).map((o) => ({ id: o.id, kind: worldKindOf(o.seed), title: worldTitle(o.seed) })) : [],
    returns: wild ? worldReturns(wild.realm) : {},
    lock: { spare: state.player.materials[WORLD_LOCK_ID as MaterialId] ?? 0, price: WORLD_LOCK_GEMS, problem: worldLockProblem(state, on) },
  };
}

// ---------- seek ----------

const refuse = <P extends WorldProblem>(problem: P): { ok: false; problem: P } => ({ ok: false, problem });

/** Finds the offered world. An existing wild world needs `replace`; what the player put there comes back in this same change. No gems, no xp. */
export function seekWorld(state: GameState, offerId: string, replace: boolean, at: number, on: boolean = WORLDS_ENABLED): { ok: true; state: GameState; world: OwnWorld; returned: WorldItems } | { ok: false; problem: WorldProblem } {
  if (!on) return refuse('off');
  const offer = offerSeeds(state).find((o) => o.id === offerId);
  if (!offer) return refuse('no_offer');
  const { worlds } = state;
  if (worlds.wild && !replace) return refuse('replace');
  let next = state;
  const returned = worlds.wild ? worldReturns(worlds.wild.realm) : {};
  if (Object.keys(returned).length > 0) {
    const back = applyChange(state, { reason: 'world_return', materials: returned, fishSizes: worldFishSizes(worlds.wild!.realm), note: `world ${worlds.wild!.id}` }, at);
    if (!back) return refuse('no_world'); // cannot happen (only gains): never throw a world away without its things
    next = back;
  }
  const world: OwnWorld = { id: worlds.nextId, realm: newRealm(offer.seed, undefined, REALM_GEN_WORLD), foundAt: at };
  const after: WorldsState = { ...worlds, wild: world, nextId: worlds.nextId + 1, sought: worlds.sought + 1 };
  return { ok: true, state: { ...next, worlds: after }, world, returned };
}

// ---------- the lock ----------

export type WorldLockProblem = 'off' | 'spare' | 'kept_max' | 'gems';

/** Why no lock may be bought now (null = it may). A lock on a curio shelf counts as a spare too. */
export function worldLockProblem(state: GameState, on: boolean = WORLDS_ENABLED): WorldLockProblem | null {
  if (!on) return 'off';
  const shown = state.items.reduce((n, i) => n + (i.shown?.ids.filter((id) => id === WORLD_LOCK_ID).length ?? 0), 0);
  if ((state.player.materials[WORLD_LOCK_ID as MaterialId] ?? 0) + shown >= WORLD_LOCK_SPARE_MAX) return 'spare';
  if (state.worlds.kept.length >= WORLDS_KEPT_MAX) return 'kept_max';
  return state.player.wallet.gems < WORLD_LOCK_GEMS ? 'gems' : null;
}

/** Buys ONE lock at the Chip & Chisel (ledger 'catalog', like every stall). */
export function buyWorldLock(state: GameState, at: number, on: boolean = WORLDS_ENABLED): GameState | null {
  if (worldLockProblem(state, on)) return null;
  return applyChange(state, { reason: 'catalog', gems: -WORLD_LOCK_GEMS, materials: { [WORLD_LOCK_ID]: 1 }, notFound: { [WORLD_LOCK_ID]: 1 }, note: `bought 1 ${WORLD_LOCK_ID}` }, at);
}

/** Why a lock has no use in the world the player stands in (`here` 0 = the home land), null = it may go down there. One rule for the ghost, the
 *  question before placing and lockWorld. */
export function lockHereProblem(v: { on: boolean; wild: { id: number } | null; kept: readonly unknown[]; keptMax: number }, here: number): 'off' | 'lock_home' | 'lock_there' | 'kept_max' | null {
  if (!v.on) return 'off';
  if (here === 0) return 'lock_home';
  if (v.wild?.id !== here) return 'lock_there';
  return v.kept.length >= v.keptMax ? 'kept_max' : null;
}

/**
 * Places the lock on a face of the WILD world a LENSED state looks at: the block stands there for good and the world is kept. The result is
 * still lensed (the API folds it back). `g` = that world's grid (the changed cell is written into it, as in placeRealmBlock).
 */
export function lockWorld(state: GameState, g: RealmGrid, face: Face, at: number, body: RealmBody | null, on: boolean = WORLDS_ENABLED): { ok: true; state: GameState; cell: RealmCell; id: number } | { ok: false; problem: RealmProblem } {
  const { wild, kept: had } = state.worlds;
  const no = lockHereProblem({ on, wild, kept: had, keptMax: WORLDS_KEPT_MAX }, state.lens?.id ?? 0);
  if (no) return refuse(no);
  if (!wild) return refuse('lock_there');
  if ((state.player.materials[WORLD_LOCK_ID as MaterialId] ?? 0) < 1) return refuse('empty');
  const cell = placeCellOf(face);
  const problem = realmPlaceProblem(state.realm, g, cell, body, realmReachBonus(state.player));
  if (problem) return refuse(problem);
  if (realmTreeTrunkAt(state.realm, g, cell, at, realmRegrowMs(state))) return refuse('tree');
  if (realmPaletteFull(g, WORLD_LOCK_ID)) return refuse('palette_full'); // before the lock is paid
  const paid = applyChange(state, { reason: 'world_lock', materials: { [WORLD_LOCK_ID]: -1 }, note: `world ${wild.id}` }, at);
  if (!paid) return refuse('empty');
  const kept: OwnWorld = { ...wild, keptAt: at, lock: cell };
  return { ok: true, state: { ...paid, realm: writePlacedBlock(state.realm, g, cell, WORLD_LOCK_ID), worlds: { ...state.worlds, wild: null, kept: [...state.worlds.kept, kept] } }, cell, id: wild.id };
}

// ---------- the name ----------

/** Names a kept world: the display name's rules (WORLD_NAME_MAX letters, digits and spaces) and the word filter. */
export function nameWorld(state: GameState, id: number, name: string, on: boolean = WORLDS_ENABLED): { ok: true; state: GameState } | { ok: false; problem: WorldProblem } {
  if (!on) return refuse('off');
  const world = worldById(state.worlds, id);
  if (!world) return refuse('no_world');
  if (world.keptAt === undefined) return refuse('not_kept');
  const clean = cleanDisplayName(name);
  if (!clean || clean.length > WORLD_NAME_MAX) return refuse('bad_name');
  if (!publicNameAllowed(clean, WORLD_NAME_MAX)) return refuse('blocked_name');
  return { ok: true, state: { ...state, worlds: { ...state.worlds, kept: state.worlds.kept.map((w) => (w.id === id ? { ...w, name: clean } : w)) } } };
}
