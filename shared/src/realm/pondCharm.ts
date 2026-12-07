// WG8b POND CHARM (docs/PLAN-WORLD-GAMEPLAY.md 3.4, GA5): what a pond you made on your land gives the tavern. Pure, no rng, no clock.
//  - GARDEN VIEW: a made pond (placed water, columns joined side to side) of POND_CHARM_MIN_SURFACE+ surface columns within POND_CHARM_DOOR_R
//    columns of the tavern door gives tavern appeal POND_CHARM_VIEW, +1 per POND_CHARM_KINDS_PER stocked kinds in it, +1 with a plant on the
//    bank (stands in for lilies and reeds), +1 with a pier or bridge (a placed wood-family block over the water or at its edge); at most
//    POND_CHARM_MAX, inside the appeal cap. Natural water (the W6 pond, rivers, the sea) never counts: the view is something you built.
//  - POND RENOWN, once each (Player.seen 'pondcharm:<id>', renown only, never gems or gold): the first made pond that fishes, the first
//    stocked kind, a pond holding POND_RENOWN_KINDS kinds, a record fish caught in your own pond.
// The tavern step asks gardenAppeal(realm) every tick: it is cached on a cheap signature of the parts it reads (one entry).
import { getBlockType } from '../blockTypes.ts';
import { POND_CHARM_BANK, POND_CHARM_DOOR_R, POND_CHARM_KINDS_PER, POND_CHARM_MAX, POND_CHARM_MIN_SURFACE, POND_CHARM_PIER, POND_CHARM_VIEW, POND_RENOWN, POND_RENOWN_KINDS } from '../config/pondCharm.ts';
import { REALM_CHUNK } from '../config/realm.ts';
import type { GameState } from '../gameState.ts';
import { addRenown } from '../renown.ts';
import { addSeen } from '../seen.ts';
import type { SeenMap } from '../types.ts';
import { chunkKey, decodeChunk } from './codec.ts';
import { isTerrainKind, realmBlockId } from './kinds.ts';
import { tavernPlot } from './plots.ts';
import { pondBaseChunk } from './pond.ts';
import type { RealmState } from './state.ts';

/** One made pond: its surface columns "x,z" with the top water level of each. */
export interface MadePond {
  cols: Map<string, number>;
}

/** The made ponds of a realm: placed water grouped by column, columns joined side to side (4 neighbours). */
export function madePonds(realm: Pick<RealmState, 'water'>): MadePond[] {
  const top = new Map<string, number>();
  for (const k of realm.water ?? []) {
    const p = k.split(',').map(Number);
    if (p.length !== 3 || !p.every(Number.isInteger)) continue;
    const ck = `${p[0]},${p[2]}`;
    top.set(ck, Math.max(top.get(ck) ?? -Infinity, p[1]!));
  }
  const out: MadePond[] = [];
  const done = new Set<string>();
  for (const start of [...top.keys()].sort()) {
    if (done.has(start)) continue;
    const cols = new Map<string, number>();
    const todo = [start];
    done.add(start);
    while (todo.length > 0) {
      const ck = todo.pop()!;
      cols.set(ck, top.get(ck)!);
      const [x, z] = ck.split(',').map(Number) as [number, number];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nk = `${x + dx},${z + dz}`;
        if (top.has(nk) && !done.has(nk)) {
          done.add(nk);
          todo.push(nk);
        }
      }
    }
    out.push({ cols });
  }
  return out;
}

/** The kind of a realm cell (null = air, water, out of range): `(x, y, z) => kind`. */
export type KindAt = (x: number, y: number, z: number) => string | null;

/** A kind reader over a saved realm that decodes only the chunks it is asked about (the base terrain with the W6 pond plus the diff). */
export function realmKindReader(realm: Pick<RealmState, 'gen' | 'seed' | 'size' | 'palette' | 'chunks'>): KindAt {
  const C = REALM_CHUNK;
  const cache = new Map<string, Uint8Array | null>();
  return (x, y, z) => {
    if (y < 0) return null;
    const cx = Math.floor(x / C);
    const cz = Math.floor(z / C);
    const key = chunkKey(cx, cz);
    let cells = cache.get(key);
    if (cells === undefined) {
      try {
        const base = pondBaseChunk(realm.gen, realm.seed, realm.size, cx, cz);
        const diff = realm.chunks[key];
        cells = diff === undefined ? base : decodeChunk(diff, base, realm.palette.length);
      } catch {
        cells = null;
      }
      cache.set(key, cells);
    }
    if (!cells) return null;
    const i = (y * C + (z - cz * C)) * C + (x - cx * C);
    if (i < 0 || i >= cells.length) return null;
    return realm.palette[cells[i]!] ?? null;
  };
}

