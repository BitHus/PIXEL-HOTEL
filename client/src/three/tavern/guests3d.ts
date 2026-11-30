// 3D tavern guests: one Character per game Guest (from the GameAPI's guest list), the small marker above a guest who wants
// something (a dot in the drink's colour or a tiny plate; it pulses while a matching mug is on the tray) and the mug or plate
// in front of a guest who was served. The view animates the paths it was given; it decides nothing.
import * as THREE from 'three';
import type { Guest, MaterialId } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { ball, U } from '../kit.ts';
import { itemModel } from '../room/itemModel.ts';
import { SURFACE_Y } from '../models.ts';
import { lookOf } from '../people/look3d.ts';
import { gestureOf, guestPose, moodOf, servedItem, wantedItem } from './guestPose.ts';

/** A tap this close to a guest (world px, on the ground) picks them (tap forgiveness). */
export const GUEST_PICK_PX = 26;

interface GuestView {
  c: Character;
  pathKey: string;
  marker: THREE.Group | null;
  markerFor: MaterialId | null;
  served: THREE.Group | null;
  servedFor: MaterialId | null;
  bar: boolean;
  doing: 'drink' | 'eat' | null;
}

export class GuestViews3d {
  private readonly views = new Map<number, GuestView>();
  private readonly root = new THREE.Group();
  /** The height of the seat with this item uid (set by the tavern, which knows the room's items). */
  seatY: (uid: number) => number | undefined = () => undefined;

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
        const c = new Character(lookOf(g.look), { x: g.x, y: g.y }, g.speed);
        this.root.add(c.root);
        v = { c, pathKey: '', marker: null, markerFor: null, served: null, servedFor: null, bar: false, doing: null };
        this.views.set(g.id, v);
      }
      v.bar = g.kind2 === 'bar';
      this.pose(v, g);
      v.c.setMood(moodOf(g));
      const doing = gestureOf(g);
      if (doing !== v.doing) v.c.gesture((v.doing = doing));
      this.markers(v, g);
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      this.root.remove(v.c.root);
      if (v.marker) this.root.remove(v.marker);
      if (v.served) this.root.remove(v.served);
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
      if (want) {
        const m = new THREE.Group();
        ball(m, 0.2, 'cream', 0, 0, 0, 2);
        const icon = itemModel(want);
        icon.scale.setScalar(0.9);
        icon.position.set(0, -0.08, 0.17);
        m.add(icon);
        v.marker = m;
        this.root.add(m);
      }
      v.markerFor = want;
    }
    const served = servedItem(g);
    if (served !== v.servedFor) {
      if (v.served) this.root.remove(v.served);
      v.served = served ? itemModel(served) : null;
      if (v.served) this.root.add(v.served);
      v.servedFor = served;
    }
  }

  /** Animates walking and the markers; `pulse` = the guests a mug on the tray can serve. */
  update(dt: number, t: number, cameraYaw: number, pulse: ReadonlySet<number>): void {
    for (const [id, v] of this.views) {
      v.c.update(dt, t);
      const r = v.c.root;
      if (v.marker) {
        const s = pulse.has(id) ? 1 + Math.sin(t * 9) * 0.18 : 1;
        v.marker.scale.setScalar(s);
        v.marker.position.set(r.position.x, 2.3 + Math.sin(t * 3 + id) * 0.06, r.position.z);
        v.marker.rotation.y = cameraYaw;
      }
      if (v.served) {
        const yaw = r.rotation.y;
        const reach = v.bar ? 0.55 : 0.72;
        v.served.position.set(r.position.x + Math.sin(yaw) * reach, v.bar ? SURFACE_Y.bar ?? 1.12 : SURFACE_Y.table ?? 0.82, r.position.z + Math.cos(yaw) * reach);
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
    return v ? new THREE.Vector3(v.c.pos.x / U, 1.9, v.c.pos.y / U) : null;
  }

  get count(): number {
    return this.views.size;
  }
}
