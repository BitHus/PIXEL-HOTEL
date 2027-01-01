// 3D crypt life: enemies (cryptModels buildEnemy: chunky slime, bat, skeleton, mimic, Bone King) eased to their run positions, the
// WIND-UP TELL (a swell and a white-hot flash while windupMs runs: step away), a squash and red flash when hit, a poof when killed, a
// health bar (foeBar3d.ts); ground drops (OB-8 run.drops: pop arc from shared popHeight, bob, magnet, then a fly into the avatar) and gem
// piles. Draws only: positions and states come from the run (shared/ rules).
import * as THREE from 'three';
import { CRYPT_EYES_PX, DUNGEON_BLOCK, ENEMY_MISS_RANGE, foeMoveKind, LEAP_AIR_MS, isNewMobKind, isRangedKind, popHeight, windupProgressOf, type DungeonRun, type Enemy, type Rank } from '@pixel-hotel/shared';
import { disposeOwn } from '../core/disposeTree.ts';
import { audio3d } from '../audio/audio3d.ts';
import { FLY_IN_S, flyCurve, followK, magnetLift } from '../fx/gemLook.ts';
import { GemField, type GemSpot } from '../fx/gems3d.ts';
import { createMob, type Mob, type MobPose } from '../mobs/createMob.ts';
import { cryptSkins } from './cryptSkins.ts';
import { Beat, BLOCKY_MOBS, livePose, mobKindOf, type DyingMob } from '../mobs/wire.ts';
import { bossLookOf } from './bossLook.ts';
import { canSee } from './cryptLayout.ts';
import { buildEnemy, buildNameTag } from './cryptModels.ts';
import { dropModel } from '../fx/dropShapes.ts';
import { buildFoeBar, notchStep, type FoeBar } from './foeBar3d.ts';
import { foeAsleep } from './fightCam.ts';
import { elderLabelText } from './cryptDepthText.ts';
import { eyesInDark } from './darkEyes.ts';
import { OpenRing3d } from './openRing3d.ts';
import { createWindTell, flungAt, FLING_U, KNOCK, type Knock, knockOffset, roomBehind, STRUCK_U, type WindTell } from './runFeel3d.ts';
import { pushOut } from './tickTrail.ts';
import { foeShifts } from './foeRoom.ts';
import { FoeRim3d } from './foeRim3d.ts';
import type { GroundShade3d } from './groundShade3d.ts';
import { LOOT_POP_S, lootPop } from '../fx/lootPop.ts';
import { rareHoldS } from './cryptFx3d.ts';
import type { LootLight } from './cryptFx3d.ts';
import { reducedMotion } from '../core/particles3d.ts';

const U = DUNGEON_BLOCK;
/** Draw-only: an enemy body never comes nearer the avatar than this (world units; RUN 3D-3 #10). */
const BODY_GAP = 0.55;
/** C-C: an elder is drawn this much bigger than its kind (draw only). */
const ELDER_SCALE = 1.22;
/** C2: every enemy of a fight2 run is drawn this much bigger (draw only: the rule's reach and circle stay). */
const FIGHT2_SCALE = 1.15;
/** C2: from this far off the avatar (units) an enemy brings more light of its own, all of it past the second number. */
const FAR_FROM = 2;
const FAR_FULL = 6;
/** C6: how high a leaping slime flies (units, by its size). */
const LEAP_H = 0.95;
/** 24 Dec: how fast a drawn body gives way to another (1/s), and how long the foe you just hit keeps its full bar (s). */
const SHIFT_RATE = 9;
const BAR_LOUD_S = 1.4;
/** 1 JAN: a foe you push back keeps looking at you this long (s); it turned its back, as if it walked off. */
const REEL_S = 0.35;
/** How fast one falls asleep / wakes (1/s). */
const SLEEP_RATE = 7;

/** Per frame drawing input: the interpolated run position of an enemy (px), and whether the hit-stop freezes the enemies. */
export interface MobDraw {
  pos?(id: number): { x: number; y: number } | null;
  frozen?: boolean;
}
const red = new THREE.Color('#e43b44');
/** C1 FIGHT 2: the hit flash of a fight2 run (red stays for danger only). */
const white = new THREE.Color('#ffffff');
/** D11: one eye's width / depth and height (world units) and the half gap between the two (OPEN VISUALS 18 Dec: bigger, cube-like). */
const EYE_W = 0.13;
const EYE_H = 0.1;
const EYE_GAP = 0.12;
/** D11 EYES IN THE DARK: the most enemies whose eyes show at once (two boxes each, one instanced draw call, none while empty). */
const EYES_MAX = 16;
const REDUCED_EYES = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const hot = new THREE.Color('#ffffff');