/** True for a PLACED wood-family block (planks, stairs of wood, thatch ...): a pier or a bridge piece. Seeded terrain never counts. */
export function isPierKind(kind: string | null): boolean {
  if (!kind || isTerrainKind(kind)) return false;
  const id = realmBlockId(kind);
  return id !== null && getBlockType(id).family === 'wood';
}

/** What the garden view gives now (the Room panel line and the Pond panel line). */
export interface PondCharm {
  /** Tavern appeal from the garden view, 0..POND_CHARM_MAX. */
  appeal: number;
  /** The surface columns of the pond that counts (0 = no made pond near the door). */
  surface: number;
  /** Stocked kinds in that pond. */
  kinds: number;
  bank: boolean;
  pier: boolean;
  /** The biggest made pond near the door is too small: its surface (0 = none near). */
  nearSurface: number;
}

const NONE: PondCharm = { appeal: 0, surface: 0, kinds: 0, bank: false, pier: false, nearSurface: 0 };

/** The garden view of a realm (pure). `kindAt` reads blocks for the pier check (absent = no pier counted). */
export function pondCharm(realm: Pick<RealmState, 'water' | 'pondStock' | 'plants' | 'gen' | 'seed' | 'size'>, kindAt?: KindAt): PondCharm {
  if (!realm.water || realm.water.length === 0) return NONE;
  const door = tavernPlot({ gen: realm.gen, seed: realm.seed, size: realm.size }).door;
  const nearDoor = (ck: string): boolean => {
    const [x, z] = ck.split(',').map(Number) as [number, number];
    return Math.max(Math.abs(x - door.x), Math.abs(z - door.z)) <= POND_CHARM_DOOR_R;
  };
  let best: PondCharm = NONE;
  let nearSurface = 0;
  for (const pond of madePonds(realm)) {
    if (![...pond.cols.keys()].some(nearDoor)) continue;
    nearSurface = Math.max(nearSurface, pond.cols.size);
    if (pond.cols.size < POND_CHARM_MIN_SURFACE) continue;
    const kinds = new Set<string>();
    for (const [k, list] of Object.entries(realm.pondStock ?? {})) {
      const p = k.split(',');
      if (pond.cols.has(`${p[0]},${p[2]}`)) for (const f of list) kinds.add(f);
    }
    const bank = Object.keys(realm.plants ?? {}).some((k) => {
      const p = k.split(',').map(Number);
      if (pond.cols.has(`${p[0]},${p[2]}`)) return false;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (pond.cols.has(`${p[0]! + dx},${p[2]! + dz}`)) return true;
      return false;
    });
    let pier = false;
    if (kindAt) {
      outer: for (const [ck, y] of pond.cols) {
        const [x, z] = ck.split(',').map(Number) as [number, number];
        if (isPierKind(kindAt(x, y + 1, z))) {
          pier = true;
          break;
        }
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (pond.cols.has(`${x + dx},${z + dz}`)) continue;
          if (isPierKind(kindAt(x + dx, y, z + dz)) || isPierKind(kindAt(x + dx, y + 1, z + dz))) {
            pier = true;
            break outer;
          }
        }
      }
    }
    const raw = POND_CHARM_VIEW + Math.floor(kinds.size / POND_CHARM_KINDS_PER) + (bank ? POND_CHARM_BANK : 0) + (pier ? POND_CHARM_PIER : 0);
    const appeal = Math.min(POND_CHARM_MAX, raw);
    if (appeal > best.appeal) best = { appeal, surface: pond.cols.size, kinds: kinds.size, bank, pier, nearSurface: 0 };
  }
  return { ...best, nearSurface };
}

let memo: { sig: string; charm: PondCharm } | null = null;

