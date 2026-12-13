// 3D tavern guests: one Character per game Guest (from the GameAPI's guest list), and the mug or plate in front of a guest who
// was served. The small order mark above a guest who wants something is the WORLD MARK FAMILY's (tavernMarks.ts + core/worldMarks3d.ts; markSpot here). The view animates the paths it was given; it decides nothing.
import * as THREE from 'three';
import { walkSpacing, type Guest, type SpacingBody } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { U } from '../kit.ts';
import { guestLook3dOf } from './regularLook3d.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import { BLOCKY } from '../people/blocky/proportions.ts';
import { gestureOf, guestPose, moodOf } from './guestPose.ts';
import type { Gesture } from '../character.ts';
import { CLINK_AT_S, tableLife } from './tableLife.ts';

/** A tap this close to a guest (world px, on the ground) picks them (tap forgiveness). */
export const GUEST_PICK_PX = 26;
/** RUN 3D-5 #12: draw-only, a standing or walking guest's body keeps at least this far (world px) from the own avatar (avatars never block each other: only the drawing steps aside). */
export const GUEST_BODY_GAP_PX = 18;
/** How fast that side step eases in and out (per second). */
const GAP_RATE = 10;
/** GW-1: how fast a figure eases to the pace the spacing rule asks (per second): holding, following and walking on stay smooth. */
const PACE_RATE = 8;

/** The draw offset (world px) that keeps a guest at `pos` GUEST_BODY_GAP_PX from the avatar; zero when far enough or seated. */
export function guestGapOffset(pos: { x: number; y: number }, avatar: { x: number; y: number } | null, seated: boolean): { x: number; y: number } {
  if (!avatar || seated) return { x: 0, y: 0 };
  const dx = pos.x - avatar.x;
  const dy = pos.y - avatar.y;
  const d = Math.hypot(dx, dy);
  if (d >= GUEST_BODY_GAP_PX) return { x: 0, y: 0 };
  // Exactly on top: step aside sideways (+x), never toward nowhere.
  if (d < 1e-3) return { x: GUEST_BODY_GAP_PX, y: 0 };
  const k = (GUEST_BODY_GAP_PX - d) / d;
  return { x: dx * k, y: dy * k };
}

interface GuestView {
  /** The eased draw offset (world px) of RUN 3D-5 #12. */
  off: { x: number; y: number };
  c: Character;
  pathKey: string;
  doing: 'drink' | 'eat' | null;
  /** TAVERN 10 DEC: a short one-off (served cheer, hello and goodbye wave, an answer to the player) over the table beat until `until` (s). */
  moment: { g: Gesture; until: number } | null;
  /** The gesture the figure plays now (moment, else table beat, else eat / drink). */
  shown: Gesture | null;
  /** The seat's facing while seated (the table turn is added to it), null = not seated. */
  seatYaw: number | null;
  phase: Guest['phase'];
  /** True while the figure holds its mug up for a toast (the table's mug is hidden meanwhile). */
  toasting: boolean;
  /** GW-1: the guest's own walking speed (px/s) and the eased share of it the figure walks at now (0 = holds still). */
  speed: number;
  pace: number;
}

/** TAVERN 10 DEC moments (ms): a served guest's small cheer, the hello at the door, the goodbye wave. */
export const SERVED_CHEER_MS = 900;
export const HELLO_WAVE_MS = 1100;
export const BYE_WAVE_MS = 1500;

