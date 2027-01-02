// POUCHES AND CHESTS IN THE BAG (SAVE 95, owner 1 Jan 2027: what the mine, the crypt and the water give goes into the bag and the player opens it
// whenever they like). Finding one puts it CLOSED in Player.closedFinds: its tier, its luck (`roll`, a seed) and the first-ever gift are fixed then, so
// loading the save again changes nothing. Opening takes it out and pays its contents (surpriseGrant.ts) in ONE ledger change: never twice, never lost.
// They cannot be sold, traded or given away, and they never run out of time. Not here: the event chest (opened where it stands), the tavern's gifts
// (switched off). The crypt's floor chests and the mine's lantern chests are closed finds too, with their contents already inside (plainChests.ts). Pure: rng and time come in.

import { GEMS_GAIN_ID } from './config.ts';
import { SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import type { DungeonRun } from './dungeon/run.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { isMaterialId } from './materials.ts';
import { isMoney, PLAIN_CHESTS, plainChest, type PlainChestId } from './plainChests.ts';
import { seededRng } from './rng.ts';
import { isSeen } from './seen.ts';
import { type RunEnd, sourceExtraRoll, SURPRISE_SOURCES, type SurpriseCarrier, type SurpriseLoot, type SurpriseSource, type SurpriseSourceId } from './surprise.ts';
import { firstSurprisePending, payOpening, type GrantedSurprise } from './surpriseGrant.ts';
import type { ClosedFind, MaterialId, Rng } from './types.ts';

const sourceOf = (id: string): SurpriseSource | undefined => SURPRISE_SOURCES.find((s) => s.id === id);
const FURNITURE_IDS: ReadonlySet<string> = new Set(FURNITURE_TYPES.map((t) => t.id));
/** Far above any chest: a larger number is damage. */
const MAX_LINE = 9_999;
/** What a plain chest can pay. A damaged save can hold lines that are no thing of this game or no count: those are left out. */
const readable = (loot: unknown): { item: string; qty: number }[] =>
  (Array.isArray(loot) ? loot : []).filter(
    (l) => typeof l?.item === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= MAX_LINE && (isMoney(l.item) || isMaterialId(l.item) || FURNITURE_IDS.has(l.item)),
  );
/** A chest with at least one readable line opens and pays those; with only damage in it, it is ignored. */
const readableChest = (f: ClosedFind): boolean => Array.isArray(f.loot) && (f.loot.length === 0 || readable(f.loot).length > 0);
/** False for a find out of a newer build or with only damage in it: it stays in the save, closed and out of sight. */
const known = (f: ClosedFind): boolean => (SURPRISE_TIERS as readonly string[]).includes(f.tier) && (plainChest(f.source) ? readableChest(f) : sourceOf(f.source) !== undefined);

/** An opened closed find as the client shows it: a container of the ladder, or a plain chest. */
export type OpenedFind = Omit<GrantedSurprise, 'source'> & { source: ClosedFind['source'] };

/** Pays a plain chest what it has held since it was taken, and takes it out of the bag, in one ledger change. Null = refused. */
function openPlain(state: GameState, f: ClosedFind, at: number): { state: GameState; opened: OpenedFind } | null {
  const materials: Partial<Record<MaterialId, number>> = {};
  const addFurniture: string[] = [];
  const loot: SurpriseLoot[] = [];
  let gems = 0;
  for (const l of readable(f.loot)) {
    if (isMoney(l.item)) gems += l.qty;
    else if (isMaterialId(l.item)) materials[l.item] = (materials[l.item] ?? 0) + l.qty;
    else for (let i = 0; i < l.qty; i++) addFurniture.push(l.item);
    loot.push({ item: isMoney(l.item) ? GEMS_GAIN_ID : l.item, qty: l.qty, kind: isMoney(l.item) || isMaterialId(l.item) ? 'floor' : 'decor' });
  }
  const paid = applyChange(state, { reason: 'pickup', gems, materials, addFurniture, removeFinds: [f.id], note: `opened ${f.source}` }, at);
  const seenBefore = loot.map((l) => l.item).filter((id) => id === GEMS_GAIN_ID || isSeen(state.player.seen, id));
  return paid && { state: paid, opened: { source: f.source, tier: f.tier, first: false, loot, seenBefore, ownedBefore: [] } };
}

/** Puts one closed container in the bag (ledger 'pickup'). `first` only counts while the player never had one of its mode. */
export function bagFind(state: GameState, s: { source: SurpriseSourceId; tier: SurpriseTier; first?: boolean; extra?: boolean }, rng: Rng, at: number): { state: GameState; find: ClosedFind } {
  const first = s.first === true && firstSurprisePending(state.player, sourceOf(s.source)!.mode);
  const next = applyChange(
    state,
    {
      reason: 'pickup',
      addFinds: [{ source: s.source, tier: s.tier, roll: first ? 0 : Math.floor(rng() * 2 ** 32) >>> 0, ...(first ? { first: true as const } : {}), ...(s.extra ? { extra: true as const } : {}) }],
      note: `found ${s.source} ${s.tier}`,
    },
    at,
  )!;
  return { state: next, find: next.player.closedFinds!.at(-1)! };
}

/** Opens closed finds from the bag, in this order. An id that is not there (opened already) or that the crypt run going on still holds is skipped. */
export function openFinds(state: GameState, ids: readonly number[], at: number): { state: GameState; opened: OpenedFind[] } {
  let s = state;
  const opened: OpenedFind[] = [];
  for (const id of ids) {
    const f = s.player.closedFinds?.find((x) => x.id === id);
    if (!f || !known(f) || state.run?.heldFinds?.includes(id)) continue;
    const g = plainChest(f.source)
      ? openPlain(s, f, at)
      : payOpening(s, { source: f.source as SurpriseSourceId, tier: f.tier, first: f.first === true, extraFloorRoll: f.extra === true }, seededRng(f.roll), at, id);
    if (!g) continue;
    s = g.state;
    opened.push(g.opened);
  }
  return { state: s, opened };
}

/** True when a closed find really opens now: it is tried, so nothing that cannot be opened ever shuts the crypt door. */
export function hasFindsToOpen({ player, run }: Pick<GameState, 'player' | 'run'>): boolean {
  const trial = { player, run, items: [], ledger: [], nextUid: 1 } as unknown as GameState; // all that paying a find reads
  return (player.closedFinds ?? []).some((f) => openFinds(trial, [f.id], 0).opened.length > 0);
}

/** The crypt run holds what it just put in the bag: an Abandon leaves it behind. The mine has no Abandon: its finds are yours at once. */
export const holdFinds = (run: DungeonRun, finds: readonly ClosedFind[]): DungeonRun =>
  run.place === 'crypt' && finds.length > 0 ? { ...run, heldFinds: [...(run.heldFinds ?? []), ...finds.map((f) => f.id)] } : run;

/** Equal closed finds as one thing in the bag: same source and tier, and the same contents (the first ever, one roll more). */
export interface FindStack {
  /** 'find:mine_pouch:gold', with ':first', ':extra' or ':spore'. */
  key: string;
  carrier: SurpriseCarrier;
  /** Its container on the surprise ladder, or null: `plain` says which plain chest it is. */
  source: SurpriseSource | null;
  plain?: PlainChestId;
  spore?: true;
  tier: SurpriseTier;
  first: boolean;
  extra: boolean;
  /** 'Gold mine pouch'. */
  name: string;
  /** Oldest first. */
  ids: number[];
}

/** The bag's stacks: the best tier first, then the order they were found. */
export function findStacks(finds: readonly ClosedFind[] | undefined): FindStack[] {
  const out = new Map<string, FindStack>();
  for (const f of finds ?? []) {
    if (!known(f)) continue;
    const plain = plainChest(f.source);
    const source = plain ? null : sourceOf(f.source)!;
    const more = f.extra === true && !(source && sourceExtraRoll(source.id)); // the mine chest always has it: no word for it
    const key = `find:${f.source}:${f.tier}${f.first ? ':first' : ''}${more ? ':extra' : ''}${f.spore ? ':spore' : ''}`;
    const had = out.get(key);
    if (had) had.ids.push(f.id);
    else {
      const base = plain?.name ?? `${f.tier.charAt(0).toUpperCase()}${f.tier.slice(1)} ${(source!.book?.name ?? source!.carrier).toLowerCase()}`;
      out.set(key, {
        key,
        carrier: source?.carrier ?? 'chest',
        source,
        ...(plain ? { plain: f.source as PlainChestId } : {}),
        ...(f.spore ? { spore: true as const } : {}),
        tier: f.tier,
        first: f.first === true,
        extra: f.extra === true,
        name: `${base}${f.first ? ' (your first)' : more ? ' (extra full)' : f.spore ? ' (glowing)' : ''}`,
        ids: [f.id],
      });
    }
  }
  return [...out.values()].sort((a, b) => SURPRISE_TIERS.indexOf(b.tier) - SURPRISE_TIERS.indexOf(a.tier));
}

/** A closed pouch or chest a run just gave; x, y = where it lay (world px), `left` = its floor is gone. */
export interface RunFind extends ClosedFind {
  depth: number;
  x: number;
  y: number;
  left?: true;
  /** The crypt chest (dungeon/runChest.ts): how the run ended. */
  end?: RunEnd;
}

/** Bags every pouch and chest the last step picked up (its 'pouch_open' and 'chest_found' events), in order. No such event = the same state and no rng drawn. */
export function bagRunFinds(state: GameState, run: Pick<DungeonRun, 'events' | 'floor'>, rng: Rng, at: number): { state: GameState; finds: RunFind[] } {
  const finds: RunFind[] = [];
  let s = state;
  for (const e of run.events) {
    if (e.t === 'chest_found') {
      const find = { source: e.chest, tier: PLAIN_CHESTS[e.chest].tier, roll: 0, loot: e.loot, ...(e.extra ? { extra: e.extra } : {}), ...(e.spore ? { spore: e.spore } : {}) };
      s = applyChange(s, { reason: 'pickup', addFinds: [find], note: `found ${e.chest}` }, at)!;
      finds.push({ ...s.player.closedFinds!.at(-1)!, depth: run.floor, x: e.x, y: e.y });
    }
    if (e.t !== 'pouch_open') continue;
    const source = e.chest ? 'mine_chest' : 'mine_pouch'; // R21-CHEST-1c: the vault's chest rolls one floor roll more
    const g = bagFind(s, { source, tier: e.tier, first: e.first === true, extra: sourceExtraRoll(source) }, rng, at);
    s = g.state;
    // Swept on the way down: it came from the floor above.
    const swept = run.events.some((x) => x.t === 'stairs') && e.left === true;
    finds.push({ ...g.find, depth: run.floor - (swept ? 1 : 0), x: e.x, y: e.y, ...(e.left ? { left: true as const } : {}) });
  }
  return { state: s, finds };
}
