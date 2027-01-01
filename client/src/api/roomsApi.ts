// LocalGameAPI helpers: rooms and furniture. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import { takeDropsAlong,
  weekIndexOf,
  weighInTarget,
  type FishSize,
  placedPlaces,
  type PlacedPlace,
  furnishInn, furnishCellar, giveCellar, plantCellarSprouts, tidyStarterInn, tidyKitchen18, tidyFront19, grantRankWear,
  emoteAllowed,
  emoteAfterState,
  emoteAt,
  startEmote,
  type ActiveEmote,
  innTravel,
  doorArrivalPoint,
  type Avatar,
  applyStyle,
  setWorldType,
  reshapeHotel,
  setShown,
  showcaseView,
  returnOrphanShown,
  type ShowcaseView,
  type WorldType,
  paintFloor,
  canPickUp,
  repathGuests,
  returnOrphanBrews,
  returnOrphanTaps,
  returnOrphanStash,
  returnOrphanCasks,
  returnOrphanCooks,
  returnOrphanWorks,
  unlockStyle,
  upgradeRoom,
  restoreSpot,
  type RestoreJob,
  lookAllowed,
  tidyLook,
  buildWalkGrid,
  confirmPlacing,
  getFurnitureType,
  pickUpItem,
  rotateInPlace,
  onSeat,
  standUpSpot,
  hotbarToBag,
  toolToHotbar,
  holdSlot,
  wieldWeapon,
  setArmor,
  ownedPiece,
  type Equipped,
  type GameState,
  type GearId,
  type HandSlot,
  moveSlot,
  sortBag,
  stackBag,
  startMovePlacing,
  startNewPlacing,
  type StyleKind,
  type AvatarLook,
  type BagTab,
  type SlotLayout,
  type SlotRef,
  type FurnitureItem,
  type Inventory,
  type ItemsResult,
  type NavGrid,
  type PlaceAt,
  type SnapMode,
  PLACE_FREE_ROT_STEP,
  type PlacingSession,
  type Room,
  type RoomState,
  ownedClothing,
} from '@pixel-hotel/shared';
import { tavernApi } from './tavernApi.ts';
import { finitePoint } from './apiShared.ts';
import { takeLineIn } from './fishLine.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

/** FP1: the free placement parts of a PlaceAt (the turn of small decor, the side wall of a wall piece), as the placing session wants them. */
function freeAt(at: PlaceAt): Pick<PlacingSession, 'rot' | 'side' | 'mid'> {
  return { ...(at.rot ? { rot: at.rot } : {}), ...(at.side ? { side: at.side, ...(at.mid !== undefined ? { mid: at.mid } : {}) } : {}) };
}

export function prepareInn(h: LocalGameAPI): void {
  if (h.state.run) return;
  const at = h.now();
  // OP-1: an old untouched starter layout is tidied first (starterTidy.ts), so a new-pose start table can still be furnished.
  // EI-A3 piece 19: a save that collected renown rank 2 before it had the keg pack gets it once (renown.ts grantRankWear).
  const next = grantRankWear(plantCellarSprouts(furnishCellar(giveCellar(furnishInn(tidyFront19(tidyKitchen18(tidyStarterInn(h.state, at), at), at), at), at), at), at), at);
  if (next === h.state) return;
  h.commit(next);
  h.tavernGrid = null;
}

/** End serving before replacing the walk. Loose drops come along to the next room. */
function leaveRoom(h: LocalGameAPI, to: number): void {
  if (h.state.currentRoomId === to) return;
  h.dropServe();
  const next = takeDropsAlong(h.state, h.state.currentRoomId, h.now());
  if (next !== h.state) h.bankGains(next);
}

