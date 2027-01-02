// LocalGameAPI helpers: THE BLOCK REALM (B1 S2, docs/PLAN-REALM-B1.md 3; the blocksFarmApi pattern). The class keeps the decoded grid as a
// cache (realmGrid, re-decoded when the saved realm's chunks object changes: a load, an import, a new game) and the avatar's body
// (realmBody, session only). The punch cooldown (lastBlockHitAt) is shared with the rooms. A 'reach' answer walks toward a stand cell in reach.

import { mergeGains, takeDropsAlong,
  REALM_MAX_DROP,
  feetCell,
  waterRealmPlant,
  ownsWateringCan,
  undoRealmLine,
  type UndoCell,
  type RealmChunkList,
  REALM_MOVE_SPEED,
  REALM_STAND_SLACK,
  TREE_HITS,
  ROOM_DROPS_ENABLED,
  changedChunks,
  chopRealmTree,
  decodeRealm,
  growGrass,
  REALM_GRASS_MS,
  discoverLandmarks,
  SHOWPIECES_ON_OWN_LAND,
  discoverLanterns,
  visitMushroomRing,
  LANTERN_HUNT_COUNT,
  lanternLine,
  lanternSpots,
  lanternsFound,
  findRealmPath,
  findSpawn,
  naturalLand,
  addGraniteVeins,
  needsGraniteVeins,
  standable,
  kindOf,
  lensWorld,
  otherCropsOf,
  bonusesOf,
  cropPlusOf,
  worldById,
  worldOverfull,
  REALM_GEN_WORLD,
  WORLD_LOCK_ID,
  fits,
  gainsSince,
  sweepHitRealm,
  toolKitOf,
  kitInHand,
  handOf,
  treeHitsNeeded,
  hitRealmGiant,
  hitRealmPlant,
  mixHarvest,
  inRealmReach,
  inside,
  isSaplingId,
  placeCellOf,
  placeRealmBlock,
  plantRealmSeed,
  plantRealmRow,
  hoeRowLength,
  plantRealmTree,
  parseRealmKey,
  realmGiantAt,
  realmKey,
  realmReachBonus,
  realmRegrowMs,
  realmTreeAt,
  realmTreeTrunkCells,
  withEntrances,
  unlocked,
  realmTrees,
  setRealmTrunks,
  settle,
  spliceRealmSeed,
  standCell,
  stepRealmDrops,
  type Face,
  type GameState,
  type RealmBody,
  type RealmCell,
  type RealmDropsView,
  type RealmGrid,
  type RealmResult,
  type RealmTreeView,
  type RealmView,
  type SeedId,
  clothingCount,
  ownedClothing,
} from '@pixel-hotel/shared';
import { eventsApi } from './eventsApi.ts';
import { takeLineIn } from './fishLine.ts';
import { stagingOn } from './stageFlag.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { worldsApi } from './worldsApi.ts';

const sameCell = (a: RealmCell, b: RealmCell): boolean => a.x === b.x && a.y === b.y && a.z === b.z;
const middle = (c: RealmCell): RealmBody => ({ x: c.x + 0.5, y: c.y, z: c.z + 0.5 });

type Land = GameState['realm'];
type Landing = { land: Land; g: RealmGrid; spawn: RealmCell };

function landing(land: Land, g: RealmGrid): Landing {
  const saved = land.spawn;
  const spawn = !saved || ((land.gen === 2 || land.gen === REALM_GEN_WORLD) && !standable(g, saved.x, saved.y, saved.z)) ? findSpawn(g) : saved;
  return { land: saved === spawn ? land : { ...land, spawn }, g, spawn };
}

// A first visit changes the terrain. Preload the same mesh and standing spot without writing the save.
const previews = new WeakMap<Land, Landing>();
function firstLanding({ realm, player }: GameState): Landing | undefined {
  const opened = player.seen['land:open-coast'];
  if (realm.gen !== 2 || (opened && !needsGraniteVeins(realm))) return;
  let preview = previews.get(realm);
  if (!preview) {
    const land = addGraniteVeins(opened ? realm : naturalLand(realm));
    preview = landing(land, decodeRealm(land));
    previews.set(realm, preview);
  }
  return preview;
}

/** Leaving a land: what you broke or harvested and still lies there comes along (roomDrops.ts takeDropsAlong). */
function bringDrops(h: LocalGameAPI): void {
  const next = takeDropsAlong(h.land, 'realm', h.now());
  if (next !== h.land) h.bankGains(next);
}

