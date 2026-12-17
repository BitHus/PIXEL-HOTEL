// ONE SHARED SPACE (S1 presence core; owner 4 Dec: the square, the hotel and a visited room all use this). Members, server-owned
// positions (a path + its start time), seats and the per-member emote gap. No sockets here: every method takes `now` and answers
// what to broadcast, so it is tested without a network (space.test.ts). The hub (hub.ts) sends the answers.

import {
  facingFor, LIVE_EMOTE_GAP_MS, LIVE_SPACE_MAX, liveFloorFrom, liveSitWalk, liveWalk, positionOnPath, type AvatarLook, type EmoteId, type Facing, type LiveErrorCode,
  type LiveMember, type LiveSpaceDef, type Point,
} from '@pixel-hotel/shared';

interface MemberState {
  sid: number;
  accountId: number;
  name: string;
  look: AvatarLook;
  path: Point[];
  at: number;
  facing: Facing;
  seat: { uid: number; index: number } | null;
  lastEmote: number;
  /** NEWCOMERS VISIBLE: a nameless member without an account (accountId 0, name ''). */
  newcomer: boolean;
}

export type SpaceResult<T> = ({ ok: true } & T) | { ok: false; code: LiveErrorCode };

const endFacing = (path: readonly Point[], current: Facing): Facing => {
  const a = path[path.length - 2];
  const b = path[path.length - 1];
  return a && b ? facingFor(b.x - a.x, b.y - a.y, current) : current;
};

export class LiveSpace {
  readonly members = new Map<number, MemberState>();

  constructor(
    readonly def: LiveSpaceDef,
    readonly cap: number = LIVE_SPACE_MAX,
  ) {}

  get size(): number {
    return this.members.size;
  }

  /** NEWCOMERS VISIBLE: newcomer members here (they have their own cap; account players never wait for them). */
  get newcomers(): number {
    let n = 0;
    for (const m of this.members.values()) if (m.newcomer) n++;
    return n;
  }

  view(m: MemberState): LiveMember {
    const v: LiveMember = { sid: m.sid, name: m.name, look: m.look, path: m.path, at: m.at, facing: m.facing, seat: m.seat };
    if (m.newcomer) v.newcomer = true;
    return v;
  }

  views(): LiveMember[] {
    return [...this.members.values()].map((m) => this.view(m));
  }

  hasAccount(accountId: number): boolean {
    for (const m of this.members.values()) if (m.accountId === accountId) return true;
    return false;
  }

  /** A new member stands at the arrival point. */
  join(input: { sid: number; accountId: number; name: string; look: AvatarLook }, now: number): SpaceResult<{ member: LiveMember }> {
    if (this.members.has(input.sid)) return { ok: false, code: 'bad_message' };
    // Account players count only themselves: newcomers never take their places.
    if (this.members.size - this.newcomers >= this.cap) return { ok: false, code: 'space_full' };
    return { ok: true, member: this.add({ ...input, newcomer: false }, now) };
  }

  /** NEWCOMERS VISIBLE: a nameless member without an account (its own cap per space), at the arrival point like everyone. */
  joinNewcomer(input: { sid: number; look: AvatarLook }, now: number, cap: number): SpaceResult<{ member: LiveMember }> {
    if (this.members.has(input.sid)) return { ok: false, code: 'bad_message' };
    if (this.newcomers >= cap) return { ok: false, code: 'space_full' };
    return { ok: true, member: this.add({ sid: input.sid, accountId: 0, name: '', look: input.look, newcomer: true }, now) };
  }

  private add(input: { sid: number; accountId: number; name: string; look: AvatarLook; newcomer: boolean }, now: number): LiveMember {
    const a = this.def.arrival;
    const m: MemberState = { ...input, path: [{ x: a.x, y: a.y }], at: now, facing: 'up', seat: null, lastEmote: -Infinity };
    this.members.set(input.sid, m);
    return this.view(m);
  }

  leave(sid: number): boolean {
    return this.members.delete(sid);
  }

  /** Where a member is at `now` (on its path). */
  position(sid: number, now: number): Point | null {
    const m = this.members.get(sid);
    return m ? positionOnPath(m.path, m.at, now) : null;
  }

  /** Walks from where the member is now; a target off the map or unreachable is refused (bad_path). Leaves a seat. */
  walk(sid: number, to: Point, now: number): SpaceResult<{ path: Point[]; at: number }> {
    const m = this.members.get(sid);
    if (!m) return { ok: false, code: 'not_in_space' };
    const at = positionOnPath(m.path, m.at, now);
    // L2e S2: up from a park bench (a FIXED seat off the walk grid): the walk plans from the stand cell in front, the seat leads it.
    const from = liveFloorFrom(this.def, at, m.seat);
    const walked = liveWalk(this.def, from, to);
    if (!walked) return { ok: false, code: 'bad_path' };
    const path = from === at ? walked : [at, ...walked];
    m.path = path;
    m.at = now;
    m.seat = null;
    m.facing = endFacing(path, m.facing);
    return { ok: true, path, at: now };
  }

  /** Walks onto a seat that nobody else holds (the seat is held from the request on). */
  sit(sid: number, uid: number, index: number, now: number): SpaceResult<{ path: Point[]; at: number; spot: { x: number; y: number; facing: Facing } }> {
    const m = this.members.get(sid);
    if (!m) return { ok: false, code: 'not_in_space' };
    for (const o of this.members.values()) if (o.sid !== sid && o.seat && o.seat.uid === uid && o.seat.index === index) return { ok: false, code: 'seat_taken' };
    const at = positionOnPath(m.path, m.at, now);
    const from = liveFloorFrom(this.def, at, m.seat);
    const w = liveSitWalk(this.def, from, uid, index);
    if (!w) return { ok: false, code: 'no_seat' };
    m.path = from === at ? w.path : [at, ...w.path];
    m.at = now;
    m.seat = { uid, index };
    m.facing = w.spot.facing;
    return { ok: true, path: w.path, at: now, spot: { x: w.spot.x, y: w.spot.y, facing: w.spot.facing } };
  }

  /** True = broadcast it; a second emote within LIVE_EMOTE_GAP_MS is dropped quietly. */
  emote(sid: number, _id: EmoteId, now: number): boolean {
    const m = this.members.get(sid);
    if (!m || now - m.lastEmote < LIVE_EMOTE_GAP_MS) return false;
    m.lastEmote = now;
    return true;
  }
}
