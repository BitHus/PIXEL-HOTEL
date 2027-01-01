// LocalGameAPI helpers: blocks, farm and cooking. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import { mergeGains,
  gainsSince,
  FARM_HINT,
  buySeeds,
  buyBlocks,
  buyWorldLock,
  WORLD_LOCK_ID,
  approachSpot,
  blockReachOf,
  bonusesOf,
  placeBlock,
  rotateStair,
  pickUpBlock,
  blockInCell,
  rankOf,
  undoRoomLine,
  type Room,
  type UndoCell,
  isTurnableId,
  topTurnable,
  placeFacingFrom,
  sweepHitBlock,
  toolKitOf,
  kitInHand,
  handOf,
  hitPlant,
  mixHarvest,
  inReach,
  plantSeed,
  plantSeedRow,
  hoeRowLength,
  roomBlocksProblem,
  SPLICE_HINT,
  spliceSeed,
  splicePreview,
  plantInCell,
  farmCounts,
  landRipeCounts,
  repathGuests,
  findPath,
  type GainList,
  type SplicePreview,
  type BlockResult,
  type ToyResult,
  roomTapToyAt,
  campfireSeats,
  toggleDoor,
  kickBall,
  type FarmView,
  type FoodId,
  type RoomLevel,
  type SeedId,
  type Avatar,
  type GameState,
  type MaterialId,
  type DropItemReply,
  type RoomDropsView,
  dropItem,
  dropRealmItem,
  dropSpot,
  cellAt,
  isCellFree,
  type Point,
  roomDropsHere,
  roomDropsOf,
  stepRoomDrops,
  SHOP_TICK_MS,
  clothingCount,
  ownedClothing,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';

