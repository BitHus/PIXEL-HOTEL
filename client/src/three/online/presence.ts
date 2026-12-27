// PRESENCE STORE (S1 client hook): the members of the joined space as the server sends them, and where each one is drawn at a client
// time (path playback on the server's clock through one offset, measured at space_state). The renderer (remoteAvatars3d, not built yet)
// reads avatars(now) every frame; it never decides a position itself. Pure apart from the clock passed in.
import { positionOnPath, type AvatarLook, type EmoteId, type Facing, type LiveMember, type LiveServerMessage, type LiveSpaceId, type Point } from '@pixel-hotel/shared';

export interface RemoteAvatar {
  sid: number;
  name: string;
  look: AvatarLook;
  x: number;
  y: number;
  facing: Facing;
  walking: boolean;
  seated: boolean;
  /** The seat held (furniture uid + seat index) while seated, else null (the renderer reads the seat height from it). */
  seat: { uid: number; index: number } | null;
  /** The emote playing, with its start (client ms), or null. */
  emote: { id: EmoteId; at: number } | null;
  self: boolean;
  /** NEWCOMERS VISIBLE: a player without an account or public name (name ''; drawn with the "Newcomer" label, no card). */
  newcomer?: boolean;
}

const facingOf = (a: Point, b: Point, current: Facing): Facing => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return current;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

/** The segment the walker is on at server time `t` (for the facing while walking). */
function segmentAt(path: readonly Point[], at: number, t: number, speed: number): [Point, Point] | null {
  let budget = (Math.max(0, t - at) * speed) / 1000;
  for (let i = 1; i < path.length; i++) {
    const d = Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
    if (d > budget) return [path[i - 1]!, path[i]!];
    budget -= d;
  }
  return null;
}

export class PresenceStore {
  space: LiveSpaceId | null = null;
  you: number | null = null;
  /** server ms - client ms, set at every space_state (path start times are server times). */
  private offset = 0;
  private readonly members = new Map<number, LiveMember & { emote: { id: EmoteId; at: number } | null }>();

  constructor(private readonly speed = 128) {}

  /** Feeds one server message (from LiveSocket.onMessage). `clientNow` = the client clock at arrival. */
  apply(m: LiveServerMessage, clientNow: number): void {
    switch (m.t) {
      case 'hello':
        this.you = m.you;
        return;
      case 'space_state':
        this.space = m.space;
        this.offset = m.at - clientNow;
        this.members.clear();
        for (const mem of m.members) this.members.set(mem.sid, { ...mem, emote: null });
        return;
      case 'joined':
        this.members.set(m.member.sid, { ...m.member, emote: null });
        return;
      case 'left':
        this.members.delete(m.sid);
        return;
      case 'avatar_path': {
        const mem = this.members.get(m.sid);
        if (!mem) return;
        mem.path = m.path;
        mem.at = m.at;
        mem.seat = null;
        return;
      }
      case 'sat': {
        const mem = this.members.get(m.sid);
        if (mem) {
          mem.seat = { uid: m.uid, index: m.index };
          mem.facing = m.facing;
        }
        return;
      }
      case 'emote': {
        const mem = this.members.get(m.sid);
        if (mem) mem.emote = { id: m.id, at: clientNow };
        return;
      }
      case 'error':
        // Full or gone after a reconnect: no space_state comes, so whoever stood here before would stay as a frozen figure.
        if (m.code === 'space_closed' || m.code === 'space_full' || m.code === 'no_space' || m.code === 'replaced') this.clear();
        return;
      default:
        return;
    }
  }

  clear(): void {
    this.space = null;
    this.members.clear();
  }

  get size(): number {
    return this.members.size;
  }

  /** NEWCOMERS: does the own sid stand in this space (the server made this watch socket a newcomer member here)? */
  get standing(): boolean {
    return this.you !== null && this.members.has(this.you);
  }

  /** Every member where it is at client time `clientNow` (the own avatar too, flagged `self`, so the renderer can skip it). */
  avatars(clientNow: number): RemoteAvatar[] {
    const t = clientNow + this.offset;
    return [...this.members.values()].map((m) => {
      const p = positionOnPath(m.path, m.at, t, this.speed);
      const seg = segmentAt(m.path, m.at, t, this.speed);
      const walking = seg !== null;
      const facing = seg ? facingOf(seg[0], seg[1], m.facing) : m.facing;
      return { sid: m.sid, name: m.name, look: m.look, x: p.x, y: p.y, facing, walking, seated: m.seat !== null && !walking, seat: m.seat !== null && !walking ? m.seat : null, emote: m.emote, self: m.sid === this.you, newcomer: m.newcomer === true };
    });
  }
}
