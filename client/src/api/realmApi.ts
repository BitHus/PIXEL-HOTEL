// LocalGameAPI helpers: THE BLOCK REALM (B1 S2, docs/PLAN-REALM-B1.md 3; the blocksFarmApi pattern). The class keeps the decoded grid as a
// cache (realmGrid, re-decoded when the saved realm's chunks object changes: a load, an import, a new game) and the avatar's body
// (realmBody, session only). The punch cooldown (lastBlockHitAt) is shared with the rooms. A 'reach' answer walks toward a stand cell in reach.

import {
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
  discoverLandmarks,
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
  fits,
  gainsSince,
  sweepHitRealm,
  toolKitOf,
  treeHitsNeeded,
  hitRealmGiant,
  hitRealmPlant,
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
  shaftShown,
  isUnlocked,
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

const sameCell = (a: RealmCell, b: RealmCell): boolean => a.x === b.x && a.y === b.y && a.z === b.z;
const middle = (c: RealmCell): RealmBody => ({ x: c.x + 0.5, y: c.y, z: c.z + 0.5 });

type Land = GameState['realm'];
type Landing = { land: Land; g: RealmGrid; spawn: RealmCell };

function landing(land: Land, g: RealmGrid): Landing {
  const saved = land.spawn;
  const spawn = !saved || (land.gen === 2 && !standable(g, saved.x, saved.y, saved.z)) ? findSpawn(g) : saved;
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

export const realmApi = {
  /** The decoded grid of the saved realm (decoded again only when its chunks changed outside the realm rules). */
  grid(h: LocalGameAPI): RealmGrid {
    if (!h.realmGrid || h.realmGridChunks !== h.state.realm.chunks) {
      h.realmGrid = decodeRealm(h.state.realm);
      h.realmGridChunks = h.state.realm.chunks;
    }
    return h.realmGrid;
  },

  /** WG2: the grid with the trees' trunk cells set as solid for the walk (shared walk.ts setRealmTrunks), worked out now. */
  walkGrid(h: LocalGameAPI): RealmGrid {
    const g = realmApi.grid(h);
    // The garden fence and the openings of the way down are solid too (landEntrance.ts); on a new land only once they show.
    const shaft = shaftShown(g.gen, (id) => isUnlocked(unlocked(h.state, stagingOn()), id));
    return setRealmTrunks(g, withEntrances(realmTreeTrunkCells(h.state.realm, g, h.now()), g, shaft));
  },

  /** The avatar's body: where it stands now, else on the spawn (worked out, not saved, when the realm was never entered). */
  body(h: LocalGameAPI): RealmBody {
    if (h.realmBody) return h.realmBody;
    const g = realmApi.grid(h);
    return middle(h.state.realm.spawn ?? findSpawn(g));
  },

  view(h: LocalGameAPI): RealmView {
    return { realm: h.state.realm, body: realmApi.body(h), at: h.now() };
  },

  async getRealm(h: LocalGameAPI): Promise<RealmView> {
    const preview = firstLanding(h.state);
    if (!preview) return realmApi.view(h);
    return { realm: preview.land, body: settle(preview.g, middle(preview.spawn)), at: h.now() };
  },

  async enterRealm(h: LocalGameAPI): Promise<RealmView | null> {
    if (h.state.run !== null) return null;
    const { realm, player } = h.state;
    const preview = firstLanding(h.state);
    const { land, g, spawn } = preview ?? landing(realm, realmApi.grid(h));
    if (preview || spawn !== realm.spawn) {
      const seen = preview && !player.seen['land:open-coast'] ? { ...player.seen, 'land:open-coast': { count: 1, firstSeenAt: h.now() } } : player.seen;
      h.commit({ ...h.state, player: { ...player, seen }, realm: land });
      if (preview) previews.delete(realm);
      h.realmGrid = g;
      h.realmGridChunks = h.state.realm.chunks;
    }
    takeLineIn(h);
    h.inRealm = true;
    h.realmBody = settle(g, middle(spawn));
    h.realmStandAt = h.now();
    return realmApi.view(h);
  },

  async leaveRealm(h: LocalGameAPI): Promise<boolean> {
    const was = h.inRealm;
    if (was) takeLineIn(h);
    h.inRealm = false;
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
      Math.hypot(next.x - cur.x, next.z - cur.z) <= maxD &&
      Math.abs(next.y - cur.y) <= maxD + REALM_MAX_DROP;
    if (!ok) return cur;
    h.realmBody = next;
    h.realmStandAt = now;
    return next;
  },

  async realmWalk(h: LocalGameAPI, to: RealmCell): Promise<{ path: RealmCell[]; reached: boolean } | null> {
    if (!h.inRealm) return null;
    const g = realmApi.walkGrid(h);
    const from = standCell(g, realmApi.body(h));
    const res = findRealmPath(g, from, (c) => sameCell(c, to), to);
    if (res.path.length === 0) return null;
    realmApi.arrive(h, res.path);
    return res;
  },

  /** The body is at the end of a walk path (local play trusts the client's walk; the stick reports go on from there). */
  arrive(h: LocalGameAPI, path: readonly RealmCell[]): void {
    h.realmBody = middle(path[path.length - 1]!);
    h.realmStandAt = h.now();
  },

  /** Out of reach: walk to the nearest stand cell from which `target` is in reach (not into its column). */
  walkCloser(h: LocalGameAPI, target: RealmCell): RealmResult {
    const g = realmApi.walkGrid(h);
    const bonus = realmReachBonus(h.state.player);
    const from = standCell(g, realmApi.body(h));
    const res = findRealmPath(g, from, (c) => inRealmReach(c, target, bonus) && !(c.x === target.x && c.z === target.z), target);
    if (!res.reached || res.path.length === 0) return { kind: 'refused', problem: 'reach' };
    realmApi.arrive(h, res.path);
    return { kind: 'walk', path: res.path };
  },

  /** Saves a realm change; the grid cache stays (the rules wrote into it). */
  commitRealm(h: LocalGameAPI, next: GameState): void {
    h.commitSoon(next); // PERF 17 DEC: hot realm actions join the coalesced save
    h.realmGridChunks = h.state.realm.chunks;
  },

  ground(h: LocalGameAPI): boolean {
    return h.roomDrops ?? ROOM_DROPS_ENABLED;
  },

  async realmUndoLine(h: LocalGameAPI, cells: readonly UndoCell[], blockId: string): Promise<{ returned: number; changed: RealmChunkList } | null> {
    if (!h.inRealm) return null;
    const res = undoRealmLine(h.state, realmApi.grid(h), cells, blockId, h.now());
    if (res.returned === 0) return null;
    realmApi.commitRealm(h, res.state);
    return { returned: res.returned, changed: res.changed };
  },

  async realmPlace(h: LocalGameAPI, face: Face, blockId: string, facing?: number): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const g = realmApi.grid(h);
    const res = placeRealmBlock(h.state, g, face, blockId, h.now(), realmApi.body(h), facing);
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, placeCellOf(face)) : { kind: 'refused', problem: res.problem };
    const gains = gainsSince(h.state, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'placed', cell: res.cell, changed: changedChunks(res.cell), gains };
  },

  async realmHit(h: LocalGameAPI, cell: RealmCell, quick = false, sweep = true): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const now = h.now();
    const body = realmApi.body(h);
    const giant = h.state.realm.plants[realmKey(cell)] ? realmGiantAt(h.state.realm.plants, realmKey(cell), now) : null;
    if (giant) {
      // FV9: a ripe giant takes GIANT_HITS punches (the count lives here, like lastBlockHitAt), then bursts as one harvest.
      const gk = realmKey(giant.centre);
      const before = h.giantHits?.key === gk ? h.giantHits.hits : 0;
      const res = hitRealmGiant(h.state, giant, cell, now, h.lastBlockHitAt, before, h.rng, body, realmApi.ground(h));
      if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, cell) : { kind: 'refused', problem: res.problem };
      h.lastBlockHitAt = now;
      if (!res.done) {
        h.giantHits = { key: gk, hits: res.hits };
        return { kind: 'giant_hit', cell, centre: giant.centre, seed: giant.seed, hits: res.hits, need: res.need };
      }
      h.giantHits = null;
      const gains = gainsSince(h.state, res.state);
      realmApi.commitRealm(h, res.state);
      const changed = changedChunks(giant.centre);
      for (const k of giant.keys) {
        const c = parseRealmKey(k);
        if (c) for (const ch of changedChunks(c)) if (!changed.some((o) => o.cx === ch.cx && o.cz === ch.cz)) changed.push(ch);
      }
      return { kind: 'giant_harvested', cell, centre: giant.centre, seed: giant.seed, crops: res.crops, changed, gains };
    }
    if (h.state.realm.plants[realmKey(cell)]) {
      const res = hitRealmPlant(h.state, cell, now, h.lastBlockHitAt, h.rng, body, realmApi.ground(h));
      if (!res.ok) {
        if (res.problem === 'reach') return realmApi.walkCloser(h, cell);
        if (res.problem === 'unripe') return { kind: 'unripe', cell, leftMs: res.leftMs ?? 0 };
        return { kind: 'refused', problem: res.problem };
      }
      h.lastBlockHitAt = now;
      const gains = gainsSince(h.state, res.state);
      const clothing = ownedClothing(res.state.player).find((id) => clothingCount(h.state.player, id) === 0);
      const recipe = res.state.player.splicesFound.find((k) => !h.state.player.splicesFound.includes(k));
      realmApi.commitRealm(h, res.state);
      return { kind: 'harvested', cell, changed: changedChunks(cell), gains, ...(clothing ? { clothing } : {}), ...(recipe ? { recipe } : {}) };
    }
    const g = realmApi.grid(h);
    if (realmTreeAt(h.state.realm, g, cell, now, realmRegrowMs(h.state))) return realmApi.realmChop(h, cell); // WG1: a punch on a tree's host chops
    // GP3-5 + WG10: the owned tool kit; the rule picks the best tool for the kind's family (fewer hits, one block).
    const tier = toolKitOf(h.state.player.gear);
    const res = sweepHitRealm(h.state, g, cell, now, h.lastBlockHitAt, h.rng, body, { quick, ground: realmApi.ground(h), tier, sweep });
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, cell) : { kind: 'refused', problem: res.problem };
    h.lastBlockHitAt = now;
    const gains = gainsSince(h.state, res.state);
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
    const splice = h.state.realm.plants[realmKey(host)] !== undefined;
    // GP3-5 WIDE HOE: a row of hosts, one seed each (plantRealmRow = plantRealmSeed when there is no hoe or the setting is off).
    const row = splice ? null : plantRealmRow(h.state, realmApi.grid(h), host, seed, h.now(), body, hoeRowLength(h.state.player.gear, sweep));
    const res = splice ? spliceRealmSeed(h.state, host, seed, h.now(), body) : row!;
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, host) : { kind: 'refused', problem: res.problem };
    const gains = gainsSince(h.state, res.state);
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
    if (on && !ownsWateringCan(h.state.player.gear)) return { kind: 'refused', problem: 'no_can' };
    const first = waterRealmPlant(h.state, realmKey(host), now, -Infinity, on); // the plant's own answer first: never walk to a ripe plant
    if (!first.ok) return { kind: 'refused', problem: first.problem };
    if (!inRealmReach(feetCell(realmApi.body(h)), host, realmReachBonus(h.state.player))) return realmApi.walkCloser(h, host);
    const res = waterRealmPlant(h.state, realmKey(host), now, h.lastBlockHitAt, on);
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
    const res = chopRealmTree(h.state, g, host, now, h.realmChopAt, h.rng, realmApi.body(h), realmApi.ground(h));
    if (!res.ok) {
      if (res.problem === 'reach') return realmApi.walkCloser(h, { x: host.x, y: host.y + 1, z: host.z });
      if (res.problem === 'regrowing' || res.problem === 'growing') {
        const tree = realmTreeAt(h.state.realm, g, host, now, realmRegrowMs(h.state));
        if (tree) return { kind: 'tree_wait', cell: host, tree, leftMs: res.leftMs ?? tree.readyInMs };
      }
      return { kind: 'refused', problem: res.problem };
    }
    h.realmChopAt = now;
    if (res.kind === 'hit') {
      h.commitSoon(res.state);
      return { kind: 'chopped', cell: host, tree: res.tree, hits: res.hits, need: treeHitsNeeded(h.state.player.gear, TREE_HITS) };
    }
    const felled = eventsApi.felled(h, res.state); // EV3-1: a pine bough while Midwinter Lights runs
    const gains = gainsSince(h.state, felled);
    realmApi.commitRealm(h, felled);
    return { kind: 'felled', cell: host, tree: res.tree, changed: changedChunks(host), gains };
  },

  async realmPlantTree(h: LocalGameAPI, host: RealmCell, sapling: SeedId): Promise<RealmResult> {
    if (!h.inRealm) return { kind: 'refused', problem: 'outside' };
    const res = plantRealmTree(h.state, realmApi.grid(h), host, sapling, h.now(), realmApi.body(h));
    if (!res.ok) return res.problem === 'reach' ? realmApi.walkCloser(h, host) : { kind: 'refused', problem: res.problem };
    const gains = gainsSince(h.state, res.state);
    realmApi.commitRealm(h, res.state);
    return { kind: 'tree_planted', cell: host, tree: res.tree, changed: changedChunks(host), gains };
  },

  async getRealmTrees(h: LocalGameAPI): Promise<RealmTreeView[]> {
    return realmTrees(h.state.realm, realmApi.grid(h), h.now(), realmRegrowMs(h.state));
  },

  /** One step of the realm's drops (dtMs clamped to 0..1000). Saved only when something went in the bag or turned full. */
  async realmDropsStep(h: LocalGameAPI, dtMs: number): Promise<RealmDropsView> {
    const now = h.now();
    const dt = Number.isFinite(dtMs) ? Math.max(0, Math.min(1000, dtMs)) : 0;
    const before = h.state;
    const r = stepRealmDrops(before, realmApi.body(h), dt, now, { pickup: h.pickupFilter });
    if (r.picked.length > 0 || r.banked.length > 0 || r.full.length > 0) h.commitSoon(r.state);
    else h.state = r.state;
    const gains = r.picked.length > 0 || r.banked.length > 0 ? gainsSince(before, h.state) : [];
    // WG12: a landmark the avatar stands at is found once (xp + its decor piece); the drops tick is the realm's steady poll.
    const lm = h.inRealm ? discoverLandmarks(h.state, realmApi.grid(h), realmApi.body(h), now) : null;
    if (lm && lm.found.length > 0) realmApi.commitRealm(h, lm.state);
    // DC15: the lantern hunt (cosmetic): found by walking close; the view carries the spots so the client can draw the glimmers.
    let lanterns: RealmDropsView['lanterns'];
    if (h.inRealm && h.state.realm.gen === 2) {
      const lt = discoverLanterns(h.state, realmApi.body(h));
      if (lt.newly.length > 0) realmApi.commitRealm(h, lt.state);
      const have = lanternsFound(h.state.realm);
      lanterns = {
        total: LANTERN_HUNT_COUNT,
        found: have.length,
        newly: lt.newly,
        line: lt.newly.length > 0 ? lanternLine() : null,
        spots: lanternSpots(2, h.state.realm.seed).map((p) => ({ i: p.i, x: p.x, y: p.y, z: p.z, found: have.includes(p.i) })),
      };
    }
    // BIG-LAND-4 THE MUSHROOM RING: standing in it asks once a UTC day whether it leaves its gift (a realm drop in the middle).
    let ring: RealmDropsView['ring'];
    if (h.inRealm && h.state.realm.gen === 2) {
      const rv = visitMushroomRing(h.state, realmApi.body(h), now, h.rng);
      if (rv.state !== h.state) realmApi.commitRealm(h, rv.state);
      if (rv.inRing) ring = { gift: rv.gift };
    }
    const landmarks = lm?.found.map((d) => ({ id: d.id, name: d.name, line: d.line, gift: d.gift })) ?? [];
    return { drops: [...h.state.realm.drops], picked: r.picked, gains, bagFull: r.full.length > 0, banked: r.banked, ...(landmarks.length > 0 ? { landmarks } : {}), ...(lanterns ? { lanterns } : {}), ...(ring ? { ring } : {}) };
  },
};
