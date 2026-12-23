// COMING HOME (23 Dec; vault 'Vergelijking per spelmoment' change 1): the frog greets a player who was away and shows at most
// HOMECOMING_MAX_TILES pictures of what is ready NOW, each a way to it. Pure and read only: nothing is paid, counted or lost; no streak, no
// word about what was missed. The card is client three/game/welcomeBack3d.ts; it all comes with GameAPI.getAwaySummary (awaySummary.ts).
import { COMMISSION_SLOTS, HOMECOMING_LONG_MS, HOMECOMING_MAX_TILES } from './config.ts';
import { commissionsOpen } from './commissions.ts';
import { isRipe } from './farm.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { dayInfo } from './questBoard.ts';
import { RENOWN_RANKS, renownRankOf } from './renown.ts';
import type { Plant, RoomKind } from './room.ts';
import { seedProduct } from './seeds.ts';
import type { LedgerReason, MaterialId } from './types.ts';

export type ReadyKind = 'gift' | 'brewing' | 'land' | 'cooking' | 'farm' | 'commissions';

/** One thing that waits for the player: a picture, a name, a word of state, and where it stands. */
export interface ReadyThing {
  kind: ReadyKind;
  /** The picture's item; null = the kind's own icon. */
  item: MaterialId | null;
  name: string;
  state: string;
  count: number;
  /** brewing / cooking: the barrel or stove to walk to. */
  uid?: number;
  /** land: the keys of the ripe plants (realmKey). */
  cells?: string[];
  /** farm: the room the plants stand in (an old farm room, the cellar's dark bed). */
  room?: RoomKind;
}

/** What most of these plants grow (the first of the biggest group), for the picture. */
function mainProduct(plants: readonly Plant[]): MaterialId {
  const n = new Map<MaterialId, number>();
  for (const p of plants) {
    const id = seedProduct(p.with ?? p.seed);
    n.set(id, (n.get(id) ?? 0) + 1);
  }
  return [...n].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Everything that is ready now, most wanted first (not capped: homecomingTiles does that when it knows about gifts). */
export function readyThings(state: GameState, lastSeenMs: number, nowMs: number, tzOffsetMin = 0): ReadyThing[] {
  const out: ReadyThing[] = [];
  const t = state.tavern;

  const brews = t.brews.filter((b) => b.readyAt <= nowMs);
  if (brews[0]) {
    const n = brews.length;
    out.push({ kind: 'brewing', item: brews[0].drink, name: getMaterialType(brews[0].drink).name, state: n === 1 ? 'Ready' : `${n} barrels`, count: n, uid: brews[0].barrelUid });
  }

  const land = Object.entries(state.realm?.plants ?? {}).filter(([, p]) => isRipe(p, nowMs));
  if (land.length > 0) out.push({ kind: 'land', item: mainProduct(land.map(([, p]) => p)), name: 'Your land', state: `${land.length} ripe`, count: land.length, cells: land.map(([k]) => k) });

  const cooks = t.cooks.filter((c) => c.readyAt <= nowMs);
  if (cooks[0]) {
    const n = cooks.reduce((a, c) => a + c.qty + (c.bonus ?? 0), 0);
    out.push({ kind: 'cooking', item: cooks[0].food, name: cooks.every((c) => c.food === cooks[0]!.food) ? getMaterialType(cooks[0].food).name : 'Dishes', state: `${n} warm`, count: n, uid: cooks[0].stoveUid });
  }

  const beds = state.rooms.map((r) => ({ kind: r.kind, ripe: Object.values(r.plants ?? {}).filter((p) => isRipe(p, nowMs)) })).filter((b) => b.ripe.length > 0);
  if (beds[0]) {
    const { kind, ripe } = beds[0];
    out.push({ kind: 'farm', item: mainProduct(ripe), name: kind === 'cellar' ? 'Cellar bed' : 'Your farm', state: `${ripe.length} ripe`, count: ripe.length, room: kind });
  }

  if (commissionsOpen(t.renown) && dayInfo(lastSeenMs, tzOffsetMin).key !== dayInfo(nowMs, tzOffsetMin).key) {
    out.push({ kind: 'commissions', item: null, name: 'Requests', state: 'New', count: COMMISSION_SLOTS });
  }
  return out;
}

/** The tiles on the card: a gift from someone first, then what is ready, at most HOMECOMING_MAX_TILES. */
export function homecomingTiles(ready: readonly ReadyThing[], gifts = 0): ReadyThing[] {
  const gift: ReadyThing[] = gifts > 0 ? [{ kind: 'gift', item: null, name: gifts === 1 ? 'A gift' : 'Gifts', state: gifts === 1 ? 'For you' : `${gifts} for you`, count: gifts }] : [];
  return [...gift, ...ready].slice(0, HOMECOMING_MAX_TILES);
}

/** The frog's hello. `hour` = the player's own clock (0..23). */
export function homecomingHello(name: string, hour: number, gapMs: number, tiles: number): string {
  const who = name.trim();
  const to = who ? `, ${who}` : '';
  if (gapMs >= HOMECOMING_LONG_MS) return `There you are${to}! Come in, come in.`;
  const part = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
  return `${part}${to}! ${tiles === 0 ? 'The hearth is warm.' : tiles === 1 ? 'Look, this is ready.' : 'All this is ready.'}`;
}

/** What the last thing you did was, by ledger reason (reasons that say nothing about it are left out). */
const LAST_DID: Partial<Record<LedgerReason, string>> = {
  sale: 'serving guests at your bar', tavern: 'serving guests at your bar', tavern_order: 'serving guests at your bar', tap: 'filling your taps',
  stash: 'filling the food counter', brew: 'brewing at the barrel', cook: 'cooking in the kitchen', cask_fill: 'filling casks in the cellar', cask_collect: 'tasting casks in the cellar',
  fish: 'fishing by the water', chop: 'chopping wood', plant: 'planting seeds', harvest: 'picking your crops', splice: 'splicing seeds',
  mine_bank: 'digging in the mine', dungeon_bank: 'fighting in the crypt', smelt: 'working at the forge', forge: 'working at the forge', craft: 'making things in the Workshop',
  block_place: 'building with blocks', block_break: 'building with blocks', commission: 'filling a request from the board',
};

/** After a long time away: two short lines about where you were (what you did last, how your tavern stands). */
export function whereYouWere(state: GameState, lastSeenMs: number): string[] {
  const lines: string[] = [];
  for (let i = state.ledger.length - 1; i >= 0; i--) {
    const e = state.ledger[i]!;
    const did = e.at <= lastSeenMs ? LAST_DID[e.reason] : undefined;
    if (!did) continue;
    lines.push(`Last time you were ${did}.`);
    break;
  }
  const at = renownRankOf(state.tavern.renown);
  const now = RENOWN_RANKS.find((r) => r.rank === at);
  const next = RENOWN_RANKS.find((r) => r.rank === at + 1);
  const toGo = next ? ` Next: ${next.name}.` : '';
  lines.push(`${now ? `Your tavern: ${now.name}.` : 'Your tavern is just starting.'}${toGo}`);
  return lines;
}