export const blocksFarmApi = {
  async placeBlock(h: LocalGameAPI, c: number, r: number, blockId: string, facing?: number): Promise<BlockResult> {
    const room = h.room();
    const me = h.avatarNow();
    // STYLE 7 / D16: a stairs, fence or pane block on such a top turns it; a new stair rises away from the avatar, a new fence or pane
    // runs across the line from the avatar, unless a facing is given.
    if (isTurnableId(blockId) && topTurnable(room, c, r) !== null) return blocksFarmApi.rotateBlock(h, c, r);
    const face = isTurnableId(blockId) ? (facing ?? placeFacingFrom(blockId, me, c, r)) : undefined;
    const ctx = { standing: h.standingPoints(), from: me, reach: blockReachOf(bonusesOf(h.state.player)), ...(h.roomBlocks !== undefined ? { roomBlocks: h.roomBlocks } : {}) };
    const res = placeBlock(h.state, room.id, c, r, blockId, h.now(), ctx, undefined, undefined, face);
    if (!res.ok) return res.problem === 'reach' ? h.walkCloser(me, c, r) : { kind: 'refused', problem: res.problem };
    h.commitBlocks(res.state);
    return { kind: 'placed', room: h.roomById(room.id)!, c, r, gains: [] };
  },

  async undoBlockLine(h: LocalGameAPI, cells: readonly UndoCell[], blockId: string): Promise<{ room: Room; returned: number } | null> {
    const room = h.room();
    const res = undoRoomLine(h.state, room.id, cells, blockId, h.now());
    if (res.returned === 0) return null;
    h.commitBlocks(res.state);
    return { room: h.roomById(room.id)!, returned: res.returned };
  },

  async rotateBlock(h: LocalGameAPI, c: number, r: number): Promise<BlockResult> {
    const room = h.room();
    const me = h.avatarNow();
    const res = rotateStair(h.state, room.id, c, r, { from: me, reach: blockReachOf(bonusesOf(h.state.player)) });
    if (!res.ok) return res.problem === 'reach' ? h.walkCloser(me, c, r) : { kind: 'refused', problem: res.problem };
    h.commitBlocks(res.state);
    return { kind: 'placed', room: h.roomById(room.id)!, c, r, gains: [] };
  },

  /** LR1 PICK UP (build mode): the top block back to the bag whole, no reward; precious blocks refuse ('precious'). No reach (build mode never walks). */
  async pickUpBlock(h: LocalGameAPI, c: number, r: number): Promise<BlockResult> {
    const room = h.room();
    const id = blockInCell(room, c, r)?.id;
    const res = pickUpBlock(h.state, room.id, c, r, h.now(), null);
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    h.commitBlocks(res.state);
    return { kind: 'placed', room: h.roomById(room.id)!, c, r, gains: id ? [{ itemId: id, count: 1, rank: rankOf(id) }] : [] };
  },

  async hitBlock(h: LocalGameAPI, c: number, r: number, sweep = true): Promise<BlockResult> {
    const room = h.room();
    const me = h.avatarNow();
    const now = h.now();
    // GP3-5 + WG10: the tool in the hand (26 Dec); it helps on the block's family (fewer hits, one block).
    const tier = kitInHand(toolKitOf(h.state.player.gear), handOf(h.state.player));
    const res = sweepHitBlock(h.state, room.id, c, r, now, h.lastBlockHitAt, h.rng, me, { tier, sweep, ground: h.groundDrops(room.kind), standing: h.standingPoints() });
    if (!res.ok) return res.problem === 'reach' ? h.walkCloser(me, c, r) : { kind: 'refused', problem: res.problem };
    h.lastBlockHitAt = now;
    const swept = res.swept ? { swept: res.swept } : {};
    if (res.kind === 'cracked' && !res.swept) {
      h.commitSoon(res.state); // PERF 17 DEC: hot block hits join the coalesced save
      return { kind: 'cracked', room: h.roomById(room.id)!, c, r, hits: res.hits, hardness: res.hardness, gains: [] };
    }
    const gains = gainsSince(h.state, res.state);
    h.commitBlocks(res.state);
    h.flushSave();
    if (res.kind === 'cracked') return { kind: 'cracked', room: h.roomById(room.id)!, c, r, hits: res.hits, hardness: res.hardness, gains, ...swept };
    return { kind: 'broken', room: h.roomById(room.id)!, c, r, gains, ...swept };
  },

  /** D7 TOY BLOCKS (shared toyActions.ts): a tap on a door (open / shut), a ball (kick) or a campfire (walk to a free side, then sit). */
  async useToyBlock(h: LocalGameAPI, c: number, r: number): Promise<ToyResult> {
    const room = h.room();
    const me = h.avatarNow();
    const reach = blockReachOf(bonusesOf(h.state.player));
    const closer = (): ToyResult => {
      const w = h.walkCloser(me, c, r);
      return w.kind === 'walk' ? w : { kind: 'refused', problem: 'reach' };
    };
    const toy = roomTapToyAt(room, c, r);
    if (toy === 'campfire') {
      for (const seat of campfireSeats(room, h.grid, c, r, me)) {
        const path = findPath(h.grid, me, seat.at);
        if (!path) continue;
        h.walkState = { avatar: { ...me, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null };
        return { kind: 'campfire', c, r, path, seat: seat.at, face: seat.face };
      }
      return { kind: 'refused', problem: 'reach' };
    }
    if (toy === 'door') {
      const res = toggleDoor(h.state, room.id, c, r, { standing: h.standingPoints(), from: me, reach });
      if (!res.ok) return res.problem === 'reach' ? closer() : { kind: 'refused', problem: res.problem };
      h.commitBlocks(res.state);
      return { kind: 'door', room: h.roomById(room.id)!, c, r, open: res.open };
    }
    if (toy === 'ball') {
      const res = kickBall(h.state, room.id, c, r, me, { standing: h.standingPoints(), reach });
      if (!res.ok) return res.problem === 'reach' ? closer() : { kind: 'refused', problem: res.problem };
      if (res.cells > 0) h.commitBlocks(res.state);
      return { kind: 'ball', room: h.roomById(room.id)!, c, r, to: res.to, cells: res.cells };
    }
    return { kind: 'refused', problem: 'no_block' };
  },

  async buyBlocks(h: LocalGameAPI, blockId: string, qty: number): Promise<GainList | null> {
    // OWN WORLDS: one spare lock at most, whatever `qty` says (worlds.ts buyWorldLock).
    const next = blockId === WORLD_LOCK_ID ? buyWorldLock(h.state, h.now(), h.worldsOn()) : buyBlocks(h.state, blockId, qty, h.now());
    return next ? h.payGains(next) : null;
  },

  /** Plants a seed in a soil cell (step BG6): within reach, else the avatar walks closer first. */
  async plantSeed(h: LocalGameAPI, c: number, r: number, seed: SeedId, sweep = true): Promise<BlockResult> {
    const room = h.room();
    const me = h.avatarNow();
    // W4: a block seed in a room is refused in one-world mode (other seeds unchanged).
    const notHere = roomBlocksProblem(room.kind, seed, h.roomBlocks);
    if (notHere) return { kind: 'refused', problem: notHere };
    // GP3-5 WIDE HOE: with the hoe a tap plants the row (one seed per cell); without it plantSeedRow is the single plant.
    const res = plantSeedRow(h.state, room.id, c, r, seed, h.now(), { standing: h.standingPoints(), from: me, reach: blockReachOf(bonusesOf(h.state.player)) }, hoeRowLength(h.state.player.gear, sweep));
    if (!res.ok) return res.problem === 'reach' ? h.walkCloser(me, c, r) : { kind: 'refused', problem: res.problem };
    // The farm quest: plant your first seed (any seed counts).
    h.commitBlocks(h.hintDone(res.state, FARM_HINT));
    const extra = res.planted.slice(1);
    return { kind: 'planted', room: h.roomById(room.id)!, c, r, gains: [], ...(extra.length > 0 ? { extra } : {}) };
  },

  /** One punch at a plant (step BG6): a grown one is harvested, an unripe one is left alone. */
  async hitPlant(h: LocalGameAPI, c: number, r: number): Promise<BlockResult> {
    const room = h.room();
    const me = h.avatarNow();
    const now = h.now();
    const res = hitPlant(h.state, room.id, c, r, now, h.lastBlockHitAt, h.rng, me, h.groundDrops(room.kind));
    if (!res.ok) {
      if (res.problem === 'reach') return h.walkCloser(me, c, r);
      if (res.problem === 'unripe') return { kind: 'unripe', c, r, leftMs: res.leftMs ?? 0 };
      return { kind: 'refused', problem: res.problem };
    }
    h.lastBlockHitAt = now;
    const gains = gainsSince(h.state, res.state);
    const clothing = ownedClothing(res.state.player).find((id) => clothingCount(h.state.player, id) === 0);
    const recipe = res.state.player.splicesFound.find((k) => !h.state.player.splicesFound.includes(k));
    h.commitBlocks(res.state);
    h.flushSave();
    return { kind: 'harvested', room: h.roomById(room.id)!, c, r, gains, ...(clothing ? { clothing } : {}), ...(recipe ? { recipe, mix: mixHarvest(res.roll) ?? undefined } : {}) };
  },

  /** A second seed on a planted cell (step BG7): within reach, else the avatar walks closer first. */
  async spliceSeed(h: LocalGameAPI, c: number, r: number, seed: SeedId): Promise<BlockResult> {
    const room = h.room();
    const notHere = roomBlocksProblem(room.kind, seed, h.roomBlocks);
    if (notHere) return { kind: 'refused', problem: notHere };
    const me = h.avatarNow();
    const res = spliceSeed(h.state, room.id, c, r, seed, h.now());
    if (!res.ok) return { kind: 'refused', problem: res.problem };
    if (!inReach(me, c, r, blockReachOf(bonusesOf(h.state.player)))) return h.walkCloser(me, c, r);
    h.commitBlocks(h.hintDone(res.state, SPLICE_HINT));
    return { kind: 'spliced', room: h.roomById(room.id)!, c, r, gains: [] };
  },

  /** SG5: the splice preview (nothing changes). */
  async previewSplice(h: LocalGameAPI, c: number, r: number, seed: SeedId): Promise<SplicePreview> {
    return splicePreview(plantInCell(h.room(), c, r) ?? null, seed, h.state.player.splicesFound, h.now());
  },

  async buySeeds(h: LocalGameAPI, seed: SeedId, qty: number): Promise<GainList | null> {
    const next = buySeeds(h.state, seed, qty, h.now());
    return next ? h.payGains(next) : null;
  },

  async getFarm(h: LocalGameAPI): Promise<FarmView> {
    return h.farmView();
  },

  farmView(h: LocalGameAPI): FarmView {
    const room = h.roomById(h.state.player.farmRoomId);
    const at = h.now();
    const counts = room ? farmCounts(room, at) : { ripe: 0, growing: 0, free: 0 };
    return { roomId: h.state.player.farmRoomId, level: (room?.level ?? 1) as RoomLevel, ...counts, at, land: landRipeCounts(h.state.realm?.plants, at) };
  },

  /**
   * ROOM DROPS: one step of the ground drops in the room you are in (the time since the last step, at most 1 s, else one tick), with the
   * avatar where the walk has it now. Saved only when something went in the bag (positions are not worth a save every tick).
   */
  async stepRoomDrops(h: LocalGameAPI): Promise<RoomDropsView> {
    const now = h.now();
    const room = h.room();
    const was = h.dropsStepAt;
    h.dropsStepAt = now;
    const dt = was === null ? SHOP_TICK_MS : Math.max(0, Math.min(1000, now - was));
    const me = h.avatarNow();
    const before = h.state;
    const r = stepRoomDrops(before, room.id, { x: me.x, y: me.y }, dt, now, { pickup: h.pickupFilter });
    if (r.picked.length > 0 || r.banked.length > 0 || r.full.length > 0) h.commitSoon(r.state);
    else h.state = r.state;
    const gains = mergeGains(h.landed(), r.picked.length > 0 || r.banked.length > 0 ? gainsSince(before, h.state) : []);
    return { roomId: room.id, drops: [...roomDropsOf(h.roomById(room.id) ?? room)], picked: r.picked, gains, bagFull: r.full.length > 0, banked: r.banked };
  },

  /** ROOM DROPS: the player drops qty of a bag material beside the avatar: on the land while they stand there, else on the room's floor. */
  async dropItem(h: LocalGameAPI, id: MaterialId, qty: number, dir: Point = { x: 0, y: 1 }): Promise<DropItemReply> {
    if (h.inRealm) {
      if (!realmApi.ground(h)) return { ok: false, problem: 'off' };
      const r = dropRealmItem(h.land, realmApi.grid(h), id, qty, realmApi.body(h), dir, h.now());
      if (!r.ok) return r;
      realmApi.commitRealm(h, r.state);
      return { ok: true, drop: r.drop };
    }
    const me = h.avatarNow();
    const at = dropSpot(me, dir, (p) => {
      const c = cellAt(h.grid, p);
      return isCellFree(h.grid, c.c, c.r);
    });
    const r = dropItem(h.state, id, qty, at, h.now(), h.groundDrops(h.room().kind));
    if (!r.ok) return r;
    h.commit(r.state);
    return { ok: true, drop: r.drop };
  },

  /** A block cell is out of reach: walk to a spot near it; the client asks again on arrival. */
  walkCloser(h: LocalGameAPI, me: Avatar, c: number, r: number): BlockResult {
    const spot = approachSpot(h.grid, me, c, r, blockReachOf(bonusesOf(h.state.player)));
    const path = spot && findPath(h.grid, me, spot);
    if (!path) return { kind: 'refused', problem: 'reach' };
    h.walkState = { avatar: { ...me, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null };
    return { kind: 'walk', path };
  },

  /** A block was placed or broken: save, rebuild the grids and send the guests round the new walls. */
  commitBlocks(h: LocalGameAPI, next: GameState): void {
    h.commitSoon(next);
    h.grid = h.buildGrid();
    h.tavernGrid = null;
    if (h.state.currentRoomId === h.state.tavern.roomId) {
      h.commitSoon(repathGuests(h.state, h.tavernWorld(h.state)));
    }
  },
};