export const realmApi = {
  /** The decoded grid of the saved realm (decoded again only when its chunks changed outside the realm rules). */
  grid(h: LocalGameAPI): RealmGrid {
    if (!h.realmGrid || h.realmGridChunks !== h.land.realm.chunks) {
      h.realmGrid = decodeRealm(h.land.realm);
      h.realmGridChunks = h.land.realm.chunks;
    }
    return h.realmGrid;
  },

  /** WG2: the grid with the trees' trunk cells set as solid for the walk (shared walk.ts setRealmTrunks), worked out now. */
  walkGrid(h: LocalGameAPI): RealmGrid {
    const g = realmApi.grid(h);
    // The garden fence is solid too (landEntrance.ts).
    return setRealmTrunks(g, withEntrances(realmTreeTrunkCells(h.land.realm, g, h.now(), realmRegrowMs(h.land)), g));
  },

  /** The avatar's body: where it stands now, else on the spawn (worked out, not saved, when the realm was never entered). */
  body(h: LocalGameAPI): RealmBody {
    if (h.realmBody) return h.realmBody;
    const g = realmApi.grid(h);
    return middle(h.land.realm.spawn ?? findSpawn(g));
  },

  view(h: LocalGameAPI): RealmView {
    return { realm: h.land.realm, body: realmApi.body(h), at: h.now(), worldId: h.worldId, otherCrops: otherCropsOf(h.land), cropPlus: cropPlusOf(bonusesOf(h.state.player)) };
  },

  /** The land the avatar stands on (outside: home); `worldId` = that land as it would be entered now. Never writes. */
  async getRealm(h: LocalGameAPI, worldId = h.worldId): Promise<RealmView> {
    if (worldId === h.worldId && worldId !== 0) return realmApi.view(h);
    const other = worldId === 0 ? null : lensWorld(h.state, worldId);
    if (other) {
      const l = landing(other.realm, decodeRealm(other.realm));
      return { realm: l.land, body: settle(l.g, middle(l.spawn)), at: h.now(), worldId, otherCrops: otherCropsOf(other), cropPlus: cropPlusOf(bonusesOf(h.state.player)) };
    }
    const preview = firstLanding(h.state);
    if (preview) return { realm: preview.land, body: settle(preview.g, middle(preview.spawn)), at: h.now(), worldId: 0, otherCrops: otherCropsOf(h.state), cropPlus: cropPlusOf(bonusesOf(h.state.player)) };
    if (h.worldId === 0) return realmApi.view(h);
    const home = landing(h.state.realm, decodeRealm(h.state.realm));
    return { realm: h.state.realm, body: settle(home.g, middle(home.spawn)), at: h.now(), worldId: 0, otherCrops: otherCropsOf(h.state), cropPlus: cropPlusOf(bonusesOf(h.state.player)) };
  },

  async enterRealm(h: LocalGameAPI, worldId = 0): Promise<RealmView | null> {
    if (h.state.run !== null) return null;
    if (worldId !== 0 && (!h.worldsOn() || !worldById(h.state.worlds, worldId))) return null;
    h.dropServe();
    takeLineIn(h); // the line belongs to the water it is in: before the land changes
    if (worldId !== h.worldId) {
      if (h.inRealm) bringDrops(h);
      h.worldId = worldId;
      h.realmGrid = null;
      h.giantHits = null;
    }
    const { realm, player } = h.land;
    const preview = worldId === 0 ? firstLanding(h.state) : undefined;
    const { land, g, spawn } = preview ?? landing(realm, realmApi.grid(h));
    if (preview || spawn !== realm.spawn) {
      const seen = preview && !player.seen['land:open-coast'] ? { ...player.seen, 'land:open-coast': { count: 1, firstSeenAt: h.now() } } : player.seen;
      h.commit({ ...h.land, player: { ...player, seen }, realm: land });
      if (preview) previews.delete(realm);
      h.realmGrid = g;
      h.realmGridChunks = h.land.realm.chunks;
    }
    h.inRealm = true;
    h.realmBody = settle(g, middle(spawn));
    h.realmPath = [];
    h.realmStandAt = h.now();
    realmApi.stepGrass(h, h.realmStandAt);
    return realmApi.view(h);
  },

  async leaveRealm(h: LocalGameAPI): Promise<boolean> {
    const was = h.inRealm;
    if (was) {
      takeLineIn(h);
      bringDrops(h);
    }
    h.inRealm = false;
    worldsApi.leaveWorld(h);
    return was;
  },

  async realmStand(h: LocalGameAPI, b: RealmBody): Promise<RealmBody> {
    const cur = realmApi.body(h);
    if (!h.inRealm || ![b.x, b.y, b.z].every(Number.isFinite) || !Number.isInteger(b.y)) return cur;
    const g = realmApi.walkGrid(h);
    const next = settle(g, b);
    const now = h.now();
    const maxD = (REALM_MOVE_SPEED * Math.max(0, now - h.realmStandAt)) / 1000 + REALM_STAND_SLACK;
    const ok =
      inside(g, Math.floor(next.x), Math.max(0, next.y), Math.floor(next.z)) &&
      fits(g, next.x, next.z, next.y) &&
      // A tap-walk puts the body at its end at once; a new tap on the way reports where the doll really is: any cell of that path.
      (h.realmPath.some((c) => c.x === Math.floor(next.x) && c.z === Math.floor(next.z) && c.y === next.y) ||
        (Math.hypot(next.x - cur.x, next.z - cur.z) <= maxD && Math.abs(next.y - cur.y) <= maxD + REALM_MAX_DROP));
    if (!ok) return cur;
    h.realmBody = next;
    h.realmStandAt = now;
    return next;
  },

  async realmWalk(h: LocalGameAPI, to: RealmCell): Promise<{ path: RealmCell[]; reached: boolean } | null> {
    if (!h.inRealm) return null;
    const g = realmApi.walkGrid(h);
    const from = standCell(g, realmApi.body(h));
    const res = findRealmPath(g, from, (c) => sameCell(c, to), to, true);
    if (res.path.length === 0) return null;
    realmApi.arrive(h, res.path);
    return res;
  },

  /** The body is at the end of a walk path (local play trusts the client's walk; the stick reports go on from there). */
  arrive(h: LocalGameAPI, path: readonly RealmCell[]): void {
    h.realmBody = middle(path[path.length - 1]!);
    h.realmPath = path;
    h.realmStandAt = h.now();
  },

  /** Out of reach: walk to the nearest stand cell from which `target` is in reach (not into its column). */
  walkCloser(h: LocalGameAPI, target: RealmCell): Extract<RealmResult, { kind: 'walk' | 'refused' }> {
    const g = realmApi.walkGrid(h);
    const bonus = realmReachBonus(h.land.player);
    const from = standCell(g, realmApi.body(h));
    const res = findRealmPath(g, from, (c) => inRealmReach(c, target, bonus) && !(c.x === target.x && c.z === target.z), target, true);
    if (!res.reached || res.path.length === 0) return { kind: 'refused', problem: 'reach' };
    realmApi.arrive(h, res.path);
    return { kind: 'walk', path: res.path };
  },

  /** Saves a realm change; the grid cache stays (the rules wrote into it). */
  commitRealm(h: LocalGameAPI, next: GameState): void {
    // Persist the source change and reward together, even if the tab dies mid-flight.
    const before = h.land;
    if (next.realm.drops !== before.realm.drops || next.ledger !== before.ledger && gainsSince(before, next).length) h.commit(next);
    else h.commitSoon(next);
    h.realmGridChunks = h.land.realm.chunks;
  },

  /** OWN WORLDS: true = `next` would make this world bigger than the save can keep; the grid the rule wrote into is thrown away. */
  tooFull(h: LocalGameAPI, next: GameState): boolean {
    if (!worldOverfull(h.land.realm, next.realm)) return false;
    h.realmGrid = null;
    return true;
  },

  ground(h: LocalGameAPI): boolean {
    return h.roomDrops ?? ROOM_DROPS_ENABLED;
  },

  async realmUndoLine(h: LocalGameAPI, cells: readonly UndoCell[], blockId: string): Promise<{ returned: number; changed: RealmChunkList } | null> {
    if (!h.inRealm) return null;
    const res = undoRealmLine(h.land, realmApi.grid(h), cells, blockId, h.now());
    if (res.returned === 0) return null;
    realmApi.commitRealm(h, res.state);
    return { returned: res.returned, changed: res.changed };
  },

  async realmPlace(h: LocalGameAPI, face: Face, blockId: string, facing?: number): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    if (blockId === WORLD_LOCK_ID) {
      const lock = await worldsApi.lockWorld(h, face);
      return lock.kind === 'locked' ? { kind: 'placed', cell: lock.cell, changed: lock.changed, gains: lock.gains } : lock;
    }
    const g = realmApi.grid(h);
    const res = placeRealmBlock(h.land, g, face, blockId, h.now(), realmApi.body(h), facing);
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, placeCellOf(face)) : { kind: 'refused', problem: res.problem };
    if (realmApi.tooFull(h, res.state)) return { kind: 'refused', problem: 'world_full' };
    const gains = gainsSince(h.land, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'placed', cell: res.cell, changed: changedChunks(res.cell), gains };
  },

  async realmHit(h: LocalGameAPI, cell: RealmCell, quick = false, sweep = true): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const body = realmApi.body(h);
    const giant = h.land.realm.plants[realmKey(cell)] ? realmGiantAt(h.land.realm.plants, realmKey(cell), now) : null;
    if (giant) {
      // FV9: a ripe giant takes GIANT_HITS punches (the count lives here, like lastBlockHitAt), then bursts as one harvest.
      const gk = realmKey(giant.centre);
      const before = h.giantHits?.key === gk ? h.giantHits.hits : 0;
      const res = hitRealmGiant(h.land, giant, cell, now, h.lastBlockHitAt, before, h.rng, body, realmApi.ground(h));
      if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, cell) : { kind: 'refused', problem: res.problem };
      h.lastBlockHitAt = now;
      if (!res.done) {
        h.giantHits = { key: gk, hits: res.hits };
        return { kind: 'giant_hit', cell, centre: giant.centre, seed: giant.seed, hits: res.hits, need: res.need };
      }
      h.giantHits = null;
      const gains = gainsSince(h.land, res.state);
      realmApi.commitRealm(h, res.state);
      const changed = changedChunks(giant.centre);
      for (const k of giant.keys) {
        const c = parseRealmKey(k);
        if (c) for (const ch of changedChunks(c)) if (!changed.some((o) => o.cx === ch.cx && o.cz === ch.cz)) changed.push(ch);
      }
      return { kind: 'giant_harvested', cell, centre: giant.centre, seed: giant.seed, crops: res.crops, changed, gains };
    }
    if (h.land.realm.plants[realmKey(cell)]) {
      const res = hitRealmPlant(h.land, cell, now, h.lastBlockHitAt, h.rng, body, realmApi.ground(h));
      if (!res.ok) {
        if (res.problem === 'reach') return realmApi.walkCloser(h, cell);
        if (res.problem === 'unripe') return { kind: 'unripe', cell, leftMs: res.leftMs ?? 0 };
        return { kind: 'refused', problem: res.problem };
      }
      h.lastBlockHitAt = now;
      const gains = gainsSince(h.land, res.state);
      const clothing = ownedClothing(res.state.player).find((id) => clothingCount(h.land.player, id) === 0);
      const recipe = res.state.player.splicesFound.find((k) => !h.land.player.splicesFound.includes(k));
      realmApi.commitRealm(h, res.state);
      return { kind: 'harvested', cell, changed: changedChunks(cell), gains, ...(clothing ? { clothing } : {}), ...(recipe ? { recipe, mix: mixHarvest(res.roll) ?? undefined } : {}) };
    }
    const g = realmApi.grid(h);
    if (realmTreeAt(h.land.realm, g, cell, now, realmRegrowMs(h.land))) return realmApi.realmChop(h, cell); // WG1: a punch on a tree's host chops
    if (kindOf(g, cell.x, cell.y, cell.z) === WORLD_LOCK_ID) return { kind: 'refused', problem: 'lock_there' };
    // GP3-5 + WG10: the tool in the hand (26 Dec); it helps on the kind's family (fewer hits, one block).
    const tier = kitInHand(toolKitOf(h.land.player.gear), handOf(h.land.player));
    const res = sweepHitRealm(h.land, g, cell, now, h.lastBlockHitAt, h.rng, body, { quick, ground: realmApi.ground(h), tier, sweep });
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, cell) : { kind: 'refused', problem: res.problem };
    if (realmApi.tooFull(h, res.state)) return { kind: 'refused', problem: 'world_full' };
    h.lastBlockHitAt = now;
    const gains = gainsSince(h.land, res.state);
    realmApi.commitRealm(h, res.state);
    const changed = changedChunks(cell);
    for (const c of res.swept ?? []) for (const k of changedChunks(c)) if (!changed.some((o) => o.cx === k.cx && o.cz === k.cz)) changed.push(k);
    const swept = res.swept ? { swept: res.swept } : {};
    if (res.kind === 'cracked') return { kind: 'cracked', cell, hits: res.hits, hardness: res.hardness, changed, gains, ...swept };
    return { kind: 'broken', cell, changed, gains, ...swept };
  },

  async realmPlant(h: LocalGameAPI, host: RealmCell, seed: SeedId, sweep = true): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const body = realmApi.body(h);
    if (isSaplingId(seed)) return realmApi.realmPlantTree(h, host, seed); // WG1: saplings grow trees
    const splice = h.land.realm.plants[realmKey(host)] !== undefined;
    // GP3-5 WIDE HOE: a row of hosts, one seed each (plantRealmRow = plantRealmSeed when there is no hoe or the setting is off).
    const row = splice ? null : plantRealmRow(h.land, realmApi.grid(h), host, seed, h.now(), body, hoeRowLength(h.land.player.gear, sweep));
    const res = splice ? spliceRealmSeed(h.land, host, seed, h.now(), body) : row!;
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, host) : { kind: 'refused', problem: res.problem };
    if (realmApi.tooFull(h, res.state)) return { kind: 'refused', problem: 'world_full' };
    const gains = gainsSince(h.land, res.state);
    realmApi.commitRealm(h, res.state);
    const extra = row && row.ok ? row.planted.slice(1) : [];
    const changed = changedChunks(host);
    for (const c of extra) for (const k of changedChunks(c)) if (!changed.some((o) => o.cx === k.cx && o.cz === k.cz)) changed.push(k);
    return { kind: splice ? 'spliced' : 'planted', cell: host, changed, gains, ...(extra.length > 0 ? { extra } : {}) };
  },

  /** FV7 WATERING: one young plant, once per stage, on the block hit clock (shared/src/watering.ts; WATERING_ENABLED off = 'off'). */
  async realmWater(h: LocalGameAPI, host: RealmCell): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const on = h.wateringOn(); // FV7 trial: ?water=1 (LocalGameAPI.watering) or the config flag
    if (on && !ownsWateringCan(h.land.player.gear)) return { kind: 'refused', problem: 'no_can' };
    const first = waterRealmPlant(h.land, realmKey(host), now, -Infinity, on); // the plant's own answer first: never walk to a ripe plant
    if (!first.ok) return { kind: 'refused', problem: first.problem };
    if (!inRealmReach(feetCell(realmApi.body(h)), host, realmReachBonus(h.land.player))) return realmApi.walkCloser(h, host);
    const res = waterRealmPlant(h.land, realmKey(host), now, h.lastBlockHitAt, on);
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    h.lastBlockHitAt = now;
    realmApi.commitRealm(h, res.state);
    return { kind: 'watered', cell: host, stage: res.plant.watered ?? 'sprout', leftMs: Math.max(0, res.plant.readyAt - now), changed: changedChunks(host) };
  },

  // ---------- WG1 trees (shared/src/realm/trees.ts) ----------

  /** One axe swing at the tree on `host` (its own clock h.realmChopAt, chopCooldownOf apart). */
  async realmChop(h: LocalGameAPI, host: RealmCell): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const g = realmApi.grid(h);
    const res = chopRealmTree(h.land, g, host, now, h.realmChopAt, h.rng, realmApi.body(h), realmApi.ground(h));
    if (!res.ok) {
      if (res.problem === 'reach') return realmApi.walkCloser(h, { x: host.x, y: host.y + 1, z: host.z });
      if (res.problem === 'regrowing' || res.problem === 'growing') {
        const tree = realmTreeAt(h.land.realm, g, host, now, realmRegrowMs(h.land));
        if (tree) return { kind: 'tree_wait', cell: host, tree, leftMs: res.leftMs ?? tree.readyInMs };
      }
      return { kind: 'refused', problem: res.problem };
    }
    h.realmChopAt = now;
    if (res.kind === 'hit') {
      h.commitSoon(res.state);
      return { kind: 'chopped', cell: host, tree: res.tree, hits: res.hits, need: treeHitsNeeded(h.land.player.gear, TREE_HITS) };
    }
    const felled = eventsApi.felled(h, res.state); // EV3-1: a pine bough while Midwinter Lights runs
    const gains = gainsSince(h.land, felled);
    realmApi.commitRealm(h, felled);
    return { kind: 'felled', cell: host, tree: res.tree, changed: changedChunks(host), gains };
  },

  async realmPlantTree(h: LocalGameAPI, host: RealmCell, sapling: SeedId): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const res = plantRealmTree(h.land, realmApi.grid(h), host, sapling, h.now(), realmApi.body(h));
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, host) : { kind: 'refused', problem: res.problem };
    if (realmApi.tooFull(h, res.state)) return { kind: 'refused', problem: 'world_full' };
    const gains = gainsSince(h.land, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'tree_planted', cell: host, tree: res.tree, changed: changedChunks(host), gains };
  },

  async getRealmTrees(h: LocalGameAPI): Promise<RealmTreeView[]> {
    return realmTrees(h.land.realm, realmApi.grid(h), h.now(), realmRegrowMs(h.land));
  },

  /** One step of the realm's drops (dtMs clamped to 0..1000). Saved only when something went in the bag or turned full. */
  /** One clock per world. Preview and save loading never run growth. */
  stepGrass(h: LocalGameAPI, now: number): RealmDropsView['grass'] {
    if (!h.inRealm) return;
    const id = h.worldId;
    if (!h.grassTicks.has(id)) h.grassTicks.set(id, Math.min(h.openedSavedAt ?? now, now));
    const since = h.grassTicks.get(id)!;
    if (now - since < REALM_GRASS_MS) return;
    const result = growGrass(h.land.realm, realmApi.grid(h), since, now, h.rng);
    h.grassTicks.set(id, result.at);
    if (!result.count) return;
    const next = { ...h.land, realm: result.realm };
    if (realmApi.tooFull(h, next)) return;
    realmApi.commitRealm(h, next);
    return { worldId: id, changed: result.changed };
  },

  async realmDropsStep(h: LocalGameAPI, dtMs: number): Promise<RealmDropsView> {
    const now = h.now();
    const grass = realmApi.stepGrass(h, now);
    const dt = Number.isFinite(dtMs) ? Math.max(0, Math.min(1000, dtMs)) : 0;
    const before = h.land;
    const r = stepRealmDrops(before, realmApi.body(h), dt, now, { pickup: h.pickupFilter, grid: realmApi.grid(h) });
    if (r.picked.length > 0 || r.banked.length > 0 || r.full.length > 0) h.commitSoon(r.state);
    else h.adopt(r.state);
    const gains = mergeGains(h.landed(), r.picked.length > 0 || r.banked.length > 0 ? gainsSince(before, h.land) : []);
    // WG12: a landmark the avatar stands at is found once (xp + its decor piece); the drops tick is the realm's steady poll.
    const lm = h.inRealm && SHOWPIECES_ON_OWN_LAND.landmarks ? discoverLandmarks(h.land, realmApi.grid(h), realmApi.body(h), now) : null;
    if (lm && lm.found.length > 0) realmApi.commitRealm(h, lm.state);
    // DC15: the lantern hunt (cosmetic): found by walking close; the view carries the spots so the client can draw the glimmers.
    let lanterns: RealmDropsView['lanterns'];
    if (h.inRealm && h.land.realm.gen === 2) {
      const lt = discoverLanterns(h.land, realmApi.body(h));
      if (lt.newly.length > 0) realmApi.commitRealm(h, lt.state);
      const have = lanternsFound(h.land.realm);
      lanterns = {
        total: LANTERN_HUNT_COUNT,
        found: have.length,
        newly: lt.newly,
        line: lt.newly.length > 0 ? lanternLine() : null,
        spots: lanternSpots(2, h.land.realm.seed).map((p) => ({ i: p.i, x: p.x, y: p.y, z: p.z, found: have.includes(p.i) })),
      };
    }
    // BIG-LAND-4 THE MUSHROOM RING: standing in it asks once a UTC day whether it leaves its gift (a realm drop in the middle).
    let ring: RealmDropsView['ring'];
    if (h.inRealm && h.land.realm.gen === 2) {
      const rv = visitMushroomRing(h.land, realmApi.body(h), now, h.rng);
      if (rv.state !== h.land) realmApi.commitRealm(h, rv.state);
      if (rv.inRing) ring = { gift: rv.gift };
    }
    const landmarks = lm?.found.map((d) => ({ id: d.id, name: d.name, line: d.line, gift: d.gift })) ?? [];
    return { drops: [...h.land.realm.drops], picked: r.picked, gains, bagFull: r.full.length > 0, banked: r.banked, ...(landmarks.length > 0 ? { landmarks } : {}), ...(lanterns ? { lanterns } : {}), ...(ring ? { ring } : {}), ...(grass ? { grass } : {}) };
  },
};
