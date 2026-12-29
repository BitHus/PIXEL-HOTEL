// 3D dig mine life: the enemies (chunky original slime and bat models, eased to their run positions, a white flash on the wind-up, a
// squash when hit, a poof when killed), the ground drops (OB-8 run.drops: a chunk of the item's colour on a rank ring, the pop arc from
// shared popHeight, flying into the avatar on pickup) and the gem piles. Draws only: positions come from the run (shared/ rules).
import * as THREE from 'three';
import { beetleWaits, CAVE_GUARDIAN_EVERY, DUNGEON_BLOCK, ENEMY_MISS_RANGE, popHeight, windupProgressOf, type DungeonRun, type Enemy, type Rank, WORM_HIT_PX } from '@pixel-hotel/shared';
import { disposeOwn } from '../core/disposeTree.ts';
import { dropModel } from '../fx/dropShapes.ts';
import { createMob, type MiteStone, type Mob } from '../mobs/createMob.ts';
import { Beat, BLOCKY_MOBS, livePose, MOB_DEATH_S, mobKindOf, type DyingMob } from '../mobs/wire.ts';
import { createWindTell, knockOffset, type WindTell } from '../crypt/runFeel3d.ts';
import { OpenRing3d } from '../crypt/openRing3d.ts';
import { pushOut } from '../crypt/tickTrail.ts';
import { holdFor, lootPop, pruneHolds, type PopHold } from '../fx/lootPop.ts';
import { reducedMotion } from '../core/particles3d.ts';
import type { MobDraw } from '../crypt/cryptMobs3d.ts';
import { ball, box, hex, mat } from '../kit.ts';
import { audio3d } from '../audio/audio3d.ts';
import { FLY_IN_S, flyCurve, followK, magnetLift } from '../fx/gemLook.ts';
import { mineBandAt, type MineBandId } from './mineBand.ts';
import { GUARDIAN_SCALE, GUARDIAN_TINTS, guardianId } from './mineGuardian.ts';
import { loadToad, toadReady } from './toadSkin.ts';
import { GemField, type GemSpot } from '../fx/gems3d.ts';

const U = DUNGEON_BLOCK;
/** GLINT BEETLE: the happy hop when the pickaxe opens the vein it led you to (s), and how fast it turns to you while it waits (1/s). */
export const BEETLE_HOP_S = 0.3;
const BEETLE_TURN = 7;
/** The Pebble Mite wears the stone of its depth (look only). */
const MITE_STONE: Record<MineBandId, MiteStone> = { earth: 'clay', marble: 'shale', quartz: 'frost', obsidian: 'shale', hollow: 'clay' };

interface MobView {
  root: THREE.Group;
  body: THREE.Object3D;
  wings: THREE.Object3D[];
  flashMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  hitAt: number;
  kind: string;
  tell: WindTell;
  kx: number;
  kz: number;
  /** Bouwlijst 68: 0..1 in the ground (worm) or still a rock (mite), eased. */
  hide: number;
  /** Its attack between the rule's steps: wind-up, swing, way back. */
  beat: Beat;
  /** GLINT BEETLE: the vein it leads to (as last drawn) and when its hop starts (s; missing = none). */
  vein?: number | undefined;
  hopAt?: number | undefined;
  /** The blocky mob (BLOCKY_MOBS): it poses the enemy itself, the old squash / flash code is skipped. */
  mob?: Mob;
}

interface DropView {
  root: THREE.Group;
  x: number;
  z: number;
  /** Flying into the avatar after pickup: 0..1, or -1 while on the ground. */
  fly: number;
  /** DIG + FIGHT FEEL: when it shows (s; hidden before, held until the pickaxe lands), the height it hops out from, its rank. */
  born: number;
  fromH: number;
  rank: Rank;
  popped: boolean;
  item: string;
}

function slimeModel(): { root: THREE.Group; body: THREE.Object3D; wings: THREE.Object3D[]; flashMat: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  const flashMat = new THREE.MeshStandardMaterial({ color: hex('lime'), roughness: 0.35, transparent: true, opacity: 0.92, emissive: new THREE.Color(0) });
  const body = new THREE.Group();
  const blob = ball(body, 0.34, flashMat, 0, 0.26, 0, 2);
  blob.scale.set(1, 0.78, 1);
  ball(body, 0.12, mat('green'), 0, 0.12, 0, 1).scale.set(2.2, 0.5, 2.2);
  for (const sx of [-0.12, 0.12]) {
    ball(body, 0.065, mat('white'), sx, 0.34, 0.26, 1);
    ball(body, 0.035, mat('ink'), sx, 0.34, 0.31, 1);
  }
  root.add(body);
  return { root, body, wings: [], flashMat };
}