/** Turn a body towards an angle by share k, the short way round (no snapping). */
function turnTo(o: THREE.Object3D, to: number, k: number): void {
  const d = to - o.rotation.y;
  o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
}

interface MobView {
  root: THREE.Group;
  body: THREE.Object3D;
  wings: THREE.Object3D[];
  mats: THREE.MeshStandardMaterial[];
  base: THREE.Color[];
  bar: FoeBar;
  /** C-C 19 Dec C: an elder's name over its bar (shown while it is in sight; null = not an elder). */
  tag: THREE.Sprite | null;
  x: number;
  z: number;
  hitAt: number;
  kind: string;
  /** Height of the hit point (the health bar sits above it). */
  top: number;
  tell: WindTell;
  /** Knockback direction (unit, away from the avatar). */
  kx: number;
  kz: number;
  /** 1 JAN: how hard it is thrown, and whether the blade is on it: it takes the blow BEFORE the hit-stop and hangs in it. */
  knock: Knock;
  struck: 0 | 1 | 2;
  /** The last pose it was drawn in (the hit-stop holds it). */
  pose?: MobPose;
  /** The blocky mob (BLOCKY_MOBS): it poses the enemy itself, the old squash / flash code is skipped. */
  mob?: Mob;
  /** D2 M2 / C5: 0..1 how asleep it looks (a bat that hangs, a pack that has not woken; eases to the rule's state); the skeleton's head joint (null = none found). */
  sleep: number;
  /** 24 Dec: its attack between the rule's steps: wind-up, swing, way back (mobs/wire.ts). */
  beat: Beat;
  /** The Bone King's last move, kept through its follow-through. */
  act?: 'melee' | 'slam' | 'rain' | 'sweep';
  /** The Bone King standing in for the Stone Watcher, whose file is not here yet: he is drawn anew when it is. */
  standIn?: boolean;
  /** C6: when the leap left the floor (s; -9 = on the floor). */
  airAt: number;
  head?: THREE.Object3D | null;
  /** 24 Dec (draw only): how far it is drawn from the rule's place (foeRoom.ts), and the pale edge while it winds up. */
  sx: number;
  sz: number;
  rim: FoeRim3d | null;
}

/** 1 JAN: a killed body: it takes the blow until `from` (s), then falls while it flies along (dx, dz). */
interface Fallen extends DyingMob {
  from: number;
  pose: MobPose;
  x: number;
  z: number;
  dx: number;
  dz: number;
  reach: number;
}

interface DropView {
  root: THREE.Group;
  x: number;
  z: number;
  fly: number;
  /** DIG + FIGHT FEEL: when it showed (s) and its rank: it hops out of the fallen enemy (fx/lootPop.ts). */
  born: number;
  rank: Rank;
}

/** The height (world units) a crypt drop hops out from: about an enemy's chest. */
const LOOT_FROM_H = 0.5;

export class CryptMobs3d {
  readonly group = new THREE.Group();
  private readonly mobs = new Map<number, MobView>();
  private readonly drops = new Map<number, DropView>();
  private readonly lights: LootLight[] = [];
  /** GEM STACKS (owner 2 Dec): gem piles and gem drops as instanced denomination gems (fx/gems3d.ts). */
  readonly gemField: GemField;
  /** READABLE BOSSES: the gold ring while the Bone King is stuck. */
  private readonly openRing: OpenRing3d;
  private readonly gemSpots: GemSpot[] = [];
  private readonly poofs: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly dying: Fallen[] = [];
  /** The last kill's place and the moment its body bursts (s): its loot hops out then. */
  private burst = { x: 0, z: 0, at: -9 };
  /** When a gem pile hopped out of a body (s), by pickup id. */
  private readonly gemBorn = new Map<number, number>();
  private now = 0;
  /** DIG + FIGHT FEEL: called once when a drop hops out (x, z world units, its rank): the host's sparkle for rare loot. */
  onPop: ((x: number, z: number, rank: Rank) => void) | null = null;
  /** D11: the glinting eye pairs of awake enemies beyond the light (fog off: they glow through the dark). */
  private readonly eyes: THREE.InstancedMesh;
  private readonly eyeM = new THREE.Matrix4();
  private readonly eyeQ = new THREE.Quaternion();
  private readonly eyeV = new THREE.Vector3();
  private readonly eyeS = new THREE.Vector3();

  constructor(parent: THREE.Object3D, private readonly shade: GroundShade3d) {
    parent.add(this.group);
    this.gemField = new GemField(this.group);
    this.openRing = new OpenRing3d(this.group);
    this.eyes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#feae34', fog: false, toneMapped: false }), EYES_MAX * 2);
    this.eyes.count = 0;
    this.eyes.frustumCulled = false;
    this.eyes.renderOrder = 2;
    this.group.add(this.eyes);
  }

