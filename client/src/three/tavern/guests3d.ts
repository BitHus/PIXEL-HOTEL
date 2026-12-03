// 3D tavern guests: one Character per game Guest (from the GameAPI's guest list), the small marker above a guest who wants
// something (a dot in the drink's colour or a tiny plate; it pulses and wears a GREEN RING while a matching mug is on the tray) and the mug or plate
// in front of a guest who was served. The view animates the paths it was given; it decides nothing.
import * as THREE from 'three';
import { paletteColor, type Guest, type MaterialId } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { ball, U } from '../kit.ts';
import { itemModel } from '../room/itemModel.ts';
import { guestLook3d } from '../people/guestDress3d.ts';
import { floatAbove, MARKER_LIFT } from '../people/blocky/heights.ts';
import { BLOCKY } from '../people/blocky/proportions.ts';
import { gestureOf, guestPose, moodOf, wantedItem } from './guestPose.ts';

/** A tap this close to a guest (world px, on the ground) picks them (tap forgiveness). */
export const GUEST_PICK_PX = 26;
/** RUN 3D-5 #12: draw-only, a standing or walking guest's body keeps at least this far (world px) from the own avatar (avatars never block each other: only the drawing steps aside). */
export const GUEST_BODY_GAP_PX = 18;
/** SERVING LOOP 4 DEC: the green ring around an order marker the tray can serve (the green of a ready chip): radius, tube (world units). */
const READY_RING_R = 0.27;
const READY_RING_TUBE = 0.035;
let readyRingMat: THREE.Material | null = null;
function readyRing(): THREE.Mesh {
  readyRingMat ??= new THREE.MeshBasicMaterial({ color: paletteColor('lime'), toneMapped: false });
  const m = new THREE.Mesh(new THREE.TorusGeometry(READY_RING_R, READY_RING_TUBE, 4, 20), readyRingMat);
  m.name = 'ready-ring';
  m.visible = false;
  return m;
}
/** How fast that side step eases in and out (per second). */
const GAP_RATE = 10;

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
  marker: THREE.Group | null;
  /** The green ring of the marker (shown while the tray can serve this guest). */
  ring: THREE.Mesh | null;
  markerFor: MaterialId | null;
  doing: 'drink' | 'eat' | null;
}

export class GuestViews3d {
  private readonly views = new Map<number, GuestView>();
  private readonly root = new THREE.Group();
  /** The height of the seat with this item uid (set by the tavern, which knows the room's items). */
  seatY: (uid: number) => number | undefined = () => undefined;
  /** Midwinter Lights: some guests come in warm clothes (set by the tavern while the season is on; guests already shown keep their look). */
  winter = false;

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
        const c = new Character(guestLook3d(g.look, this.winter), { x: g.x, y: g.y }, g.speed);
        this.root.add(c.root);
        v = { off: { x: 0, y: 0 }, c, pathKey: '', marker: null, ring: null, markerFor: null, doing: null };
        this.views.set(g.id, v);
      }
      this.pose(v, g);
      v.c.setMood(moodOf(g));
      const doing = gestureOf(g);
      if (doing !== v.doing) v.c.gesture((v.doing = doing));
      this.markers(v, g);
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.root.remove(v.c.root);
      v.c.dispose();
      if (v.marker) this.root.remove(v.marker);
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

  private markers(v: GuestView, g: Guest): void {
    const want = wantedItem(g);
    if (want !== v.markerFor) {
      if (v.marker) this.root.remove(v.marker);
      v.marker = null;
      v.ring = null;
      if (want) {
        const m = new THREE.Group();
        ball(m, 0.2, 'cream', 0, 0, 0, 2);
        const icon = itemModel(want);
        icon.scale.setScalar(0.9);
        icon.position.set(0, -0.08, 0.17);
        m.add(icon);
        v.ring = readyRing();
        m.add(v.ring);
        v.marker = m;
        this.root.add(m);
      }
      v.markerFor = want;
    }
  }

  /** Animates walking and the markers; `pulse` = the guests a mug on the tray can serve; `avatar` = the own avatar's feet (world px). */
  update(dt: number, t: number, cameraYaw: number, pulse: ReadonlySet<number>, avatar: { x: number; y: number } | null = null): void {
    const ease = Math.min(1, dt * GAP_RATE);
    for (const [id, v] of this.views) {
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
      if (v.marker) {
        const ready = pulse.has(id);
        const s = ready ? 1 + Math.sin(t * 9) * 0.18 : 1;
        if (v.ring) v.ring.visible = ready;
        v.marker.scale.setScalar(s);
        // DOLL HEIGHTS: over the head it has now (standing or seated), clear of the hat zone.
        v.marker.position.set(r.position.x, floatAbove(v.c.headTopY()) + MARKER_LIFT + Math.sin(t * 3 + id) * 0.06, r.position.z);
        v.marker.rotation.y = cameraYaw;
      }
    }
  }

  /** The guest under the ray, or the nearest one within GUEST_PICK_PX of the ground point (world px). */
  pick(ray: THREE.Raycaster, ground: { x: number; y: number } | null): number | null {
    let best: { id: number; d: number } | null = null;
    for (const [id, v] of this.views) {
      const hit = ray.intersectObject(v.c.root, true)[0] ?? (v.marker ? ray.intersectObject(v.marker, true)[0] : undefined);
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
    for (const o of near.slice(0, count)) o.v.c.gesture(g, 1600);
  }

  get count(): number {
    return this.views.size;
  }
}