/** pondCharm with the realm's own blocks read for the pier (cached on the water, stock, plants and terrain diff: one entry). */
export function pondCharmOf(realm: RealmState | undefined): PondCharm {
  if (!realm || !realm.water || realm.water.length === 0) return NONE;
  // Only the chunks round the water matter for the pier (a column and its neighbours).
  const near = new Set<string>();
  for (const k of realm.water) {
    const p = k.split(',').map(Number);
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) near.add(chunkKey(Math.floor((p[0]! + dx) / REALM_CHUNK), Math.floor((p[2]! + dz) / REALM_CHUNK)));
  }
  const diffs = [...near].sort().map((k) => `${k}=${realm.chunks[k] ?? ''}`);
  const sig = `${realm.gen}|${realm.seed}|${realm.size}|${realm.water.join(';')}|${JSON.stringify(realm.pondStock ?? {})}|${Object.keys(realm.plants ?? {}).join(';')}|${realm.palette.length}|${diffs.join('/')}`;
  if (memo?.sig === sig) return memo.charm;
  const charm = pondCharm(realm, realmKindReader(realm));
  memo = { sig, charm };
  return charm;
}

/** The tavern appeal of the garden view (0 without a realm or a made pond near the door). */
export const gardenAppeal = (realm: RealmState | undefined): number => pondCharmOf(realm).appeal;

/** The one line the Room / Pond panel shows, e.g. "Garden view: +4 appeal (pond 20, 2 kinds, a pier)" or what is missing. */
export function pondCharmLine(c: PondCharm): string {
  if (c.appeal > 0) {
    const bits = [`pond ${c.surface}`, ...(c.kinds > 0 ? [`${c.kinds} ${c.kinds === 1 ? 'kind' : 'kinds'} stocked`] : []), ...(c.bank ? ['plants on the bank'] : []), ...(c.pier ? ['a pier'] : [])];
    return `Garden view: +${c.appeal} appeal (${bits.join(', ')})`;
  }
  if (c.nearSurface > 0) return `Garden view: your pond by the door needs ${POND_CHARM_MIN_SURFACE} water columns (now ${c.nearSurface}).`;
  return `Garden view: make a pond of ${POND_CHARM_MIN_SURFACE}+ water near the tavern door for appeal.`;
}

// ---------- POND RENOWN (once each) ----------

export type PondRenownId = keyof typeof POND_RENOWN;

/** The Player.seen key of a pond renown already given. */
export const pondRenownKey = (id: PondRenownId): string => `pondcharm:${id}`;

/** What just happened at a pond (the API passes the facts it knows). */
export interface PondFacts {
  /** A made pond now fishes (a pour). */
  madePondFishes?: boolean;
  /** Kinds now stocked in the pond a fish just went into (a release). */
  stockedKinds?: number;
  /** A new record fish (or the first of a species) came out of a made pond. */
  homeRecord?: boolean;
}

/** The renown one-offs these facts earn that were not given yet (data order). */
export function pondRenownDue(seen: SeenMap, f: PondFacts): PondRenownId[] {
  const due: PondRenownId[] = [];
  if (f.madePondFishes) due.push('first_pond');
  if ((f.stockedKinds ?? 0) >= 1) due.push('first_stock');
  if ((f.stockedKinds ?? 0) >= POND_RENOWN_KINDS) due.push('five_kinds');
  if (f.homeRecord) due.push('home_record');
  return due.filter((id) => seen[pondRenownKey(id)] === undefined);
}

/** What a pond renown gave (the toast). */
export interface PondRenownGain {
  ids: PondRenownId[];
  renown: number;
  text: string;
}

const RENOWN_WORDS: Record<PondRenownId, string> = {
  first_pond: 'Your first pond',
  first_stock: 'First fish stocked',
  five_kinds: 'A pond of five kinds',
  home_record: 'A record from your own pond',
};

/** Gives the due one-offs: renown on the tavern + the seen marks. Same state and null when nothing is due. */
export function awardPondRenown(state: GameState, f: PondFacts, at: number): { state: GameState; gain: PondRenownGain | null } {
  const ids = pondRenownDue(state.player.seen, f);
  if (ids.length === 0) return { state, gain: null };
  let seen = state.player.seen;
  for (const id of ids) seen = addSeen(seen, pondRenownKey(id), 1, at);
  const renown = ids.reduce((a, id) => a + POND_RENOWN[id], 0);
  const next: GameState = { ...state, player: { ...state.player, seen }, tavern: addRenown(state.tavern, renown) };
  return { state: next, gain: { ids, renown, text: `${ids.map((id) => RENOWN_WORDS[id]).join(', ')}: +${renown} renown` } };
}

/** Every pond renown one-off together (the EC3 one-off list: renown only). */
export const pondRenownTotal = (): number => Object.values(POND_RENOWN).reduce((a, n) => a + n, 0);
