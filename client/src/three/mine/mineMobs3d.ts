// 3D dig mine life: the enemies (chunky original slime and bat models, eased to their run positions, a white flash on the wind-up, a
// squash when hit, a poof when killed), the ground drops (OB-8 run.drops: a chunk of the item's colour on a rank ring, the pop arc from
// shared popHeight, flying into the avatar on pickup) and the gem piles. Draws only: positions come from the run (shared/ rules).
import * as THREE from 'three';
import { DUNGEON_BLOCK, PALETTE, popHeight, RANK_COLORS, windupProgressOf, type DungeonRun, type Enemy, type Rank } from '@pixel-hotel/shared';
import { disposeGeometry, disposeOwn } from '../core/disposeTree.ts';
import { itemColor } from '../core/itemColor.ts';
import { createMob, type Mob } from '../mobs/createMob.ts';
import { BLOCKY_MOBS, livePose, MOB_DEATH_S, mobKindOf, type DyingMob } from '../mobs/wire.ts';
import { createWindTell, knockOffset, type WindTell } from '../crypt/runFeel3d.ts';
import { pushOut } from '../crypt/tickTrail.ts';
import type { MobDraw } from '../crypt/cryptMobs3d.ts';
import { ball, box, hex, mat } from '../kit.ts';

const U = DUNGEON_BLOCK;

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
  /** The blocky mob (BLOCKY_MOBS): it poses the enemy itself, the old squash / flash code is skipped. */
  mob?: Mob;
}

interface DropView {
  root: THREE.Group;
  x: number;
  z: number;
  /** Flying into the avatar after pickup: 0..1, or -1 while on the ground. */
  fly: number;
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

const rankColor = (rank: Rank): string => PALETTE[RANK_COLORS[rank]] ?? '#ffffff';

/** The OB-8 ground drop model (a chunk of the item colour on a rank ring; also the room drops, three/game/roomDrops3d.ts). */
export function dropModel(item: string, rank: Rank): THREE.Group {
  const g = new THREE.Group();
  let color = hex('steel');
  if (item === 'gold') color = hex('gold');
  else if (item === 'gem') color = hex('cyan');
  else color = itemColor(item, color);
  const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, emissive: new THREE.Color(color), emissiveIntensity: 0.25 }));
  chunk.position.y = 0.14;
  chunk.name = 'chunk';
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: rankColor(rank), transparent: true, opacity: rank === 'common' ? 0.35 : 0.8, depthWrite: false }));
  ring.position.y = 0.02;
  g.add(chunk, ring);
  return g;
}

