// POUCHES AND CHESTS IN THE BAG (SAVE 95, owner 1 Jan 2027: what the mine, the crypt and the water give goes into the bag and the player opens it
// whenever they like). Finding one puts it CLOSED in Player.closedFinds: its tier, its luck (`roll`, a seed) and the first-ever gift are fixed then, so
// loading the save again changes nothing. Opening takes it out and pays its contents (surpriseGrant.ts) in ONE ledger change: never twice, never lost.
// They cannot be sold, traded or given away, and they never run out of time. Not here: the event chest (opened where it stands), the tavern's gifts
// (switched off) and the crypt's ordinary floor chests (loot of the run itself, at risk until you are out). Pure: rng and time come in.

import { SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import type { DungeonRun } from './dungeon/run.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { seededRng } from './rng.ts';
import { type RunEnd, sourceExtraRoll, SURPRISE_SOURCES, type SurpriseSource, type SurpriseSourceId } from './surprise.ts';
import { firstSurprisePending, payOpening, type GrantedSurprise } from './surpriseGrant.ts';
import type { ClosedFind, Rng } from './types.ts';

const sourceOf = (id: string): SurpriseSource | undefined => SURPRISE_SOURCES.find((s) => s.id === id);
/** False for a find out of a newer build: it stays in the bag, closed. */
const known = (f: ClosedFind): boolean => sourceOf(f.source) !== undefined && (SURPRISE_TIERS as readonly string[]).includes(f.tier);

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

/** Opens closed finds from the bag, in this order. An id that is not there (opened already) is skipped: nothing is paid for it. */
export function openFinds(state: GameState, ids: readonly number[], at: number): { state: GameState; opened: GrantedSurprise[] } {
  let s = state;
  const opened: GrantedSurprise[] = [];
  for (const id of ids) {
    const f = s.player.closedFinds?.find((x) => x.id === id);
    if (!f || !known(f)) continue;
    const g = payOpening(s, { source: f.source, tier: f.tier, first: f.first === true, extraFloorRoll: f.extra === true }, seededRng(f.roll), at, id);
    if (!g) continue;
    s = g.state;
    opened.push(g.opened);
  }
  return { state: s, opened };
}

/** Equal closed finds as one thing in the bag: same source and tier, and the same contents (the first ever, one roll more). */
export interface FindStack {
  /** 'find:mine_pouch:gold', with ':first' or ':extra'. */
  key: string;
  source: SurpriseSource;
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
    const source = sourceOf(f.source)!;
    const more = f.extra === true && !sourceExtraRoll(f.source); // the mine chest always has it: no word for it
    const key = `find:${f.source}:${f.tier}${f.first ? ':first' : ''}${more ? ':extra' : ''}`;
    const had = out.get(key);
    if (had) had.ids.push(f.id);
    else {
      const name = `${f.tier.charAt(0).toUpperCase()}${f.tier.slice(1)} ${(source.book?.name ?? source.carrier).toLowerCase()}${f.first ? ' (your first)' : more ? ' (extra full)' : ''}`;
      out.set(key, { key, source, tier: f.tier, first: f.first === true, extra: f.extra === true, name, ids: [f.id] });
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

/** Bags every pouch and mine chest the last step picked up (its 'pouch_open' events), in order. No such event = the same state and no rng drawn. */
export function bagRunFinds(state: GameState, run: Pick<DungeonRun, 'events' | 'floor'>, rng: Rng, at: number): { state: GameState; finds: RunFind[] } {
  const finds: RunFind[] = [];
  let s = state;
  for (const e of run.events) {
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
