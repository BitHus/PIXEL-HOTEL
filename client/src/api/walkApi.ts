// LocalGameAPI helpers: walking. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import {
  isParkRoom,
  parkArrival,
  AVATAR_START_FROM_BOTTOM,
  NAV_CELL,
  doorX,
  doorY,
  APPROACH_REACH_PX,
  behindPoint,
  findPath,
  getFurnitureType,
  planSit,
  safeStandSpot,
  standUpSpot,
  walkAvatar,
  walkPathSafe,
  type ServeResult,
  type Avatar,
  type Point,
  type SitResult,
  HOTEL_WALK_SPEED,
  bonusesOf,
  walkSpeedIn,
  barSpots,
  buildNavGrid,
  doorStartSpot,
  guestZones,
  kitchenZone,
  npcGrid,
  roomBlockers,
  tavernSeats,
} from '@pixel-hotel/shared';
import { finitePoint, type WalkState } from './apiShared.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

/** This walk took the place of a tavern errand: it ends now, not at the next clock tick, so a tap right after it counts. */
function endErrand(h: LocalGameAPI): void {
  if (h.errand) h.dropServe();
}

export const walkApi = {
  async walk(h: LocalGameAPI, to: Point): Promise<Point[] | null> {
    if (!finitePoint(to)) return null;
    const avatar = h.standingAvatar(to);
    // O18: from a seat (or a shut pocket) the walk stands up on a cell the door reaches, never stuck.
    const path = walkPathSafe(h.grid, avatar, to, walkApi.doorAnchor(h));
    if (!path) return null;
    h.walkState = { avatar: { ...avatar, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null };
    endErrand(h);
    return path;
  },

  async stopWalk(h: LocalGameAPI, at: Point): Promise<void> {
    if (!finitePoint(at)) return;
    const a = h.walkState.avatar;
    if (a.state === 'sit' || a.state === 'lie') return;
    h.walkState = { avatar: { ...a, x: at.x, y: at.y, state: 'idle' }, path: [], at: h.now(), sitOn: null, seated: null };
    endErrand(h);
  },

  async sit(h: LocalGameAPI, uid: number, tap?: Point): Promise<SitResult | null> {
    const item = h.roomItem(uid);
    if (!item || (tap !== undefined && !finitePoint(tap))) return null;
    const type = getFurnitureType(item.typeId);
    const avatar = h.standingAvatar(item);
    // Seats taken by others: the tavern's guests (other players come in step 10).
    const taken = h.state.currentRoomId === h.state.tavern.roomId ? h.state.tavern.guests.flatMap((c) => (c.seat?.uid === uid ? [c.seat.index] : [])) : [];
    // O18: from another seat (a blocked cell) or a shut pocket, plan from the cell the avatar stands up on.
    const stand = safeStandSpot(h.grid, avatar, walkApi.doorAnchor(h));
    const moved = stand.x !== avatar.x || stand.y !== avatar.y;
    const plan = planSit(h.grid, stand, item, type, tap ?? null, taken);
    if (!plan) return null;
    const seat = plan.seat;
    const path = moved ? [{ x: avatar.x, y: avatar.y }, ...plan.path] : plan.path;
    h.walkState = { avatar: { ...avatar, state: 'walk' }, path: path.slice(1), at: h.now(), sitOn: { uid, seat }, seated: null };
    endErrand(h);
    return { path, seat };
  },

  async serve(h: LocalGameAPI, uid: number): Promise<ServeResult | null> {
    const counter = h.roomItem(uid);
    if (!counter) return null;
    const type = getFurnitureType(counter.typeId);
    if (!type.servedFromBehind) return null;
    const avatar = h.standingAvatar(counter);
    const spot = behindPoint(counter, type);
    const path = findPath(h.grid, avatar, spot);
    const end = path?.[path.length - 1];
    if (!path || !end || Math.hypot(end.x - spot.x, end.y - spot.y) > APPROACH_REACH_PX) return null;
    const facing = counter.facing;
    const at = { uid, x: counter.x, y: counter.y, facing };
    h.walkState = { avatar: { ...avatar, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null, serveAt: at };
    endErrand(h);
    return { path, facing };
  },

  /** Where the own avatar is now (it walks by time), and sits down when it reached a seat. */
  /**
   * The avatar ready to walk. Out of bed (fix after 9e): a lying avatar is in the middle of the
   * bed, so a walk that started there went on under the bed's drawing and the avatar was gone for
   * a second. It now stands up next to the bed at once: on the free spot nearest the bed, on the
   * side it is going to (`toward`).
   */
  standingAvatar(h: LocalGameAPI, toward: Point): Avatar {
    const a = h.avatarNow();
    if (a.state !== 'lie') return a;
    const d = Math.hypot(toward.x - a.x, toward.y - a.y) || 1;
    const lean = { x: a.x + ((toward.x - a.x) / d) * NAV_CELL, y: a.y + ((toward.y - a.y) / d) * NAV_CELL };
    const spot = standUpSpot(h.grid, lean);
    const standing: Avatar = { ...a, ...spot, state: 'idle' };
    h.walkState = { ...h.walkState, avatar: standing, path: [], at: h.now(), sitOn: null, seated: null };
    return standing;
  },

  avatarNow(h: LocalGameAPI): Avatar {
    const w = h.walkState;
    const now = h.now();
    if (w.avatar.state === 'sit' || w.avatar.state === 'lie') return w.avatar;
    const r = walkAvatar(w.avatar, w.path, Math.max(0, now - w.at), walkSpeedIn(HOTEL_WALK_SPEED, h.room().kind, bonusesOf(h.state.player)));
    let next: WalkState = { ...w, avatar: r.avatar, path: r.path, at: now };
    if (r.path.length === 0 && w.sitOn) {
      const { x, y, facing, pose, index } = w.sitOn.seat;
      next = { ...next, avatar: { ...r.avatar, x, y, facing, state: pose }, sitOn: null, seated: { uid: w.sitOn.uid, index } };
    }
    if (r.path.length === 0 && w.serveAt) {
      // Behind the counter: face it and take payments.
      next = { ...next, avatar: { ...next.avatar, facing: w.serveAt.facing }, serveAt: null, serving: w.serveAt };
    }
    h.walkState = next;
    return next.avatar;
  },

  /** O18: the anchor of the current room (where doorWalk puts the avatar): every cell it reaches is a safe place to stand up on. */
  doorAnchor(h: LocalGameAPI): Point {
    const room = h.wide(h.room());
    if (isParkRoom(room)) return parkArrival(room);
    return { x: doorX(room), y: doorY(room) - AVATAR_START_FROM_BOTTOM };
  },

  /** The own avatar standing in the door zone of the current room. */
  doorWalk(h: LocalGameAPI): WalkState {
    const room = h.room();
    const p = h.state.player;
    const door = walkApi.doorAnchor(h);
    const avatar: Avatar = {
      id: p.id,
      name: p.name,
      look: { ...h.state.look },
      roomId: room.id,
      ...(room.id === h.state.tavern.roomId ? walkApi.tavernStart(h, door) : door),
      facing: 'up',
      state: 'idle',
    };
    return { avatar, path: [], at: h.now(), sitOn: null, seated: null };
  },

  /** T13B-10: in the tavern the avatar comes in beside the door, off the guests' ways in and out (shared doorStartSpot). */
  tavernStart(h: LocalGameAPI, door: Point): Point {
    const room = h.room();
    const items = h.state.items;
    const grid = buildNavGrid(room, roomBlockers(room, items));
    const guests = npcGrid(grid, guestZones(items, room));
    const targets: Point[] = [...tavernSeats(items, room.id, kitchenZone(room)), ...barSpots(items, room, guests)].map((t) => ({ x: t.x, y: t.y }));
    return doorStartSpot(room, grid, guests, targets, door);
  },

  /** Where avatars stand still in the current room: the own avatar, and the tavern's guests. */
  standingPoints(h: LocalGameAPI): Point[] {
    const me = h.avatarNow();
    const out: Point[] = h.walkState.path.length === 0 ? [{ x: me.x, y: me.y }] : [];
    if (h.state.currentRoomId === h.state.tavern.roomId) {
      for (const g of h.state.tavern.guests) if (g.path.length === 0) out.push({ x: g.x, y: g.y });
    }
    return out;
  },
};