  clear(): void {
    this.eyes.count = 0;
    for (const v of this.mobs.values()) this.group.remove(v.root);
    for (const v of this.drops.values()) disposeOwn(v.root);
    this.gemField.clear();
    this.openRing.clear();
    for (const p of this.poofs) disposeOwn(p.mesh);
    for (const v of this.mobs.values()) {
      v.rim?.dispose();
      v.mob?.dispose();
      v.bar.dispose();
    }
    for (const d of this.dying) d.mob.dispose();
    this.dying.length = 0;
    this.gemBorn.clear();
    this.burst.at = -9;
    this.mobs.clear();
    this.drops.clear();
    this.poofs.length = 0;
  }

  /** Open floor at (x, z) (units): no wall, no solid thing. */
  private readonly openAt = (x: number, z: number): boolean => {
    const map = this.solidMap;
    if (!map) return true;
    const k = Math.floor(z) * map.cols + Math.floor(x);
    return map.blocks[k] === 'floor' && !this.solid.has(k);
  };

  /** A hit: the flash, the squash and the knockback away from `from` (the avatar, world units); the finisher throws it further. */
  hit(id: number, from?: { x: number; z: number }, finisher = false): void {
    const v = this.mobs.get(id);
    if (!v) return;
    v.hitAt = this.now;
    if (from) {
      const d = Math.hypot(v.x - from.x, v.z - from.z) || 1;
      v.kx = (v.x - from.x) / d;
      v.kz = (v.z - from.z) / d;
      v.struck = 1;
      const by = finisher ? KNOCK.finisher : KNOCK.hit;
      // The boss only rocks; nobody is thrown into a wall.
      v.knock = { u: roomBehind(this.openAt, v.x, v.z, v.kx, v.kz, v.kind === 'bone_king' ? KNOCK.hit.u * 0.6 : by.u), s: by.s };
    }
  }