function batModel(): { root: THREE.Group; body: THREE.Object3D; wings: THREE.Object3D[]; flashMat: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  const flashMat = new THREE.MeshStandardMaterial({ color: hex('plum'), roughness: 0.8, emissive: new THREE.Color(0) });
  const body = new THREE.Group();
  body.position.y = 0.9;
  ball(body, 0.18, flashMat, 0, 0, 0, 1);
  for (const sx of [-0.09, 0.09]) {
    box(body, 0.06, 0.12, 0.05, flashMat, sx, 0.18, 0, 0.01);
    ball(body, 0.035, mat('red', 1.5), sx, 0.04, 0.15, 0);
  }
  const wings: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.x = side * 0.14;
    box(pivot, 0.4, 0.03, 0.26, mat('dusk'), side * 0.2, 0, 0, 0.01);
    body.add(pivot);
    wings.push(pivot);
  }
  root.add(body);
  // A soft shadow on the floor so a flying bat reads where it is.
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shade.position.y = 0.02;
  root.add(shade);
  return { root, body, wings, flashMat };
}

export { dropModel };

/** The beetle's own startled hop (mobs/critters.ts), played by its wind-up: up to the top of the hop and back down in one smooth beat. */
export function beetleHop(hopAt: number | undefined, t: number): number {
  const k = hopAt === undefined ? 0 : (t - hopAt) / BEETLE_HOP_S;
  return k > 0 && k < 1 ? 0.3 * Math.sin(k * Math.PI) : 0;
}