export class GuestViews3d {
  private readonly views = new Map<number, GuestView>();
  private readonly root = new THREE.Group();
  /** The height of the seat with this item uid (set by the tavern, which knows the room's items). */
  seatY: (uid: number) => number | undefined = () => undefined;
  /** Midwinter Lights: some guests come in warm clothes (set by the tavern while the season is on; guests already shown keep their look). */
  winter = false;
  /** TAVERN 10 DEC: a guest lifts (true) or puts back (false) the mug on the table for a toast (the tavern hides the table's mug). */
  onToastHold: (id: number, up: boolean) => void = () => {};
  /** TAVERN 10 DEC: mugs meet over (x, y) world px: `n` mugs, `round` = the whole room's toast round. */
  onClink: (x: number, y: number, n: number, round: boolean) => void = () => {};
  private guests: readonly Guest[] = [];
  private now = 0;
  private readonly rung = new Set<string>();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }

  /** Guests show only while the player is in the tavern. */
  setVisible(on: boolean): void {
    this.root.visible = on;
  }

  /**
   * The player is back in the tavern: only the current place is stepped, so while they were away (a crypt run, the hotel) the
   * figures did not walk. Put every figure where the game state has the guest now (the shared clock kept stepping), then
   * re-pose; else they all stand at the door and queue along old paths.
   */
  snapToState(guests: readonly Guest[]): void {
    for (const g of guests) {
      const v = this.views.get(g.id);
      if (!v) continue;
      v.c.stop();
      v.c.seated = false;
      v.c.pos = { x: g.x, y: g.y };
      v.pathKey = '';
    }
    this.sync(guests);
  }

  /** Shows these guests (call with every 'guests' event and after a refresh). */
  sync(guests: readonly Guest[]): void {
    const seen = new Set<number>();
    for (const g of guests) {
      seen.add(g.id);
      let v = this.views.get(g.id);
      if (!v) {
        const c = new Character(guestLook3dOf(g, this.winter), { x: g.x, y: g.y }, g.speed);
        this.root.add(c.root);
        v = { off: { x: 0, y: 0 }, c, pathKey: '', doing: null, moment: null, shown: null, seatYaw: null, phase: g.phase, toasting: false, speed: g.speed, pace: 1 };
        this.views.set(g.id, v);
        // TAVERN 10 DEC: a hello wave from the door.
        if (g.phase === 'enter' || g.phase === 'line') this.momentOf(v, 'wave', HELLO_WAVE_MS);
      }
      // TAVERN 10 DEC: a happy guest waves goodbye as they get up (one who called out or frowned just goes).
      if (g.phase === 'leave' && v.phase !== 'leave' && moodOf(g) !== 'sad') this.momentOf(v, 'wave', BYE_WAVE_MS);
      v.phase = g.phase;
      this.pose(v, g);
      v.c.setMood(moodOf(g));
      v.doing = gestureOf(g);
      if (!g.seated) v.seatYaw = null;
    }
    this.guests = guests;
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      if (v.toasting) this.onToastHold(id, false);
      this.root.remove(v.c.root);
      v.c.dispose();
      this.views.delete(id);
    }
  }

  private pose(v: GuestView, g: Guest): void {
    const p = guestPose(g);
    const c = v.c;
    if (p.kind === 'walk') {
      const last = p.path[p.path.length - 1]!;
      const key = `${p.path.length}:${last.x}:${last.y}`;
      // Only a NEW path restarts the walk (the same path read again would pull the guest back to points already passed).
      if (key !== v.pathKey) c.walk([c.pos, ...p.path]);
      v.pathKey = key;
      return;
    }
    v.pathKey = '';
    const far = Math.hypot(c.pos.x - p.at.x, c.pos.y - p.at.y) > 2;
    if (p.kind === 'sit') {
      v.seatYaw = p.yaw;
      if (c.seated && !far) return;
      const y = g.seat ? this.seatY(g.seat.uid) : undefined;
      if (far) c.walk([c.pos, p.at], () => c.sit(p.at, p.yaw, y));
      else c.sit(p.at, p.yaw, y);
      return;
    }
    if (far && !c.walking) c.walk([c.pos, p.at], () => c.face(p.yaw));
    else if (!far) {
      if (c.seated) c.pos = { ...p.at };
      c.seated = false;
      c.face(p.yaw);
    }
  }

  /** Animates walking; `avatar` = the own avatar's feet (world px). The order marks are the world mark family's (tavernMarks.ts, drawn by core/worldMarks3d.ts). */
  update(dt: number, t: number, avatar: { x: number; y: number } | null = null): void {
    const ease = Math.min(1, dt * GAP_RATE);
    this.now = t;
    this.tableBeats(t);
    this.spacing(dt);
    for (const v of this.views.values()) {
      v.c.update(dt, t);
      const r = v.c.root;
      // RUN 3D-5 #12: never drawn inside the avatar (the guest's game position is unchanged).
      const goal = guestGapOffset(v.c.pos, avatar, v.c.seated);
      v.off.x += (goal.x - v.off.x) * ease;
      v.off.y += (goal.y - v.off.y) * ease;
      if (Math.abs(v.off.x) + Math.abs(v.off.y) > 0.01) {
        r.position.x += v.off.x / U;
        r.position.z += v.off.y / U;
      }
    }
  }

  /**
   * GW-1: the figures follow, hold and give way by the game's own spacing rule (shared guestSpacing.ts walkSpacing) on where they are DRAWN,
   * so two figures never walk into each other between the game's guest updates. A step aside arrives as a new path from the game.
   */
  private spacing(dt: number): void {
    const bodies: SpacingBody[] = [];
    for (const [id, v] of this.views) bodies.push({ id, x: v.c.pos.x, y: v.c.pos.y, path: v.c.route, speed: v.speed, seated: v.c.seated });
    const calls = walkSpacing(bodies);
    for (const [id, v] of this.views) {
      const call = calls.get(id);
      const want = !call || call.side ? 1 : call.factor;
      // Slowing down eases quicker than speeding up again (so a hold lands a body apart, the walk on starts soft).
      v.pace += (want - v.pace) * Math.min(1, dt * (want < v.pace ? PACE_RATE * 2 : PACE_RATE));
      if (want === 0 && v.pace < 0.02) v.pace = 0;
      v.c.speed = v.speed * v.pace;
    }
  }

  private momentOf(v: GuestView, g: Gesture, ms: number): void {
    v.moment = { g, until: this.now + ms / 1000 };
  }

  /** TAVERN 10 DEC: a guest was just served: a small cheer before the first sip. */
  served(id: number): void {
    const v = this.views.get(id);
    if (v) this.momentOf(v, 'cheer', SERVED_CHEER_MS);
  }

  /**
   * TAVERN 10 DEC TABLE LIFE (tableLife.ts): who plays what now. A moment wins, then the table beat (talk, laugh, toast with the mug in
   * hand), else eating or drinking; seated guests turn their shoulders toward whom they talk to. A toast rings its clink once.
   */
  private tableBeats(t: number): void {
    const life = tableLife(this.guests, t);
    for (const [id, v] of this.views) {
      if (v.moment && t >= v.moment.until) v.moment = null;
      const beat = life.beats.get(id);
      const want: Gesture | null = v.moment?.g ?? beat?.g ?? v.doing;
      if (want !== v.shown) {
        v.c.gesture((v.shown = want));
        const up = want === 'toast';
        if (up !== v.toasting) {
          v.toasting = up;
          v.c.hold(up ? 'mug' : null);
          this.onToastHold(id, up);
        }
      }
      if (v.c.seated && v.seatYaw !== null) v.c.face(v.seatYaw + (beat?.turn ?? 0));
    }
    if (!this.root.visible) return;
    for (const k of life.toasts) {
      if (this.rung.has(k.key) || t - k.startS < CLINK_AT_S) continue;
      this.rung.add(k.key);
      if (this.rung.size > 64) this.rung.delete(this.rung.values().next().value!);
      this.onClink(k.x, k.y, k.n, k.round);
    }
  }

  /** The guest under the ray, or the nearest one within GUEST_PICK_PX of the ground point (world px). */
  pick(ray: THREE.Raycaster, ground: { x: number; y: number } | null): number | null {
    let best: { id: number; d: number } | null = null;
    for (const [id, v] of this.views) {
      const hit = ray.intersectObject(v.c.root, true)[0];
      if (hit && (!best || hit.distance < best.d)) best = { id, d: hit.distance };
    }
    if (best) return best.id;
    if (!ground) return null;
    let near: { id: number; d: number } | null = null;
    for (const [id, v] of this.views) {
      const d = Math.hypot(v.c.pos.x - ground.x, v.c.pos.y - ground.y);
      if (d <= GUEST_PICK_PX && (!near || d < near.d)) near = { id, d };
    }
    return near?.id ?? null;
  }

  /** Where a guest stands (world units, head height), for effects. */
  /** Where a guest's order mark hangs from (world units): over the head it has now (standing or seated), clear of the hat zone, at the drawn spot. */
  markSpot(id: number, out: THREE.Vector3): THREE.Vector3 | null {
    const v = this.views.get(id);
    if (!v) return null;
    const r = v.c.root.position;
    return out.set(r.x, floatAbove(v.c.headTopY()), r.z);
  }

  headOf(id: number): THREE.Vector3 | null {
    const v = this.views.get(id);
    return v ? new THREE.Vector3(v.c.pos.x / U, v.c.headTopY() + BLOCKY.headH * 0.4, v.c.pos.y / U) : null;
  }

  /** A small answer to the player's cheer or wave: up to `count` of the nearest idle guests (within `range` px) play `g` for a moment. */
  react(from: { x: number; y: number }, count: number, g: 'cheer' | 'wave', range = 360): void {
    if (!this.root.visible) return;
    const near = [...this.views.values()]
      .filter((v) => v.doing === null)
      .map((v) => ({ v, d: Math.hypot(v.c.pos.x - from.x, v.c.pos.y - from.y) }))
      .filter((o) => o.d <= range)
      .sort((a, b) => a.d - b.d);
    for (const o of near.slice(0, count)) this.momentOf(o.v, g, 1600);
  }

  get count(): number {
    return this.views.size;
  }
}
