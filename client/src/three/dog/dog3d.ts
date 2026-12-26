// YOUR DOG (shared dog.ts; adopted at Maud's corner, dogCorner3d.ts): it walks behind you along your own footsteps in every room, on the
// square, the park, the beach and your land (it is drawn in whatever scene your doll stands in) and stays out of the mine and the crypt.
// In your tavern it goes and rests by the fire, away from the cat's rug. Outdoors it now and then stops, sniffs and digs something up
// (GameAPI.dogDig: the rules and the daily limit live there). A tap pets it, with Rename in the line. Where it stands is never saved.
import * as THREE from 'three';
import { buildNavGrid, catStools, doorY, doorZoneRect, dogOf, getMaterialType, rankOf, roomBlockers, type DogPlace, type GameAPI, type MaterialId, type NavGrid, type Player, type Point } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Sfx3d } from '../audio/audioMap3d.ts';
import { napRugs } from '../cat/catNap.ts';
import { reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { easeToward, pushTrail, trailPoint, type TrailPoint } from '../pet/companionTrail.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { DogBody, type DogMode } from './dogBody3d.ts';
import { dogStart } from './dogCorner3d.ts';
import { dogNameField, NAME_RULE } from './dogName.ts';
import { dogRestPath } from './dogRest.ts';

const MAX_DT = 0.1;
const FOLLOW_RATE = 6;
const TURN_RATE = 9;
/** Once you stand still (s) it comes and sits beside you, on the screen's left or right (units): never hidden behind your doll. */
const BESIDE_AFTER_S = 0.45;
const BESIDE = 0.95;
/** Speed (units a second) of a full trot, and of its own walk to the fire. */
const FULL_SPEED = 3;
const WALK_SPEED = 1.7;
/** It keeps this far from you, the cat and a carnival pet (units). */
const ELBOW = 0.74;
/** How far behind you it walks along your footsteps (units): its nose stays off your heels. */
const GAP = 1.2;
/** With a carnival pet out it walks behind that one. */
const GAP_WITH_PET = 1.75;
/** It sits down after standing this long (s). */
const SIT_AFTER_S = 1.6;
/** Seconds outdoors between two tries to dig, and how long it sniffs and digs. */
const DIG_EVERY_S: readonly [number, number] = [35, 80];
const SNIFF_S = 1.3;
const DIG_S = 1.7;
/** A tap on the land: this close to the dog on the screen (px). */
const TAP_PX = 30;

export interface Dog3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  me: OwnAvatar3d;
  view: RoomView3d;
  toast: Toast;
  sfx(name: Sfx3d): void;
  /** A run (mine, crypt) owns the screen: no dog. */
  away(): boolean;
  /** Your land is on screen. */
  onLand(): boolean;
  /** Where it could dig now (null = indoors, in town). */
  place(): DogPlace | null;
  /** Fishing, a panel, building: it does not start to dig. */
  busy(): boolean;
  cat(): { x: number; y: number } | null;
  pet(): { x: number; z: number } | null;
  guestUnder(ray: THREE.Raycaster): boolean;
  /** The way to the camera over the ground (radians, 0 = +z). */
  yaw(): number;
  /** Your land: a dog can stand here. */
  landFree(x: number, y: number, z: number): boolean;
  /** Something came into the bag. */
  found(): void;
}

/** 'a bone', 'some clay': a find in the middle of a sentence. */
export function dugName(item: MaterialId): string {
  const name = getMaterialType(item).name.toLowerCase();
  return `${['bone', 'pine_bough', 'turnip_seed'].includes(item) ? 'a' : 'some'} ${name}`;
}