export const roomsApi = {
  async enterRoom(h: LocalGameAPI, roomId: number): Promise<RoomState> {
    const room = h.state.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error(`no room ${roomId}`);
    leaveRoom(h, roomId);
    if (h.state.currentRoomId !== roomId) h.commit(plantCellarSprouts({ ...h.state, currentRoomId: roomId }, h.now())); // the first look in the cellar is not empty
    tavernApi.settleOnEnter(h, roomId); // GUEST RAMP C: guests still walking up outside sit down at once
    h.debugRects = [];
    takeLineIn(h);
    h.walkState = h.doorWalk();
    h.grid = h.buildGrid();
    return {
      room: h.wide({ ...room }),
      items: h.state.items.filter((i) => i.roomId === roomId).map((i) => ({ ...i })),
      avatars: [{ ...h.walkState.avatar }],
    };
  },

  async useDoor(h: LocalGameAPI, doorId: string): Promise<RoomState | null> {
    if (h.fish !== null) return null;
    const trip = innTravel(h.state, h.state.currentRoomId, doorId);
    if (!trip) return null;
    const room = h.state.rooms.find((r) => r.id === trip.roomId);
    if (!room) return null;
    leaveRoom(h, trip.roomId);
    h.commit(plantCellarSprouts({ ...h.state, currentRoomId: trip.roomId }, h.now()));
    tavernApi.settleOnEnter(h, trip.roomId); // GUEST RAMP C
    h.debugRects = [];
    const p = h.state.player;
    h.grid = h.buildGrid();
    // Owner 19 Nov ('I glitched in the door'): the avatar arrives standing DOOR_ARRIVE_CELLS in front of the spot (doorArrivalPoint: the nearest free reachable non-door cell when
    // that one is taken), never on the spot under the arch and never walking into furniture that stands below it.
    const stand = doorArrivalPoint(h.grid, room, trip.point);
    const avatar: Avatar = { id: p.id, name: p.name, look: { ...h.state.look }, roomId: room.id, x: stand.x, y: stand.y, facing: trip.facing, state: 'idle' };
    h.walkState = { avatar, path: [], at: h.now(), sitOn: null, seated: null };
    return {
      room: h.wide({ ...room }),
      items: h.state.items.filter((i) => i.roomId === room.id).map((i) => ({ ...i })),
      avatars: [{ ...h.walkState.avatar }],
    };
  },

  async getItems(h: LocalGameAPI): Promise<FurnitureItem[]> {
    return h.visibleItems();
  },

  async getPlacedCounts(h: LocalGameAPI): Promise<Record<string, number>> {
    const n: Record<string, number> = {};
    for (const i of h.state.items) if (i.roomId !== null && i.ownerId === h.state.player.id) n[i.typeId] = (n[i.typeId] ?? 0) + 1;
    for (const r of h.state.rooms) for (const stack of Object.values(r.blocks ?? {})) for (const b of stack) n[b.id] = (n[b.id] ?? 0) + 1;
    return n;
  },

  async getPlacedPlaces(h: LocalGameAPI): Promise<Record<string, PlacedPlace[]>> {
    return placedPlaces(h.state);
  },

  async placeItem(h: LocalGameAPI, uid: number, at: PlaceAt): Promise<ItemsResult> {
    const item = h.state.items.find((i) => i.uid === uid && i.roomId === null);
    if (!item || !h.validAt(item.typeId, at)) return null;
    const s: PlacingSession = { ...startNewPlacing(item.typeId, at.center, uid), facing: at.facing, ...freeAt(at) };
    return h.place(s, at.snap);
  },

  async moveItem(h: LocalGameAPI, uid: number, at: PlaceAt): Promise<ItemsResult> {
    const item = h.roomItem(uid);
    if (!item || !h.validAt(item.typeId, at)) return null;
    // FP1: the turn and the wall side come from `at` only (a piece dragged off a side wall lands on the back wall).
    const { rot: _rot, side: _side, mid: _mid, ...from } = startMovePlacing(item);
    const s: PlacingSession = { ...from, center: at.center, facing: at.facing, ...freeAt(at) };
    return h.place(s, at.snap);
  },

  async rotateItem(h: LocalGameAPI, uid: number, quarter = false): Promise<ItemsResult> {
    const next = rotateInPlace(h.room(), h.state.items, uid, undefined, quarter);
    return next ? h.setItems(next) : null;
  },

  async pickUpItem(h: LocalGameAPI, uid: number): Promise<ItemsResult> {
    const item = h.roomItem(uid);
    // The counter is never picked up (there is always exactly one).
    if (!item || !canPickUp(item, h.state.items)) return null;
    return h.setItems(pickUpItem(h.state.items, uid));
  },

  async getInventory(h: LocalGameAPI): Promise<Inventory> {
    return {
      furniture: h.state.items.filter((i) => i.roomId === null).map((i) => ({ ...i })),
      materials: { ...h.state.player.materials },
      hotbar: [...h.state.hotbar],
      bag: structuredClone(h.state.bag),
    };
  },

  async moveSlot(h: LocalGameAPI, from: SlotRef, to: SlotRef): Promise<SlotLayout | null> {
    return h.setLayout(moveSlot(h.layout(), from, to));
  },

  async hotbarToBag(h: LocalGameAPI, index: number): Promise<SlotLayout | null> {
    return h.setLayout(hotbarToBag(h.layout(), index));
  },

  async toolToHotbar(h: LocalGameAPI, slot: HandSlot, index?: number): Promise<SlotLayout | null> {
    return ownedPiece(h.state.player.gear, slot) ? h.setLayout(toolToHotbar(h.layout(), slot, index)) : null;
  },

  async holdTool(h: LocalGameAPI, slot: HandSlot | null): Promise<Equipped | null> {
    return roomsApi.keepEquipped(h, holdSlot(h.state, slot));
  },

  async wieldWeapon(h: LocalGameAPI, id: GearId): Promise<Equipped | null> {
    return roomsApi.keepEquipped(h, wieldWeapon(h.state, id));
  },

  async setArmor(h: LocalGameAPI, change: { on?: boolean; show?: boolean }): Promise<Equipped | null> {
    return roomsApi.keepEquipped(h, setArmor(h.state, change));
  },

  /** Saves only a real change, in the coalesced write: swapping tools is a hot, repeated action. */
  keepEquipped(h: LocalGameAPI, next: GameState | null): Equipped | null {
    if (!next) return null;
    if (next !== h.state) h.commitSoon(next);
    return structuredClone(next.player.equipped);
  },

  async tidyBag(h: LocalGameAPI, tab: BagTab, how: 'sort' | 'stack'): Promise<SlotLayout> {
    const l = h.layout();
    if (tab !== 'furniture' && tab !== 'materials') return l;
    return h.setLayout(how === 'sort' ? sortBag(l, tab) : stackBag(l, tab)) ?? l;
  },

  async emote(h: LocalGameAPI, kind: string): Promise<ActiveEmote | null> {
    // Advance the walk first: walkState.avatar.state is only updated by avatarNow(), so right after a walk ended it could still say 'walk' ("Stand still" while standing).
    const e = emoteAllowed(h.avatarNow().state) ? startEmote(kind, h.now()) : null;
    h.emoteNow = e;
    return e;
  },

  async currentEmote(h: LocalGameAPI): Promise<ActiveEmote | null> {
    h.emoteNow = emoteAfterState(emoteAt(h.emoteNow, h.now()), h.avatarNow().state);
    return h.emoteNow;
  },

  async setLook(h: LocalGameAPI, look: AvatarLook): Promise<AvatarLook> {
    // Free or unlocked clothing and colours from the lists only (step 7b).
    // EI-R2: no drawnLook here any more (a 2D-only limit that swapped 3D tops for the tunic); empty optional slots are left out.
    const next = tidyLook(look);
    if (lookAllowed(next, ownedClothing(h.state.player))) h.commit({ ...h.state, look: next });
    return { ...h.state.look };
  },

  async buyStyle(h: LocalGameAPI, kind: StyleKind, id: string): Promise<boolean> {
    const next = unlockStyle(h.state, kind, id, h.now());
    if (!next) return false;
    // A style as the first buy counts for the first hint, and skips the second (nothing to place).
    return h.commitPaid(h.state.hintsDone === 0 ? { ...next, hintsDone: 2 } : next);
  },

  async applyStyle(h: LocalGameAPI, roomId: number, kind: StyleKind, id: string): Promise<Room | null> {
    const next = applyStyle(h.state, roomId, kind, id);
    if (!next) return null;
    h.commit(next);
    return h.roomById(roomId);
  },

  async setWorldType(h: LocalGameAPI, roomId: number, type: WorldType | null): Promise<Room | null> {
    const next = setWorldType(h.state, roomId, type);
    if (!next) return null;
    h.commit(next);
    return h.roomById(roomId);
  },

  /** FH-S: the empty level 1 suite in another hotel shape (free); the caller reopens the room. */
  async reshapeHotel(h: LocalGameAPI, roomId: number, shapeId: string, confirmedFloor?: Room['floorCells']): Promise<Room | null> {
    const next = reshapeHotel(h.state, roomId, shapeId, confirmedFloor);
    if (!next) return null;
    h.commit(next);
    if (h.state.currentRoomId === roomId) h.grid = h.buildGrid();
    return h.roomById(roomId);
  },

  /** C5 SHOWCASE: only pieces in a room of the player (the one you stand in or any other of yours). */
  async getShowcase(h: LocalGameAPI, uid: number): Promise<ShowcaseView | null> {
    return showcaseView(h.state, uid, weighInTarget(weekIndexOf(h.now())).id);
  },

  async setShown(h: LocalGameAPI, uid: number, slot: number, id: string | null, size?: FishSize): Promise<{ view: ShowcaseView; items: FurnitureItem[] } | null> {
    if (typeof id !== 'string' && id !== null) return null;
    const next = setShown(h.state, uid, slot, id, h.now(), size);
    const view = next && showcaseView(next, uid, weighInTarget(weekIndexOf(h.now())).id);
    if (!next || !view) return null;
    h.commit(next);
    return { view, items: h.visibleItems() };
  },

  async paintFloor(h: LocalGameAPI, roomId: number, from: { c: number; r: number }, to: { c: number; r: number }, id: string): Promise<Room | null> {
    const next = paintFloor(h.state, roomId, from, to, id);
    if (!next) return null;
    h.commit(next);
    return h.roomById(roomId);
  },

  async upgradeRoom(h: LocalGameAPI, roomId: number): Promise<Room | null> {
    const next = upgradeRoom(h.state, roomId, h.now());
    if (!next || !h.commitPaid(next)) return null;
    h.grid = h.buildGrid();
    h.tavernGrid = null;
    return h.roomById(roomId);
  },

  async restoreSpot(h: LocalGameAPI, id: string): Promise<{ room: Room; job: RestoreJob; last: boolean } | null> {
    const done = restoreSpot(h.state, id, h.now());
    if (!done || !h.commitPaid(done.state)) return null;
    h.grid = h.buildGrid(); // the pile no longer stands in the way
    h.tavernGrid = null;
    return { room: h.roomById(h.state.currentRoomId)!, job: done.job, last: done.last };
  },

  async getRoom(h: LocalGameAPI, roomId: number): Promise<Room | null> {
    return h.roomById(roomId);
  },

  room(h: LocalGameAPI): Room {
    const room = h.state.rooms.find((r) => r.id === h.state.currentRoomId);
    if (!room) throw new Error('current room missing');
    return room;
  },

  roomById(h: LocalGameAPI, roomId: number): Room | null {
    const r = h.state.rooms.find((x) => x.id === roomId);
    return r ? h.wide({ ...r }) : null;
  },

  roomItem(h: LocalGameAPI, uid: number): FurnitureItem | undefined {
    return h.state.items.find((i) => i.uid === uid && i.roomId === h.state.currentRoomId);
  },

  visibleItems(h: LocalGameAPI): FurnitureItem[] {
    const id = h.state.currentRoomId;
    return h.state.items.filter((i) => i.roomId === id || i.roomId === null).map((i) => ({ ...i }));
  },

  validAt(h: LocalGameAPI, typeId: string, at: PlaceAt): boolean {
    if (at.rot !== undefined && !(Number.isInteger(at.rot) && at.rot >= 0 && at.rot < 360 && at.rot % PLACE_FREE_ROT_STEP === 0)) return false;
    if (at.side !== undefined && at.side !== 'left' && at.side !== 'right' && at.side !== 'front') return false;
    if (at.mid !== undefined && !Number.isFinite(at.mid)) return false;
    return finitePoint(at.center) && getFurnitureType(typeId).facings.includes(at.facing);
  },

  place(h: LocalGameAPI, s: PlacingSession, snap: SnapMode): ItemsResult {
    const p = h.state.player;
    // Only inventory items are placed, so no new uid is ever needed.
    const next = confirmPlacing(h.room(), h.state.items, s, { ownerId: p.id, newUid: () => h.state.nextUid }, snap);
    if (!next) return null;
    // Hint 2: place something (after buying it).
    if (!s.origin) h.state = h.hintDone(h.state, 1);
    return h.setItems(next);
  },

  setItems(h: LocalGameAPI, items: FurnitureItem[]): FurnitureItem[] {
    // A barrel or stove that left the tavern gives its crops back to the bag.
    // C5: a showcase piece that left its room gives its shelf things back to the bag first.
    let moved = false;
    let next = returnOrphanWorks(returnOrphanStash(returnOrphanCasks(returnOrphanTaps(returnOrphanCooks(returnOrphanBrews(returnOrphanShown({ ...h.state, items }, h.now()), h.now()), h.now()), h.now()), h.now()), h.now()), h.now());
    if (h.state.currentRoomId === next.tavern.roomId) {
      h.tavernGrid = null;
      const before = next.tavern.guests;
      next = repathGuests(next, h.tavernWorld(next));
      moved = next.tavern.guests.some((g, i) => g.seated && g !== before[i]);
    }
    h.commit(next);
    if (moved) h.emitTavern({ t: 'guests', guests: h.state.tavern.guests }); // a guest went along with their chair
    h.grid = h.buildGrid();
    // The seat moved or was picked up: stand up next to it on a free spot.
    h.avatarNow();
    const w = h.walkState;
    if (w.seated !== null) {
      const item = h.roomItem(w.seated.uid);
      const a = w.avatar;
      if (!onSeat(a, item, item && getFurnitureType(item.typeId), w.seated.index)) {
        const spot = standUpSpot(h.grid, a);
        h.walkState = { ...w, avatar: { ...a, ...spot, state: 'idle' }, seated: null };
      }
    }
    return h.visibleItems();
  },

  layout(h: LocalGameAPI): SlotLayout {
    return structuredClone({ hotbar: h.state.hotbar, bag: h.state.bag });
  },

  setLayout(h: LocalGameAPI, l: SlotLayout | null): SlotLayout | null {
    if (!l) return null;
    h.commit({ ...h.state, hotbar: l.hotbar, bag: l.bag });
    return h.layout();
  },

  buildGrid(h: LocalGameAPI): NavGrid {
    // The furniture plus fixed blockers (the lakeside's water and trees), plants; ST3: blocks are walkable cells with a level.
    return buildWalkGrid(h.wide(h.room()), h.state.items, h.debugRects);
  },
};