  /** `stopS` = the hit-stop of the killing blow (s): the body hangs in the blow that long, then bursts, flies and drops its loot. */
  kill(id: number, stopS = 0): void {
    const v = this.mobs.get(id);
    if (!v) return;
    v.rim?.dispose();
    if (!v.mob) {
      // The old models only: a blocky mob falls apart by itself, and the white ball hid it and the doll beside it (24 Dec).
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc0cbdc, transparent: true, opacity: 0.7, depthWrite: false }));
      mesh.position.set(v.x, 0.4, v.z);
      this.group.add(mesh);
      this.poofs.push({ mesh, age: 0 });
    }
    v.bar.root.visible = false;
    v.bar.dispose();
    v.tag?.removeFromParent(); // the name goes at once (the body still poofs)
    this.burst = { x: v.root.position.x, z: v.root.position.z, at: this.now + stopS };
    if (v.mob) {
      const blow = v.struck > 0 && v.kind !== 'bone_king'; // felled by you (not burst by itself)
      const { x, z } = v.root.position;
      this.dying.push({ mob: v.mob, age: 0, from: blow ? this.burst.at : this.now, pose: v.pose ?? { t: this.now }, x, z, dx: v.kx, dz: v.kz, reach: blow && stopS > 0 ? roomBehind(this.openAt, x, z, v.kx, v.kz, FLING_U) : 0 });
    }
    else this.group.remove(v.root);
    this.mobs.delete(id);
  }

  /** Units position of an enemy (the damage text and the loot pop start there). */
  where(id: number): THREE.Vector3 | null {
    const v = this.mobs.get(id);
    return v ? new THREE.Vector3(v.x + v.sx, v.top, v.z + v.sz) : null;
  }

  /** CRYPT 10 DEC: true while the enemy is drawn (lit and in sight). */
  shown(id: number): boolean {
    return this.mobs.get(id)?.root.visible ?? false;
  }

  /** D17: the drawn model of an enemy (boss3d.ts hides the Bone King's fallen armour joints on it), or null. */
  modelOf(id: number): THREE.Object3D | null {
    return this.mobs.get(id)?.root ?? null;
  }

  /** The visible enemy drawn nearest a screen point within `px` (CSS px). */
  enemyAt(run: DungeonRun, toScreen: (p: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }, px: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = px;
    for (const e of run.enemies) {
      const v = this.mobs.get(e.id);
      if (!v?.root.visible) continue;
      // The body's middle and its feet both count (a tall skeleton is easy to hit).
      for (const y of [v.top * 0.5, 0.1]) {
        const s = toScreen(new THREE.Vector3(v.x + v.sx, y, v.z + v.sz));
        const d = Math.hypot(s.x - at.x, s.y - at.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
    }
    return best;
  }

  private solidMap: DungeonRun['map'] | null = null;
  private solid: ReadonlySet<number> = new Set();
  /** The blocks of the floor's solid props (low: the view goes over them), built once per floor map. */
  private solidOf(run: DungeonRun): ReadonlySet<number> {
    if (this.solidMap !== run.map) {
      this.solidMap = run.map;
      this.solid = new Set((run.map.decor ?? []).filter((d) => d.solid).map((d) => d.r * run.map.cols + d.c));
    }
    return this.solid;
  }

  update(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>, avatar: { x: number; z: number }, draw: MobDraw = {}): void {
    this.now = t;
    this.updateEnemies(dtS, t, run, lit, avatar, draw);
    this.updateRest(dtS, t, run, avatar);
  }

  /** 24 Dec: how far every body in a fight is drawn from its place, so they do not stand in one heap (foeRoom.ts; only a fight2 run). */
  private readonly shifts = new Map<number, { x: number; z: number }>();
  private spread(run: DungeonRun, avatar: { x: number; z: number }): void {
    this.shifts.clear();
    if (!run.fight2) return;
    const list = run.enemies.filter((e) => e.hp > 0 && this.mobs.get(e.id)?.root.visible && !foeAsleep(run, e) && Math.hypot(e.x / U - avatar.x, e.y / U - avatar.z) < 5);
    const { map } = run;
    const solid = this.solidOf(run);
    const open = (x: number, z: number): boolean => {
      const k = Math.floor(z) * map.cols + Math.floor(x);
      return map.blocks[k] === 'floor' && !solid.has(k);
    };
    const free = (x: number, z: number): boolean => [-0.25, 0.25].every((a) => open(x + a, z - 0.25) && open(x + a, z + 0.25));
    const bodies = list.map((e) => {
      const v = this.mobs.get(e.id)!;
      return { x: v.x, z: v.z, fixed: e.windupMs > 0 || !!e.move || !!e.charge || e.kind === 'bone_king', air: e.kind === 'bat' };
    });
    foeShifts(bodies, avatar, free).forEach((s, i) => this.shifts.set(list[i]!.id, s));
  }

  private updateWarning(v: MobView, e: Enemy, run: DungeonRun, t: number, first: number): boolean {
    // The special boss attacks have their own shapes. A bell hurts nobody.
    const ownRing = e.boss?.move === 'slam' || e.boss?.move === 'rain' || e.boss?.move === 'sweep' || e.ringing === true;
    const strikes = v.root.visible && e.windupMs > 0 && !ownRing;
    v.tell.update(strikes ? e.windupMs : 0, t, !v.root.visible || ownRing || ((e.staggerMs ?? 0) > 0 && e.kind !== 'bone_king'));
    v.rim?.update(strikes ? Math.max(0.01, windupProgressOf(run, e)) : e.move?.leftPx !== undefined || e.charge ? 1 : 0, t, reducedMotion(), strikes && e.windupMs > first);
    return strikes;
  }

  private updateEnemies(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>, avatar: { x: number; z: number }, draw: MobDraw): void {
    // Of two that strike, the one whose blow falls first has the bright edge.
    const first = Math.min(...run.enemies.filter((e) => e.hp > 0 && e.windupMs > 0 && this.mobs.get(e.id)?.root.visible).map((e) => e.windupMs));
    if (draw.frozen) {
      // Hit-stop holds the poses, but the run clock and incoming blows keep going.
      for (const e of run.enemies) {
        const v = this.mobs.get(e.id);
        if (!v || e.hp <= 0) continue;
        this.updateWarning(v, e, run, t, first);
        if (v.struck === 0) continue;
        // 1 JAN: the one you hit takes the blow at once, bright and bent, and hangs in it; its flight starts when the stop ends.
        v.hitAt = t;
        if (v.struck === 1) {
          v.struck = 2;
          v.root.position.x += v.kx * STRUCK_U;
          v.root.position.z += v.kz * STRUCK_U;
          if (v.mob && v.pose && v.root.visible) v.mob.update({ ...v.pose, hurt: 1, flash: 1 });
        }
      }
      return;
    }
    const cols = run.map.cols;
    const k = Math.min(1, dtS * 12);
    const alive = new Set<number>();
    let eyesShown = 0;
    let openMs = 0;
    const openAt = { x: 0, z: 0 };
    this.spread(run, avatar);
    for (const e of run.enemies) {
      if (e.hp <= 0) continue;
      alive.add(e.id);
      let v = this.mobs.get(e.id);
      if (v?.standIn && cryptSkins.stone_watcher) {
        this.group.remove(v.root);
        v.rim?.dispose();
        v.bar.dispose();
        v.mob?.dispose();
        this.mobs.delete(e.id);
        v = undefined;
      }
      if (!v) {
        // C-C ELDER (shared elders.ts): the mob's elite look (outline + circling gold embers, mobs/createMob.ts) and a bigger body.
        // 24 Dec: the boss is the Bone King or The Last Pour, by the trip's seed (bossLook.ts).
        const boss = e.kind === 'bone_king' && !e.mimic ? bossLookOf(run) : null;
        const standIn = boss?.kind === 'stone_watcher' && !cryptSkins.stone_watcher;
        const kind = standIn ? 'bone_king' : (boss?.kind ?? mobKindOf(e, false));
        const mob = BLOCKY_MOBS ? createMob(kind, { seed: e.id, ...(boss ? { finish: boss.finish } : {}), small: e.kind === 'ooze_bit', ...(e.elder ? { elite: true } : {}), ...(run.fight2 ? { hurtTone: 'white' as const, standout: true } : {}) }, cryptSkins[kind]) : undefined;
        const root = mob ? mob.root : buildEnemy(e.kind, e.mimic);
        const size = (e.elder ? ELDER_SCALE : 1) * (run.fight2 ? FIGHT2_SCALE : 1);
        root.scale.setScalar(size);
        // The wind-up ring needs a body to outline: the blocky mob has its own flash, so the ring gets an empty group.
        const body = mob ? new THREE.Group() : root.getObjectByName('body')!;
        const mats: THREE.MeshStandardMaterial[] = [];
        if (!mob) {
          root.traverse((o) => {
            if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) mats.push(o.material);
          });
        }
        const bar = buildFoeBar();
        const top0 = mob ? mob.height : e.kind === 'bat' ? 1.35 : e.kind === 'slime' ? 0.62 : e.kind === 'bone_king' ? 2.05 : 1.5;
        bar.root.position.y = top0 + 0.15; // local: the elder's scale lifts it with the body
        const top = top0 * size;
        bar.root.visible = false;
        root.add(bar.root);
        // C-C 19 Dec C: the elder's name just over the bar, at its world size (the elder's body scale is taken back out).
        const name = elderLabelText(e);
        const tag = name ? buildNameTag(name) : null;
        if (tag) {
          tag.position.y = top0 + 0.15 + 0.17;
          tag.scale.multiplyScalar(1 / size);
          tag.visible = false;
          root.add(tag);
        }
        // C1 FIGHT 2: a plain melee enemy's ground tell is the HONEST circle: the rule's miss range (stand outside it = the blow misses).
        // READABLE BOSSES: the Bone King's hammer blow too (his slam and rain have their own rings, boss3d.ts). Bowmen, sentinels, Wicklings and rams have their own shapes and keep the old ring.
        // C6: a kind with a blow of its own (foeMoves) has its shape on the floor from foeTells3d.ts instead.
        const honest = run.fight2 && !foeMoveKind(run, e) && !isRangedKind(e.kind) && !isNewMobKind(e.kind) ? { radiusU: ENEMY_MISS_RANGE / U, rootScale: size } : undefined;
        const tell = createWindTell(body, e.kind === 'bone_king' ? 1.6 : e.kind === 'slime' ? 1 : 1.15, honest);
        root.add(tell.ground);
        // 24 Dec: the plain ring of the later kinds lies on the floor too, under the bodies (it was painted over them).
        if (run.fight2 && !honest) tell.ground.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).depthTest = true; });
        if (foeMoveKind(run, e)) tell.ground.scale.setScalar(0); // C6: its own shape lies on the floor (foeTells3d.ts)
        v = { root, body, wings: [body.getObjectByName('wingL'), body.getObjectByName('wingR')].filter((w): w is THREE.Object3D => !!w), mats, base: mats.map((m) => m.emissive.clone()), bar, tag, x: e.x / U, z: e.y / U, hitAt: -9, kind: e.kind, top, tell, kx: 0, kz: 0, knock: KNOCK.hit, struck: 0, mob, sleep: foeAsleep(run, e) ? 1 : 0, beat: new Beat(), airAt: -9, sx: 0, sz: 0, rim: mob && run.fight2 ? new FoeRim3d(mob.root) : null, ...(standIn ? { standIn } : {}) };
        this.mobs.set(e.id, v);
        this.group.add(root);
      }
      const asleep = foeAsleep(run, e);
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
      // L7: an aiming bowman / a charging sentinel looks along its line (the body points where the arrow or beam will go).
      if (e.aim && e.windupMs > 0) v.root.rotation.y = Math.atan2(e.aim.dx, e.aim.dy);
      else if (e.face) turnTo(v.root, Math.atan2(e.face.dx, e.face.dy), Math.min(1, dtS * 18)); // the lid points where the rule says it guards
      else if (e.move) turnTo(v.root, Math.atan2(e.move.dx, e.move.dy), Math.min(1, dtS * 18)); // C6: it looks where its blow will land
      else if (Math.hypot(dx, dz) > 0.004 && t - v.hitAt > REEL_S) turnTo(v.root, Math.atan2(dx, dz), Math.min(1, dtS * (e.kind === 'bone_king' ? 7 : 14)));
      else if (!asleep) v.root.rotation.y += Math.atan2(Math.sin(Math.atan2(avatar.x - v.x, avatar.z - v.z) - v.root.rotation.y), Math.cos(Math.atan2(avatar.x - v.x, avatar.z - v.z) - v.root.rotation.y)) * k * 0.5;
      // Draw-only: never inside the avatar, and the knockback after a hit.
      const give = this.shifts.get(e.id);
      const ease = Math.min(1, dtS * SHIFT_RATE);
      v.sx += ((give?.x ?? 0) - v.sx) * ease;
      v.sz += ((give?.z ?? 0) - v.sz) * ease;
      const sep = e.kind === 'bat' ? { x: v.x + v.sx, z: v.z + v.sz } : pushOut(v.x + v.sx, v.z + v.sz, avatar.x, avatar.z, BODY_GAP);
      v.struck = 0;
      const kb = knockOffset(v.hitAt, v.kx, v.kz, t, v.knock);
      // C6: a slime in its leap flies in an arc (the rule moves it over the floor), and comes down when the blow does.
      const air = e.move?.kind === 'leap' && e.windupMs > 0 && e.windupMs <= LEAP_AIR_MS;
      if (!air) v.airAt = -9;
      else if (v.airAt < 0) v.airAt = t;
      const up = air ? Math.sin(Math.min(1, ((t - v.airAt) * 1000) / LEAP_AIR_MS) * Math.PI) * LEAP_H : 0;
      v.root.position.set(sep.x + kb.x, up, sep.z + kb.z);
      // RUN 3D-5 #10: lit (the light radius) AND in sight (no wall between): the light alone reached through walls into the dark.
      const isLit = lit.has(Math.floor(e.y / U) * cols + Math.floor(e.x / U));
      const near = Math.hypot(e.x / U - avatar.x, e.y / U - avatar.z) * U <= CRYPT_EYES_PX;
      const inSight = (isLit || near) && canSee(run.map, avatar.x, avatar.z, e.x / U, e.y / U, this.solidOf(run));
      const shown = isLit && (inSight || !asleep); // awake in the light: always drawn, so nobody pops up from behind a low wall you look over
      v.root.visible = shown;
      if (v.root.visible) this.shade.spot(v.root.position.x, v.root.position.z, (v.mob?.radius ?? 0.35) * v.root.scale.x, up + (e.kind === 'bat' ? 0.6 : e.kind === 'bite_book' ? 0.3 * (1 - v.sleep) : 0));
      // D11: beyond the light, an awake enemy in sight shows two glinting eyes (darkEyes.ts) that look at the avatar.
      if (eyesShown < EYES_MAX && !asleep && eyesInDark(run, e, v.root.visible, inSight, { x: avatar.x * U, y: avatar.z * U })) this.eyePair(eyesShown++, v, e.id, t, avatar);
      const strikes = this.updateWarning(v, e, run, t, first);
      const reel = Math.max(e.staggerMs ?? 0, e.boss?.staggerMs ?? 0);
      if (e.kind === 'bone_king') {
        openMs = v.root.visible ? reel : 0;
        openAt.x = v.x;
        openAt.z = v.z;
      }
      if (v.mob) {
        // Blocky mob: the wind-up swell, hurt squash and flashes all come from its pose (mobs/createMob.ts).
        // MOB-19: a dazed Tomb Ram (run dazedMs) wobbles with the three circling stars over its head.
        const pose = livePose(t, windupProgressOf(run, e), t - v.hitAt, speed, e.dazedMs ?? Math.max(reel, e.guardMs ?? 0)); // C1 FIGHT 2: reeling from a finisher = the dazed wobble; so is a warden while its lid is knocked aside
        // D2 M2 (shared cryptLife.ts): a sleeping bat hangs wrapped in its wings until it wakes; a headless skeleton shows no head.
        // C5: a pack that has not woken sleeps where it is: eyes shut, bones in a heap, slimes flat (mobs/createMob.ts).
        v.sleep += ((asleep ? 1 : 0) - v.sleep) * Math.min(1, dtS * SLEEP_RATE);
        if (v.sleep < 0.01) v.sleep = 0;
        if (e.kind === 'bat') pose.hidden = v.sleep;
        pose.sleep = v.sleep;
        pose.far = (Math.hypot(v.x - avatar.x, v.z - avatar.z) - FAR_FROM) / (FAR_FULL - FAR_FROM);
        // The blow: it swings into the rule's moment and follows through; broken off by a finisher, it sinks back.
        Object.assign(pose, v.beat.step(dtS, e.windupMs, pose.windup ?? 0, v.mob.strikeS));
        // The rule is moving it: a ram in its charge, a bat in its dive (all the way in one pose), a slime through its leap.
        if (e.charge || e.move?.leftPx !== undefined) pose.rush = 1;
        else if (air) pose.rush = Math.min(1, Math.max(0.01, ((t - v.airAt) * 1000) / LEAP_AIR_MS));
        if (e.move?.kind === 'lob') pose.reach = Math.hypot(e.move.x / U - v.root.position.x, e.move.y / U - v.root.position.z) / v.root.scale.x;
        if (e.boss?.move) v.act = e.boss.move;
        else if (!pose.strike && !pose.windup) delete v.act;
        if (v.act) pose.act = v.act; // the follow-through keeps the pose of the move that fell
        // Out of sight only the clocks above run on (the blow, waking up), so it steps into the light in the right pose; nobody poses its bones (28 Dec).
        if (shown) v.mob.update(pose);
        v.pose = pose;
        if (e.kind === 'skeleton' && !e.mimic) {
          if (v.head === undefined) v.head = v.mob.root.getObjectByName('head') ?? null;
          if (v.head) v.head.visible = !e.head;
          // Headless: it staggers with its arms out (a sway of the whole body), looking for the head.
          v.mob.root.rotation.z = e.head ? Math.sin(t * 9 + e.id) * 0.14 : 0;
        }
        // C3: in a fight2 run the bar shows as soon as it is awake; else once hurt.
        v.bar.root.visible = v.root.visible && (e.hp < e.maxHp || (run.fight2 === true && !asleep && e.kind !== 'bone_king'));
        v.bar.set(e.hp / e.maxHp, notchStep(e.maxHp, run.player.attackMin, run.player.attackMax), dtS, run.fight2 === true && !strikes && t - v.hitAt > BAR_LOUD_S);
        if (v.tag) v.tag.visible = v.root.visible;
        continue;
      }
      // The tell: the wind-up swells it and flashes white-hot; a hit flashes red.
      const wind = e.windupMs > 0;
      const since = t - v.hitAt;
      const flashHit = since < 0.12;
      v.mats.forEach((m, i) => {
        if (flashHit) m.emissive.copy(run.fight2 ? white : red).multiplyScalar(0.9);
        else if (wind) m.emissive.copy(hot).multiplyScalar(0.35 + 0.35 * Math.sin(t * 40));
        else m.emissive.copy(v.base[i]!);
      });
      const squash = since < 0.18 ? 1 - Math.sin((since / 0.18) * Math.PI) * 0.3 : 1;
      const swell = wind ? 1.12 : 1;
      if (v.kind === 'slime') {
        const hop = Math.abs(Math.sin(t * 5 + e.id));
        const wide = (1 + (1 - squash) * 0.6) * (1 + hop * 0.05) * swell;
        v.body.scale.set(wide, squash * (0.95 + hop * 0.1) * (wind ? 0.86 : 1), wide);
      } else if (v.kind === 'bat') {
        v.body.position.y = 1.0 + Math.sin(t * 6 + e.id) * 0.1;
        v.wings.forEach((w, i) => (w.rotation.z = (i === 0 ? 1 : -1) * Math.sin(t * (wind ? 34 : 22) + e.id) * 0.7));
        v.body.scale.setScalar(squash * swell);
      } else {
        const s = e.kind === 'bone_king' ? 1.35 : 1;
        v.body.scale.set(s * swell, s * squash, s * swell);
        v.body.rotation.x = wind ? -0.18 : 0;
      }
      v.bar.root.visible = v.root.visible && e.hp < e.maxHp;
      v.bar.set(e.hp / e.maxHp, notchStep(e.maxHp, run.player.attackMin, run.player.attackMax), dtS);
      if (v.tag) v.tag.visible = v.root.visible;
    }
    this.openRing.update(dtS, openMs, openAt.x, openAt.z);
    for (const id of [...this.mobs.keys()]) if (!alive.has(id)) this.kill(id);
    this.eyes.count = eyesShown * 2;
    if (eyesShown > 0) this.eyes.instanceMatrix.needsUpdate = true;
  }

  /** Pair i of the eyes: two small glowing boxes at the enemy's head height, side by side across its line to the avatar; a slow
   *  blink now and then (none under reduced motion). */
  private eyePair(i: number, v: MobView, id: number, t: number, avatar: { x: number; z: number }): void {
    const dx = avatar.x - v.x;
    const dz = avatar.z - v.z;
    const d = Math.hypot(dx, dz) || 1;
    const sx = -dz / d;
    const sz = dx / d;
    const blink = !REDUCED_EYES && (t * 0.45 + id * 0.37) % 1 < 0.05 ? 0.15 : 1;
    const h = (v.kind === 'bat' ? 1.0 : v.top * 0.78) + (v.kind === 'bat' ? Math.sin(t * 6 + id) * 0.1 : 0);
    this.eyeQ.setFromAxisAngle(this.eyeV.set(0, 1, 0), Math.atan2(dx, dz));
    // OPEN VISUALS 18 Dec: seen on a phone the eyes were 2 px pale slivers (thin boxes turned to the avatar, seen edge-on by the camera,
    // and tone-mapped toward white): now chunky little cubes that read as two amber dots from any side (material toneMapped off).
    this.eyeS.set(EYE_W, EYE_H * blink, EYE_W);
    for (const side of [-1, 1]) {
      this.eyeV.set(v.x + sx * side * EYE_GAP + (dx / d) * 0.2, h, v.z + sz * side * EYE_GAP + (dz / d) * 0.2);
      this.eyeM.compose(this.eyeV, this.eyeQ, this.eyeS);
      this.eyes.setMatrixAt(i * 2 + (side < 0 ? 0 : 1), this.eyeM);
    }
  }

  /** R22-FIGHT-7: the drops above common that lie on the floor, for their light pillars. `up` 0 to 1: grows once the hop has landed,
   *  sinks while the drop flies to you. */
  rareDrops(t: number, reduced: boolean): readonly LootLight[] {
    const out = this.lights;
    out.length = 0;
    for (const v of this.drops.values()) {
      if (v.rank === 'common') continue;
      const grown = reduced ? 1 : Math.min(1, Math.max(0, (t - v.born - LOOT_POP_S) / 0.25));
      const up = v.fly < 0 ? grown : grown * Math.max(0, 1 - v.fly);
      if (up > 0) out.push({ x: v.x, z: v.z, rank: v.rank, up });
    }
    return out;
  }

  private updateRest(dtS: number, t: number, run: DungeonRun, avatar: { x: number; z: number }): void {
    // Ground drops (OB-8). Gems go to the gem field below; the rest: pop arc, bob, magnet arc, then the eased hop into the avatar.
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
        v = { root: dropModel(d.item, d.rank), x: d.x / U, z: d.y / U, fly: -1, born: Math.max(t, this.burst.at) + rareHoldS(d.rank, reduced), rank: d.rank }; // C7: a rare one hangs a beat before it hops
        this.drops.set(d.id, v);
        this.group.add(v.root);
        this.onPop?.(v.x, v.z, d.rank);
      }
      v.x += (d.x / U - v.x) * k;
      v.z += (d.y / U - v.z) * k;
      const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
      const arc = d.state === 'magnet' ? magnetLift(distPx(d.x, d.y)) : 0;
      const pop = lootPop(t - v.born, v.rank, LOOT_FROM_H, reduced);
      v.root.position.set(v.x, popHeight(d) / U + pop.lift + bob + arc, v.z);
      v.root.scale.setScalar(pop.scale);
      v.root.getObjectByName('chunk')!.rotation.y = t * 2 + d.id;
    }
    for (const [id, v] of this.drops) {
      if (here.has(id)) continue;
      if (v.fly < 0) v.fly = 0;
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
    const piles = new Set<number>();
    for (const g of run.pickups) {
      piles.add(g.id);
      // 1 JAN: a fallen foe's gems hop out of it when it bursts (they lay under its feet while it still stood).
      let born = this.gemBorn.get(g.id);
      if (born === undefined) this.gemBorn.set(g.id, (born = t - this.burst.at < 0.3 && Math.hypot(g.x / U - this.burst.x, g.y / U - this.burst.z) < 1.5 ? Math.max(t, this.burst.at) : -9));
      const hop = lootPop(t - born, 'common', LOOT_FROM_H, reduced).lift;
      spots.push({ id: `p${g.id}`, value: g.qty, x: g.x / U, z: g.y / U, lift: Math.max(hop, g.fly ? magnetLift(distPx(g.x, g.y)) : 0) });
    }
    for (const id of this.gemBorn.keys()) if (!piles.has(id)) this.gemBorn.delete(id);
    this.gemField.sync(spots, avatar, dtS, t);
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i]!;
      if (t < d.from) {
        d.mob.root.position.set(d.x + d.dx * STRUCK_U, d.mob.root.position.y, d.z + d.dz * STRUCK_U);
        d.mob.update({ ...d.pose, hurt: 1, flash: 1 });
        continue;
      }
      d.age += dtS;
      const out = flungAt(d.age, d.reach);
      d.mob.root.position.x = d.x + d.dx * out;
      d.mob.root.position.z = d.z + d.dz * out;
      d.mob.update({ t, death: Math.min(1, d.age / d.mob.deathS) });
      if (d.age >= d.mob.deathS) {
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