export class MineMobs3d {
  readonly group = new THREE.Group();
  private readonly mobs = new Map<number, MobView>();
  private readonly drops = new Map<number, DropView>();
  private readonly gems = new Map<number, THREE.Object3D>();
  private readonly poofs: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly dying: DyingMob[] = [];
  private now = 0;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
  }

  /** Clears everything (a new floor or the end of the visit). */
  clear(): void {
    for (const v of this.mobs.values()) this.group.remove(v.root);
    for (const v of this.drops.values()) disposeOwn(v.root);
    for (const g of this.gems.values()) disposeGeometry(g);
    for (const g of this.gems.values()) this.group.remove(g);
    for (const p of this.poofs) disposeOwn(p.mesh);
    this.poofs.length = 0;
    for (const v of this.mobs.values()) v.mob?.dispose();
    for (const d of this.dying) d.mob.dispose();
    this.dying.length = 0;
    this.mobs.clear();
    this.drops.clear();
    this.gems.clear();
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

  /** The enemy whose drawn body is nearest a screen point within `px` (CSS px), or null. */
  enemyAt(run: DungeonRun, toScreen: (p: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }, px: number, seen: ReadonlySet<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD = px;
    for (const e of run.enemies) {
      const v = this.mobs.get(e.id);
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
    for (const e of run.enemies) {
      if (e.hp <= 0) continue;
      alive.add(e.id);
      let v = this.mobs.get(e.id);
      if (!v) {
        const mob = BLOCKY_MOBS ? createMob(mobKindOf(e, true), { seed: e.id }) : undefined;
        const m = mob
          ? { root: mob.root, body: new THREE.Group() as THREE.Object3D, wings: [] as THREE.Object3D[], flashMat: new THREE.MeshStandardMaterial() }
          : e.kind === 'bat' ? batModel() : slimeModel();
        const tell = createWindTell(m.body);
        m.root.add(tell.ground);
        v = { ...m, x: e.x / U, z: e.y / U, hitAt: -9, kind: e.kind, tell, kx: 0, kz: 0, mob };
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
      if (Math.hypot(dx, dz) > 0.004) v.root.rotation.y = Math.atan2(dx, dz);
      // Draw-only: never inside the avatar (a bat flies over it), and the knockback after a hit.
      const sep = v.kind === 'bat' ? { x: v.x, z: v.z } : pushOut(v.x, v.z, avatar.x, avatar.z, 0.55);
      const kb = knockOffset(v.hitAt, v.kx, v.kz, t);
      v.root.position.set(sep.x + kb.x, 0, sep.z + kb.z);
      v.root.visible = lit.has(Math.floor(e.y / U) * cols + Math.floor(e.x / U));
      v.tell.update(v.root.visible ? e.windupMs : 0, t);
      if (v.mob) {
        v.mob.update(livePose(t, windupProgressOf(run, e), t - v.hitAt, speed));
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
    for (const [id] of this.mobs) if (!alive.has(id)) this.kill(id);
  }

  private updateRest(dtS: number, t: number, run: DungeonRun, avatar: { x: number; z: number }): void {
    // Ground drops: the pop arc, resting with a bob, the magnet pull (all from the rule's x, y and state); picked = flies into the avatar.
    const here = new Set<number>();
    for (const d of run.drops ?? []) {
      here.add(d.id);
      let v = this.drops.get(d.id);
      if (!v) {
        v = { root: dropModel(d.item, d.rank), x: d.x / U, z: d.y / U, fly: -1 };
        this.drops.set(d.id, v);
        this.group.add(v.root);
      }
      v.x += (d.x / U - v.x) * Math.min(1, dtS * 18);
      v.z += (d.y / U - v.z) * Math.min(1, dtS * 18);
      const lift = popHeight(d) / U;
      const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
      v.root.position.set(v.x, lift + bob, v.z);
      v.root.getObjectByName('chunk')!.rotation.y = t * 2 + d.id;
    }
    for (const [id, v] of this.drops) {
      if (here.has(id)) continue;
      if (v.fly < 0) v.fly = 0;
      v.fly += dtS / 0.25;
      v.root.position.set(v.x + (avatar.x - v.x) * v.fly, 0.2 + Math.sin(v.fly * Math.PI) * 0.6 + v.fly * 0.8, v.z + (avatar.z - v.z) * v.fly);
      v.root.scale.setScalar(Math.max(0.01, 1 - v.fly * 0.7));
      if (v.fly >= 1) {
        disposeOwn(v.root);
        this.drops.delete(id);
      }
    }
    // Gem piles (walked over to pick up).
    const gemsHere = new Set<number>();
    for (const g of run.pickups) {
      gemsHere.add(g.id);
      let m = this.gems.get(g.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mat('cyan', 1.2));
        this.gems.set(g.id, m);
        this.group.add(m);
      }
      m.position.set(g.x / U, 0.25 + Math.sin(t * 3 + g.id) * 0.05, g.y / U);
      m.rotation.y = t * 1.5;
    }
    for (const [id, m] of this.gems) {
      if (gemsHere.has(id)) continue;
      disposeGeometry(m);
      this.group.remove(m);
      this.gems.delete(id);
    }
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
