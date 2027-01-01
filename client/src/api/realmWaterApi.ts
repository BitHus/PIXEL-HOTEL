// LocalGameAPI helpers: WATER IN THE REALM (WG4 bucket + WG5 fishing any water; shared/src/realm/water.ts + waterFish.ts). Kept apart from
// realmApi.ts (the block realm) the WG1 way: the grid cache, the body and walkCloser come from realmApi. A cast here starts the lake's
// FishSession (h.fish), so fishStep / fishStop / bankCatchResult (lakesideApi.ts) run it; realm water pays NO gems (REALM_WATER_GEMS 0).
// WA4: every cast carries the water's CONDITIONS (conditionsOf: the biome of its banks, the sky's weather, the local hour), so the place,
// weather and night fish bite there and then; the cast's water view carries the hint line.

import {
  applyChange,
  awardPondRenown,
  baitFitsRanks,
  baitOk,
  baitPool,
  baitPull,
  fishBonusesOf,
  waterTierOf,
  bucketOf,
  castBlocks,
  castBodyNear,
  castLanding,
  changedChunks,
  factsOf,
  fillBucket,
  findRealmPath,
  fishable,
  fishRecastReady,
  newBodySession,
  parseRealmKey,
  REALM_WATER_CAST_FAR,
  REALM_WATER_CAST_WALK,
  placeCellOf,
  pondStockView,
  stockedIn,
  stockFish,
  unstockFish,
  pourBucket,
  standCell,
  waterBodyAt,
  waterBodyView,
  waterCastSpots,
  waterTopAt,
  getCell,
  localDayKey,
  localHourOf,
  R_WATER,
  realmRegrowMs,
  realmTrees,
  seasonLookAt,
  skyAt,
  waterBiomeOf,
  castFishChest,
  type FishConditions,
  type Face,
  type FishBait,
  type FishSession,
  type MaterialId,
  type RealmCell,
  type RealmGrid,
  type PondStockView,
  type StockedPond,
  type RealmFishResult,
  type RealmStockResult,
  type WaterBody,
  type RealmWaterResult,
  type WaterBodyView,
  toolProblem,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { lifeFlags } from './lifeFlags.ts';
import { realmApi } from './realmApi.ts';

/** Whether the running cast went into a MADE body ("caught at home"); session only, never saved. */
const homeCast = new WeakMap<LocalGameAPI, boolean>();

/** A water body as the client sees it: with its stocked kinds (WG8). */
const cellIsWater = (g: RealmGrid, key: string): boolean => {
  const c = parseRealmKey(key);
  return c !== null && getCell(g, c.x, c.y, c.z) === R_WATER;
};

const viewOf = (h: LocalGameAPI, body: WaterBody, cond?: FishConditions): WaterBodyView => waterBodyView(body, stockedIn(h.land.realm, body), cond);

/**
 * WA4: the conditions of a cast into `body` now: the biome of its banks (standing trees count; Midwinter makes soil banks snowy), the
 * weather of the LW7 sky clock (clear while the sky clock is off: no rain is shown then) and the local hour of this device.
 */
function conditionsOf(h: LocalGameAPI, g: RealmGrid, body: WaterBody): FishConditions {
  const now = h.now();
  const tz = -new Date(now).getTimezoneOffset();
  const hour = localHourOf(now, tz);
  const winter = seasonLookAt(now, h.seasonForce) !== null;
  const trees = realmTrees(h.land.realm, g, now, realmRegrowMs(h.land)).filter((t) => t.stage === 'grown' || t.stage === 'young');
  const weather = lifeFlags().sky ? skyAt(hour, localDayKey(now, tz), g.seed, { season: winter ? 'midwinter' : null }).weather : 'clear';
  return { biome: waterBiomeOf(g, body.surface, trees, winter), weather, hour };
}

export const realmWaterApi = {
  /** The pour cell of a face: the cell it looks into; on water, the air cell over that column's top water. */
  pourCell(h: LocalGameAPI, face: Face): RealmCell {
    const g = realmApi.grid(h);
    const into = placeCellOf(face);
    const top = getCell(g, face.x, face.y, face.z) === R_WATER ? waterTopAt(g, face) : getCell(g, into.x, into.y, into.z) === R_WATER ? waterTopAt(g, into) : null;
    return top ? { x: top.x, y: top.y + 1, z: top.z } : into;
  },

  async realmFill(h: LocalGameAPI, cell: RealmCell): Promise<RealmWaterResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const g = realmApi.grid(h);
    const res = fillBucket(h.land, g, cell, realmApi.body(h), h.now());
    if (!res.ok) {
      if (res.problem === 'reach') {
        const r = realmApi.walkCloser(h, waterTopAt(g, cell) ?? cell);
        return r.kind === 'walk' ? r : { kind: 'refused', problem: 'reach' };
      }
      return { kind: 'refused', problem: res.problem };
    }
    realmApi.commitRealm(h, res.state);
    return { kind: 'filled', cell: res.cell, natural: res.natural, bucket: bucketOf(h.land).water, changed: res.natural ? [] : changedChunks(res.cell), ...(res.ok && res.puddle ? { puddle: true as const } : {}) };
  },

  async realmBucket(h: LocalGameAPI, face: Face): Promise<RealmWaterResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const g = realmApi.grid(h);
    const cell = realmWaterApi.pourCell(h, face);
    const res = pourBucket(h.land, g, cell, realmApi.body(h), h.now());
    if (!res.ok) {
      if (res.problem === 'reach') {
        const r = realmApi.walkCloser(h, cell);
        return r.kind === 'walk' ? r : { kind: 'refused', problem: 'reach' };
      }
      return { kind: 'refused', problem: res.problem };
    }
    if (realmApi.tooFull(h, res.state)) return { kind: 'refused', problem: 'world_full' };
    realmApi.commitRealm(h, res.state);
    const body = waterBodyAt(h.land.realm, g, res.cell);
    // WG8b: the first made pond that fishes earns its renown once.
    const won = body && !body.natural && fishable(body) ? awardPondRenown(h.land, { madePondFishes: true }, h.now()) : null;
    if (won?.gain) h.commit(won.state);
    return { kind: 'poured', cell: res.cell, bucket: bucketOf(h.land).water, changed: changedChunks(res.cell), body: viewOf(h, body!), ...(won?.gain ? { renown: won.gain } : {}) };
  },

  async getRealmBucket(h: LocalGameAPI): Promise<{ owned: boolean; water: number }> {
    return bucketOf(h.land);
  },

  async getRealmWater(h: LocalGameAPI, cell: RealmCell): Promise<WaterBodyView | null> {
    const g = realmApi.grid(h);
    const top = waterTopAt(g, cell);
    const body = top ? waterBodyAt(h.land.realm, g, top) : null;
    return body ? viewOf(h, body) : null;
  },

  /** A session for a cast from where the avatar stands (null when no fishable body is in cast reach). Sets the "caught at home" flag. */
  sessionHere(h: LocalGameAPI, bait?: FishBait): FishSession | null {
    const g = realmApi.grid(h);
    const body = castBodyNear(h.land.realm, g, realmApi.body(h));
    if (!body || !fishable(body)) return null;
    return realmWaterApi.bodySession(h, body, bait);
  },

  /** A cast session into `body`; with GP3-9 bait only that family at rare or better, and the dish is used up (ledger) only when the session exists. */
  bodySession(h: LocalGameAPI, body: WaterBody, bait?: FishBait): FishSession | null {
    if (bait && !baitOk(bait.dish, bait.family)) return null;
    // BAIT 4 DEC: water too small for any bait fish (a small pond bites commons only) casts without bait and the dish stays in the bag
    // (before: the baited roll found no catch of an allowed rank and the cast threw).
    const tier = waterTierOf(factsOf(body));
    if (bait && tier && !baitFitsRanks(bait.family, tier.ranks)) bait = undefined;
    const cond = conditionsOf(h, realmApi.grid(h), body);
    const s = newBodySession({ ...factsOf(body), region: body.region }, h.rng, h.land.player.gear, fishBonusesOf(h.land), stockedIn(h.land.realm, body), bait ? baitPool(bait.family) : undefined, cond, baitPull(bait?.dish));
    if (!s) return null;
    if (bait) {
      const paid = applyChange(h.land, { reason: 'fish', materials: { [bait.dish]: -1 } as Partial<Record<MaterialId, number>>, note: `bait ${bait.dish}` }, h.now());
      if (!paid) return null;
      h.commit(paid);
    }
    homeCast.set(h, !body.natural);
    return castFishChest(s, h.fishChestMemo.realm, 'realm', h.land.player.seen, h.rng); // SURPRISE LADDER V5 (fishChest.ts)
  },

  /** True when the running (or just finished) cast went into a made body. */
  castHome(h: LocalGameAPI): boolean {
    return homeCast.get(h) === true;
  },

  async realmFish(h: LocalGameAPI, cell: RealmCell, bait?: FishBait): Promise<RealmFishResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    if (toolProblem(h.land.player, 'rod')) return { kind: 'refused', problem: 'no_rod' }; // TOOLS 21 DEC (toolNeed.ts)
    const g = realmApi.grid(h);
    const top = waterTopAt(g, cell);
    const body = top ? waterBodyAt(h.land.realm, g, top) : null;
    if (!top || !body) return { kind: 'refused', problem: 'no_water' };
    if (!fishable(body)) return { kind: 'refused', problem: 'too_small' };
    const here = castBodyNear(h.land.realm, g, realmApi.body(h));
    const from = standCell(g, realmApi.body(h));
    const spots = new Set(waterCastSpots(g, body).map((c) => `${c.x},${c.y},${c.z}`));
    // 25 Dec WHERE YOU TAP: a bank the line reaches the tapped water from comes first; at the water already, only when it is near.
    // The open sea is bigger than one flood (capped): far out it is still the water you stand at.
    const atWater = here !== null && (here.cells.has(`${top.x},${top.y},${top.z}`) || (here.capped && body.capped));
    const reaches = castBlocks(from, top) <= REALM_WATER_CAST_FAR;
    const nearer = atWater && reaches ? null : findRealmPath(g, from, (c) => castBlocks(c, top) <= REALM_WATER_CAST_FAR && spots.has(`${c.x},${c.y},${c.z}`), top, true);
    const walkNearer = nearer !== null && nearer.reached && nearer.path.length > 1 && (!atWater || nearer.path.length - 1 <= REALM_WATER_CAST_WALK);
    if (atWater && !walkNearer) {
      const bobber = castLanding(here, from, top);
      if (h.fish && h.fish.phase !== 'done') return { kind: 'cast', session: structuredClone(h.fish), water: viewOf(h, here, conditionsOf(h, g, here)), bobber };
      if (!fishRecastReady(h.fishEarlyAt, h.now())) return { kind: 'refused', problem: 'cooldown' };
      const s = realmWaterApi.bodySession(h, here, bait);
      if (!s) return { kind: 'refused', problem: bait ? 'cooldown' : 'too_small' };
      h.fish = s;
      return { kind: 'cast', session: structuredClone(s), water: viewOf(h, here, conditionsOf(h, g, here)), bobber };
    }
    // Walk to the bank cell nearest the tapped water (by path), then the client asks again on arrival.
    if (spots.size === 0) return { kind: 'refused', problem: 'reach' };
    const res = walkNearer ? nearer : findRealmPath(g, from, (c) => spots.has(`${c.x},${c.y},${c.z}`), top, true);
    if (!res.reached || res.path.length === 0) return { kind: 'refused', problem: 'reach' };
    realmApi.arrive(h, res.path);
    return { kind: 'walk', path: res.path };
  },

  /** WG8: the panel's view of the pond in cast reach (null = none). */
  async getPondStock(h: LocalGameAPI): Promise<PondStockView | null> {
    if (!h.inRealm) return null;
    const g = realmApi.grid(h);
    const body = castBodyNear(h.land.realm, g, realmApi.body(h));
    if (!body) return null; // Show the missing squares even before the first fish can live here.
    return pondStockView(h.land, body, (k) => cellIsWater(g, k));
  },

  /** WG8: every pond that holds stocked fish: surface columns + kinds (one entry per body; adrift entries have no pond and are left out). */
  async getStockedPonds(h: LocalGameAPI): Promise<StockedPond[]> {
    const stock = h.land.realm.pondStock;
    if (!stock || Object.keys(stock).length === 0) return [];
    const g = realmApi.grid(h);
    const out: StockedPond[] = [];
    const seen = new Set<string>();
    for (const key of Object.keys(stock)) {
      const c = parseRealmKey(key);
      if (!c || seen.has(key) || !cellIsWater(g, key)) continue;
      const body = waterBodyAt(h.land.realm, g, c);
      if (!body) continue;
      for (const k of body.cells) seen.add(k);
      out.push({ columns: body.surface.map((s) => ({ ...s })), kinds: stockedIn(h.land.realm, body) });
    }
    return out;
  },

  /** WG8: one bag fish into the pond in reach (the panel stands at the bank: no walking here). */
  async realmStock(h: LocalGameAPI, fish: string): Promise<RealmStockResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const g = realmApi.grid(h);
    const body = castBodyNear(h.land.realm, g, realmApi.body(h));
    if (!body) return { kind: 'refused', problem: 'no_water' };
    const res = stockFish(h.land, body, fish, h.now());
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    // WG8b: the first stocked kind and a pond of POND_RENOWN_KINDS kinds earn their renown once.
    const won = awardPondRenown(res.state, { stockedKinds: res.kinds.length }, h.now());
    realmApi.commitRealm(h, won.state);
    return { kind: 'ok', fish, stocked: true, view: pondStockView(h.land, body, (k) => cellIsWater(g, k)), ...(won.gain ? { renown: won.gain } : {}) };
  },

  async realmUnstock(h: LocalGameAPI, fish: string, adrift = false): Promise<RealmStockResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const g = realmApi.grid(h);
    const body = castBodyNear(h.land.realm, g, realmApi.body(h));
    if (!adrift && !body) return { kind: 'refused', problem: 'no_water' };
    const res = unstockFish(h.land, adrift ? null : body, fish, h.now(), (k) => cellIsWater(g, k));
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    realmApi.commitRealm(h, res.state);
    return { kind: 'ok', fish, stocked: false, view: body ? pondStockView(h.land, body, (k) => cellIsWater(g, k)) : null };
  },
};