export function setupDog3d(h: Dog3dHooks) {
  let name: string | null = null;
  let body: DogBody | null = null;
  const at = { x: 0, y: 0, z: 0 };
  let yaw = 0;
  let speed = 0;
  let stood = 0;
  const trail: TrailPoint[] = [];
  let last = -1;
  let t = 0;
  /** The dig: seconds into it (-1 = none), where, and the wait until the next try. */
  let digT = -1;
  let digAt: DogPlace = 'woods';
  let digWait = nextWait();
  /** The tavern: its way to the fire and what it was planned for. */
  let rest: { path: Point[]; items: unknown; room: unknown } | null = null;
  let grid: { g: NavGrid; items: unknown; room: unknown } | null = null;
  /** You: standing still since (s), where you were, and the spot beside you it goes to (null = none is free). */
  let meStood = 0;
  const meWas = { x: 0, z: 0 };
  let wasAngling = false;
  let beside: { x: number; z: number } | null | undefined;

  function nextWait(): number {
    return DIG_EVERY_S[0] + Math.random() * (DIG_EVERY_S[1] - DIG_EVERY_S[0]);
  }

  function onPlayer(p: Player): void {
    name = dogOf(p)?.name ?? null;
    if (name === null && body) {
      body.dispose();
      body = null;
    }
  }

  /** The walk map of the room you are in (made again when the room or its pieces change). */
  function floor(): NavGrid {
    const { room, items } = h.view;
    if (grid?.room !== room || grid.items !== items) grid = { g: buildNavGrid(room, roomBlockers(room, items)), items, room };
    return grid.g;
  }
  function free(x: number, y: number, z: number): boolean {
    if (h.onLand()) return h.landFree(x, y, z);
    const g = floor();
    const [c, r] = [Math.floor((x * U) / g.cell), Math.floor((z * U) / g.cell)];
    return c >= 0 && r >= 0 && c < g.cols && r < g.rows && !g.blocked[r * g.cols + c];
  }
  /** The free side of you (left or right on the screen) nearest to the dog. With the rod in your hand it keeps to the right or behind you:
   *  the catch is held up on the left (play test 26 Dec: the dog sat in front of the fish). */
  function sideOf(me: THREE.Vector3): { x: number; z: number } | null {
    const a = h.yaw();
    if (angling()) {
      const at2 = (right: number, near: number) => ({ x: me.x + (right * Math.cos(a) + near * Math.sin(a)) * BESIDE, z: me.z + (-right * Math.sin(a) + near * Math.cos(a)) * BESIDE });
      return [at2(1, 0.1), at2(0.75, -0.75), at2(0, -1.1), at2(-0.75, -0.95)].find((p) => free(p.x, me.y, p.z)) ?? null;
    }
    const spots = [-1, 1].map((s) => ({ x: me.x + (s * Math.cos(a) + 0.25 * Math.sin(a)) * BESIDE, z: me.z + (-s * Math.sin(a) + 0.25 * Math.cos(a)) * BESIDE }));
    spots.sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z));
    return spots.find((p) => free(p.x, me.y, p.z)) ?? null;
  }

  const angling = (): boolean => h.me.c.heldBagTool === 'rod';

  function planRest(): Point[] {
    const { view } = h;
    const hearth = view.world.hearthAt;
    const fire = hearth ? { x: (hearth.x + 0.5) * U, y: hearth.z * U } : { x: U / 2, y: doorY(view.room) - 3 * U };
    const z = doorZoneRect(view.room);
    const keep: Point[] = [{ x: z.x + z.w / 2, y: z.y + z.h / 2 }, { x: fire.x - U / 2, y: fire.y }, ...napRugs(view.items, view.room.id, [fire]), ...catStools(view.items, view.room.id)];
    return dogRestPath(floor(), { x: at.x * U, y: at.z * U }, fire, keep) ?? [];
  }

  /** In the tavern: one step of its walk to the fire. */
  function toFire(dt: number): void {
    const { view } = h;
    if (!rest || rest.items !== view.items || rest.room !== view.room) rest = { path: planRest(), items: view.items, room: view.room };
    let left = WALK_SPEED * dt;
    while (left > 0 && rest.path.length > 0) {
      const p = rest.path[0]!;
      const [dx, dz] = [p.x / U - at.x, p.y / U - at.z];
      const d = Math.hypot(dx, dz);
      if (d <= left) {
        [at.x, at.z] = [p.x / U, p.y / U];
        rest.path.shift();
        left -= d;
      } else {
        at.x += (dx / d) * left;
        at.z += (dz / d) * left;
        left = 0;
      }
    }
    at.y = easeToward(at.y, 0, dt, 9);
  }

  /** Never inside you or another animal: a soft push away from (x, z). */
  function elbow(o: { x: number; z: number } | null, dt: number): void {
    if (!o) return;
    let [dx, dz] = [at.x - o.x, at.z - o.z];
    const d = Math.hypot(dx, dz);
    if (d >= ELBOW) return;
    if (d < 0.01) [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
    const k = ((ELBOW - d) * Math.min(1, dt * 8)) / (d < 0.01 ? 1 : d);
    at.x += dx * k;
    at.z += dz * k;
  }

  function dig(dt: number): DogMode {
    const before = digT;
    digT += dt;
    if (digT < SNIFF_S) return 'sniff';
    if (before < SNIFF_S) h.sfx('punch');
    if (digT < SNIFF_S + DIG_S) return 'dig';
    digT = -1;
    digWait = nextWait();
    const who = name;
    void h.api.dogDig(digAt).then((item) => {
      if (!item) return;
      body?.pat();
      h.sfx('collect');
      h.toast([`${who} dug up `, { name: dugName(item), rank: rankOf(item) }, '.']);
      h.found();
    });
    return 'stand';
  }

  /** Every frame (now = ms clock). */
  function tick(now: number): void {
    const dt = last < 0 ? 0 : Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
    last = now;
    t += dt;
    const me = h.me.c.root;
    const scene = me.parent;
    if (name === null || !me.visible || !scene || h.away()) {
      if (body) body.group.visible = false;
      trail.length = 0;
      rest = null;
      return;
    }
    const jumped = pushTrail(trail, { x: me.position.x, y: me.position.y, z: me.position.z }) === 'jump' || !body || !body.group.visible;
    body ??= new DogBody();
    body.group.visible = true;
    if (body.group.parent !== scene) scene.add(body.group);
    if (jumped) {
      // A new place: it comes in beside you (or walks up from Maud's kennel).
      const s = dogStart.at ?? { x: me.position.x - 0.5, z: me.position.z + 0.5 };
      dogStart.at = null;
      Object.assign(at, { x: s.x, y: me.position.y, z: s.z });
      digT = -1;
      rest = null;
      stood = 0;
    }
    const [bx, bz] = [at.x, at.z];
    const home = !h.onLand() && h.view.room.kind === 'shop';
    const place = home ? null : h.place();
    let mode: DogMode = 'stand';
    if (digT >= 0 && place) mode = dig(dt);
    else if (home) toFire(dt);
    else {
      digT = -1;
      const goal = trailPoint(trail, h.pet() ? GAP_WITH_PET : GAP)!;
      meStood = Math.hypot(me.position.x - meWas.x, me.position.z - meWas.z) > 0.002 ? 0 : meStood + dt;
      meWas.x = me.position.x;
      meWas.z = me.position.z;
      if (wasAngling !== angling()) {
        wasAngling = !wasAngling;
        beside = undefined;
      }
      if (meStood < BESIDE_AFTER_S) beside = undefined;
      else if (beside === undefined) beside = sideOf(me.position);
      if (beside) {
        const [dx, dz] = [beside.x - at.x, beside.z - at.z];
        const k = Math.min(1, (WALK_SPEED * dt) / Math.max(1e-6, Math.hypot(dx, dz)));
        at.x += dx * k;
        at.z += dz * k;
      } else {
        at.x = easeToward(at.x, goal.x, dt, FOLLOW_RATE);
        at.z = easeToward(at.z, goal.z, dt, FOLLOW_RATE);
      }
      at.y = easeToward(at.y, goal.y, dt, FOLLOW_RATE * 1.5);
      if (place && !h.busy()) digWait -= dt;
      if (place && digWait <= 0 && speed < 0.7) {
        digWait = nextWait();
        digAt = place;
        void h.api.getDog().then((v) => v.canDig && h.place() === digAt && (digT = 0));
      }
    }
    if (mode === 'stand') {
      elbow(me.position, dt);
      const c = home ? h.cat() : null;
      elbow(c && { x: c.x / U, z: c.y / U }, dt);
      elbow(h.pet(), dt);
    }
    const [vx, vz] = dt > 0 ? [(at.x - bx) / dt, (at.z - bz) / dt] : [0, 0];
    const v = Math.hypot(vx, vz);
    speed = easeToward(speed, jumped ? 0 : Math.min(1, v / FULL_SPEED), dt, 10);
    if (v > 0.15 || mode !== 'stand') stood = 0;
    else stood += dt;
    if (mode === 'stand') {
      const look = v > 0.15 && !jumped ? Math.atan2(vx, vz) : (home || beside) && stood > SIT_AFTER_S ? h.yaw() + (home ? 0.5 : 0.35) : Math.atan2(me.position.x - at.x, me.position.z - at.z);
      const d = Math.atan2(Math.sin(look - yaw), Math.cos(look - yaw));
      yaw += d * Math.min(1, TURN_RATE * dt);
      if (stood > SIT_AFTER_S) mode = 'sit';
    }
    body.draw({ ...at, yaw, speed, mode }, dt, t, reducedMotion());
  }

  function pet(): true {
    body!.pat();
    h.sfx('order');
    h.toast(`${name} leans into your hand.`, { label: 'Rename', run: () => void rename() });
    return true;
  }

  async function rename(): Promise<void> {
    if (name === null) return;
    const field = dogNameField(name);
    const asked = confirmBuy(h.ui, { name, detail: 'What should your dog be called?', price: null, noPrice: true, title: 'Name your dog', yes: 'Rename', extra: field });
    window.setTimeout(() => field.focus(), 30);
    if ((await asked) !== true) return;
    if (!(await h.api.renameDog(field.value))) return h.toast(NAME_RULE);
    name = field.value.replace(/\s+/g, ' ').trim();
    h.toast(`Your dog is now called ${name}.`);
  }

  return {
    onPlayer,
    tick,
    rename,
    /** A room tap: true when it was for the dog. */
    tap: (ray: THREE.Raycaster): boolean => !!body?.hit(ray.ray) && !h.guestUnder(ray) && pet(),
    /** A press on your land with an empty hand: only while the dog sits (a trotting dog is never in the way of a punch). */
    tapLand(s: { x: number; y: number }, toScreen: (p: THREE.Vector3) => { x: number; y: number }): boolean {
      if (!body?.group.visible || stood < SIT_AFTER_S) return false;
      const p = toScreen(body.middle);
      return Math.hypot(p.x - s.x, p.y - s.y) < TAP_PX && pet();
    },
    /** e2e: where it is and what it does; digSoon = the next try comes now. */
    get state() {
      return { name, shown: !!body?.group.visible, ...at, digging: digT >= 0, sitting: stood > SIT_AFTER_S, walking: rest?.path.length ?? 0 };
    },
    digSoon: (): void => void (digWait = 0),
  };
}
export type Dog3d = ReturnType<typeof setupDog3d>;