export class MineMobs3d {
  readonly group = new THREE.Group();
  private readonly mobs = new Map<number, MobView>();
  private readonly drops = new Map<number, DropView>();
  /** GEM STACKS (owner 2 Dec): gem piles and gem drops as instanced denomination gems (fx/gems3d.ts). */
  readonly gemField: GemField;
  private readonly gemSpots: GemSpot[] = [];
  private readonly poofs: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly dying: DyingMob[] = [];
  private now = 0;
  /** READABLE BOSSES: the gold ring while the warden is stuck. */
  private readonly openRing: OpenRing3d;
  /** DIG + FIGHT FEEL: rocks the rule broke whose ore stays hidden until the strike lands (fx/lootPop.ts). */
  private readonly holds: PopHold[] = [];
  /** Called once when a drop hops out (x, z world units, its rank): the host's sparkle for rare loot. */
  onPop: ((x: number, z: number, rank: Rank) => void) | null = null;
  /** Called once when a drop is picked up (flies into the avatar), with its item id. */
  onPickup: ((item: string) => void) | null = null;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    this.gemField = new GemField(this.group);
    this.openRing = new OpenRing3d(this.group);
  }

  /** DIG + FIGHT FEEL: new drops near (x, z) wait until `until` (s, the mobs clock) and then hop out from `fromH` units high. */
  holdDrops(x: number, z: number, until: number, fromH: number): void {
    this.holds.push({ x, z, until, fromH });
  }

  /** Clears everything (a new floor or the end of the visit). */
  clear(): void {
    for (const v of this.mobs.values()) this.group.remove(v.root);
    for (const v of this.drops.values()) disposeOwn(v.root);
    this.gemField.clear();
    this.openRing.clear();
    for (const p of this.poofs) disposeOwn(p.mesh);
    this.poofs.length = 0;
    for (const v of this.mobs.values()) v.mob?.dispose();
    for (const d of this.dying) d.mob.dispose();
    this.dying.length = 0;
    this.mobs.clear();
    this.drops.clear();
    this.holds.length = 0;
  }

  /** An enemy was hit (squash) or killed (a poof where it stood). */
  hit(id: number, from?: { x: number; z: number }): void {
    const v = this.mobs.get(id);
    if (!v) return;
    v.hitAt = this.now;
    if (from) {
      const d = Math.hypot(v.x - from.x, v.z - from.z) || 1;
      v.kx = (v.x - from.x) / d;
      v.kz = (v.z - from.z) / d;
    }
  }

  kill(id: number): void {
    const v = this.mobs.get(id);
    if (!v) return;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    mesh.position.set(v.x, 0.4, v.z);
    this.group.add(mesh);
    this.poofs.push({ mesh, age: 0 });
    if (v.mob) this.dying.push({ mob: v.mob, age: 0 });
    else this.group.remove(v.root);
    this.mobs.delete(id);
  }

  /** GLINT BEETLE: the rock at `cell` broke and the pickaxe lands at `at` (s, the mobs clock): the beetle that led there hops then, once. The
   *  rule may already have sent it off (its last vein): its model waits for the hop. Reduced motion: no hop. */
  veinBroken(cell: number, at: number): void {
    if (reducedMotion()) return;
    for (const v of this.mobs.values()) if (v.kind === 'glint_beetle' && v.vein === cell && !(v.hopAt !== undefined && this.now < v.hopAt + BEETLE_HOP_S)) v.hopAt = at;
  }

  /** A beetle the rule took away that still has its hop to do. */
  hopping(id: number): boolean {
    const at = this.mobs.get(id)?.hopAt;
    return at !== undefined && this.now < at + BEETLE_HOP_S;
  }

  /** The enemy whose drawn body is nearest a screen point within `px` (CSS px), or null. */
  enemyAt(run: DungeonRun, toScreen: (p: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }, px: number, seen: ReadonlySet<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD = px;
    for (const e of run.enemies) {
      const v = this.mobs.get(e.id);
      if (e.kind === 'glint_beetle' || (e.kind === 'rock_worm' && e.hid)) continue; // nothing to hit: the tap goes to the floor
      if (!v?.root.visible || !seen.has(Math.floor(e.y / U) * run.map.cols + Math.floor(e.x / U))) continue;
      const s = toScreen(new THREE.Vector3(v.x, v.mob ? Math.min(v.mob.height * 0.5, 0.9) : v.kind === 'bat' ? 0.9 : 0.3, v.z));
      const d = Math.hypot(s.x - at.x, s.y - at.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** Per frame: follows the run (enemies eased, drops and gem piles placed). `lit` = cells lit now (enemies show only there). */
  update(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>, avatar: { x: number; z: number }, draw: MobDraw = {}): void {
    this.now = t;
    if (!draw.frozen) this.updateEnemies(dtS, t, run, lit, avatar, draw);
    this.updateRest(dtS, t, run, avatar);
  }

  private updateEnemies(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>, avatar: { x: number; z: number }, draw: MobDraw): void {
    const cols = run.map.cols;
    const k = Math.min(1, dtS * 12);
    const alive = new Set<number>();
    const gid = guardianId(run);
    // The giant toad's file: on its own floor and the one before it, never earlier.
    if (gid >= 0 || (run.floor + 1) % CAVE_GUARDIAN_EVERY === 0) void loadToad();
    const toad = toadReady();
    let openMs = 0;
    const openAt = { x: 0, z: 0 };
    for (const e of run.enemies) {
      if (e.hp <= 0) continue;
      alive.add(e.id);
      let v = this.mobs.get(e.id);
      if (v && e.id === gid && toad && v.mob?.kind !== 'giant_toad' && e.windupMs <= 0) {
        // The skeleton only stood in: the toad's file is here.
        this.group.remove(v.root);
        v.mob?.dispose();
        this.mobs.delete(e.id);
        v = undefined;
      }
      if (!v) {
        const asToad = e.id === gid && toad !== null;
        const mob = BLOCKY_MOBS ? createMob(asToad ? 'giant_toad' : mobKindOf(e, true), { seed: e.id, stone: MITE_STONE[mineBandAt(run.floor).id] }, asToad ? toad : undefined) : undefined;
        const m = mob
          ? { root: mob.root, body: new THREE.Group() as THREE.Object3D, wings: [] as THREE.Object3D[], flashMat: new THREE.MeshStandardMaterial() }
          : e.kind === 'bat' ? batModel() : slimeModel();
        // The warden's circle on the floor is the REAL reach of its blow (stand outside it = the blow misses and it is stuck).
        const tell = createWindTell(m.body, 1, e.id === gid ? { radiusU: ENEMY_MISS_RANGE / U, rootScale: GUARDIAN_SCALE } : e.kind === 'rock_worm' ? { radiusU: WORM_HIT_PX / U, rootScale: 1 } : undefined);
        m.root.add(tell.ground);
        v = { ...m, x: e.x / U, z: e.y / U, hitAt: -9, kind: e.kind, tell, kx: 0, kz: 0, hide: e.hid ? 1 : 0, beat: new Beat(), mob };
        this.mobs.set(e.id, v);
        this.group.add(v.root);
      }
      // RUN 3D-3 #5: the interpolated tick position (constant speed); without one, eased as before.
      const lp = draw.pos?.(e.id);
      const tx = (lp?.x ?? e.x) / U;
      const tz = (lp?.y ?? e.y) / U;
      const dx = tx - v.x;
      const dz = tz - v.z;
      const kk = lp ? 1 : k;
      v.x += dx * kk;
      v.z += dz * kk;
      const speed = dtS > 0 ? Math.hypot(dx * kk, dz * kk) / dtS : 0;
      if (e.kind === 'glint_beetle') {
        // It looks back at you while it waits, and turns there softly; on the way it looks ahead.
        v.vein = e.vein;
        const look = beetleWaits(e, run.player) || this.hopping(e.id) ? Math.atan2(avatar.x - v.x, avatar.z - v.z) : Math.hypot(dx, dz) > 0.004 ? Math.atan2(dx, dz) : v.root.rotation.y;
        v.root.rotation.y += Math.atan2(Math.sin(look - v.root.rotation.y), Math.cos(look - v.root.rotation.y)) * (1 - Math.exp(-dtS * BEETLE_TURN));
      } else if (Math.hypot(dx, dz) > 0.004) v.root.rotation.y = Math.atan2(dx, dz);
      // Draw-only: never inside the avatar (a bat flies over it), and the knockback after a hit.
      const sep = v.kind === 'bat' || e.hid ? { x: v.x, z: v.z } : pushOut(v.x, v.z, avatar.x, avatar.z, 0.55);
      const kb = knockOffset(v.hitAt, v.kx, v.kz, t);
      v.root.position.set(sep.x + kb.x, 0, sep.z + kb.z);
      v.root.visible = lit.has(Math.floor(e.y / U) * cols + Math.floor(e.x / U));
      v.tell.update(v.root.visible ? e.windupMs : 0, t);
      if (e.id === gid) {
        this.drawGuardian(v, run.dig!.guardian!.phase, t);
        if (v.root.visible) openMs = e.staggerMs ?? 0;
        openAt.x = v.x;
        openAt.z = v.z;
      }
      if (v.mob) {
        const inLight = v.root.visible;
        const pose = livePose(t, windupProgressOf(run, e) || beetleHop(v.hopAt, t), t - v.hitAt, speed, e.dazedMs ?? e.staggerMs);
        v.hide += ((e.hid ? 1 : 0) - v.hide) * Math.min(1, dtS * (e.hid ? 7 : e.kind === 'pebble_mite' ? 8 : 16));
        pose.hidden = v.hide < 0.01 ? 0 : v.hide;
        // The blow itself (as in the crypt): it swings into the rule's moment and follows through.
        Object.assign(pose, v.beat.step(dtS, e.windupMs, pose.windup ?? 0, v.mob.strikeS));
        v.mob.update(pose);
        // M1 22 DEC: the model's own update shows it again (createMob.ts); an enemy out of the light stays hidden.
        v.root.visible = inLight && v.root.visible;
        continue;
      }
      // The wind-up flashes white (the tell to step away); a hit squashes it.
      const wind = e.windupMs > 0;
      v.flashMat.emissive.setScalar(wind ? 0.6 + 0.4 * Math.sin(t * 40) : 0);
      const since = t - v.hitAt;
      const squash = since < 0.18 ? 1 - Math.sin((since / 0.18) * Math.PI) * 0.3 : 1;
      if (v.kind === 'bat') {
        v.body.position.y = 0.9 + Math.sin(t * 6 + e.id) * 0.1;
        v.wings.forEach((w, i) => (w.rotation.z = (i === 0 ? 1 : -1) * Math.sin(t * 22 + e.id) * 0.7));
        v.body.scale.setScalar(squash);
      } else {
        const hop = Math.abs(Math.sin(t * 5 + e.id));
        v.body.scale.set((1 + (1 - squash) * 0.6) * (1 + hop * 0.05), squash * (0.95 + hop * 0.1), (1 + (1 - squash) * 0.6) * (1 + hop * 0.05));
      }
    }
    this.openRing.update(dtS, openMs, openAt.x, openAt.z);
    for (const [id, v] of this.mobs) {
      if (alive.has(id)) continue;
      if (!this.hopping(id)) this.kill(id);
      else if (v.root.visible) v.mob?.update(livePose(t, beetleHop(v.hopAt, t), 9, 0)); // its last vein: first the hop, then it is off
    }
  }

  /** GP3-8: the cave guardian = the giant toad (toadSkin.ts; a large skeleton until its file is in), tinted by phase (a slow pulse from phase 2). */
  private drawGuardian(v: MobView, phase: 1 | 2 | 3, t: number): void {
    v.root.scale.setScalar(GUARDIAN_SCALE);
    const tint = GUARDIAN_TINTS[phase];
    if (tint === null) return;
    if (!v.root.userData.gCloned) {
      // The kit's materials are shared by every mob: clone them once so only the guardian is tinted.
      v.root.userData.gCloned = true;
      v.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.material && !Array.isArray(mesh.material)) mesh.material = mesh.material.clone();
      });
    }
    const pulse = 0.12 + (phase === 3 ? 0.14 : 0.06) * Math.sin(t * (phase === 3 ? 9 : 4));
    v.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'emissive' in m && !Array.isArray(m)) {
        m.emissive.setHex(tint);
        m.emissiveIntensity = pulse * 3;
      }
    });
  }

  private updateRest(dtS: number, t: number, run: DungeonRun, avatar: { x: number; z: number }): void {
    // Ground drops: the pop arc, resting with a bob, the magnet pull (all from the rule's x, y and state); picked = flies into the avatar.
    // Gems go to the gem field (GEM STACKS); every other drop keeps its chunk model and gets the magnet arc + the eased hop in.
    const here = new Set<number>();
    const spots = this.gemSpots;
    spots.length = 0;
    const k = followK(dtS);
    const distPx = (x: number, y: number): number => Math.hypot(x - avatar.x * U, y - avatar.z * U);
    const reduced = reducedMotion();
    for (const d of run.drops ?? []) {
      here.add(d.id);
      let v = this.drops.get(d.id);
      if (!v) {
        // DIG + FIGHT FEEL: a drop of a rock that has not burst yet waits for the strike, then hops out of the rock's top.
        const hold = holdFor(this.holds, d.x / U, d.y / U, t);
        v = { root: dropModel(d.item, d.rank), x: d.x / U, z: d.y / U, fly: -1, born: hold ? hold.until : t, fromH: hold ? hold.fromH : 0.35, rank: d.rank, popped: false, item: d.item };
        this.drops.set(d.id, v);
        this.group.add(v.root);
      }
      v.x += (d.x / U - v.x) * k;
      v.z += (d.y / U - v.z) * k;
      const age = t - v.born;
      v.root.visible = age >= 0;
      if (age < 0) continue;
      if (!v.popped) {
        v.popped = true;
        this.onPop?.(v.x, v.z, v.rank);
      }
      const pop = lootPop(age, v.rank, v.fromH, reduced);
      const lift = popHeight(d) / U + pop.lift + (d.state === 'magnet' ? magnetLift(distPx(d.x, d.y)) : 0);
      const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
      v.root.position.set(v.x, lift + bob, v.z);
      v.root.scale.setScalar(pop.scale);
      v.root.getObjectByName('chunk')!.rotation.y = t * 2 + d.id;
    }
    pruneHolds(this.holds, t);
    for (const [id, v] of this.drops) {
      if (here.has(id)) continue;
      if (v.fly < 0) {
        v.fly = 0;
        this.onPickup?.(v.item);
      }
      v.fly += dtS / FLY_IN_S;
      const c = flyCurve(v.fly);
      v.root.position.set(v.x + (avatar.x - v.x) * c.p, 0.7 * c.p + c.lift, v.z + (avatar.z - v.z) * c.p);
      v.root.scale.setScalar(Math.max(0.01, c.scale));
      if (v.fly >= 1) {
        audio3d.pickup(v.rank); // the same clink as in the rooms and on the land (24 Dec)
        disposeOwn(v.root);
        this.drops.delete(id);
      }
    }
    // Gem piles (GEM STACKS: one per denomination gem; the rule's magnet pulls them in, flagged `fly`).
    for (const g of run.pickups) spots.push({ id: `p${g.id}`, value: g.qty, x: g.x / U, z: g.y / U, lift: g.fly ? magnetLift(distPx(g.x, g.y)) : 0 });
    this.gemField.sync(spots, avatar, dtS, t);
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i]!;
      d.age += dtS;
      d.mob.update({ t, death: Math.min(1, d.age / MOB_DEATH_S) });
      if (d.age >= MOB_DEATH_S) {
        d.mob.dispose();
        this.dying.splice(i, 1);
      }
    }
    for (let i = this.poofs.length - 1; i >= 0; i--) {
      const p = this.poofs[i]!;
      p.age += dtS;
      p.mesh.scale.setScalar(1 + p.age * 4);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 - p.age * 2.4);
      if (p.age > 0.3) {
        disposeOwn(p.mesh);
        this.poofs.splice(i, 1);
      }
    }
  }
}
