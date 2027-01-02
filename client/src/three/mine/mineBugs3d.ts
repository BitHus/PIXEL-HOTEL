// THE CALM MINE (29 Dec): the insects on the cave floor (bugModels.ts), the bump of a worm that is under it, the rocks that rustle and the great
// stone on the ladder. Draws only: where they are and what they do comes from the run (shared dungeon/mineBugs.ts).
import * as THREE from 'three';
import { BUG_DASH_MS, bugOut, DUNGEON_BLOCK, DUNGEON_TICK_MS, getBug, greatStoneAt, nearBug, type DungeonRun, type MineBug } from '@pixel-hotel/shared';
import { reducedMotion } from '../kit.ts';
import { bugModel, type BugModel } from './bugModels.ts';
import { boulderGeometry } from './rockShapes3d.ts';

const U = DUNGEON_BLOCK;
/** How high a flyer is in the air, and how much bigger than built an insect is drawn (it has to read on a phone). */
const FLY_Y = 0.62;
const BUG_K = 1.3;
/** Seconds a netted insect takes into the net. */
const CAUGHT_S = 0.32;
/** The rule moves ten times a second: it is drawn on its way to the newest place at an even pace, for a hair longer than one tick. */
const TICK_S = (DUNGEON_TICK_MS / 1000) * 1.1;
/** A cricket's one leap: as long as its dash, this high; and how long it gives on landing (s). */
const LEAP_S = BUG_DASH_MS / 1000;
const LEAP_Y = 0.55;
const LAND_S = 0.22;
/** Turning on the spot takes steps too: this far per radian. */
const TURN_STEP = 0.12;

interface View {
  m: BugModel;
  shade: THREE.Mesh;
  bump: THREE.Mesh | null;
  x: number;
  z: number;
  /** 0..1: in the air, under the floor (eased). */
  air: number;
  under: number;
  bug: MineBug;
  /** Where the rule last had it, and how long the way there still takes (s). */
  tx: number;
  tz: number;
  left: number;
  /** A cricket's leap: how long ago it took off (s; -1 = none). */
  leap: number;
  /** How far the bump of a worm crept. */
  crept: number;
}

const shadeGeo = new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2);
const shadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
const bumpGeo = new THREE.IcosahedronGeometry(0.26, 1).scale(1, 0.42, 1);
const bumpMat = new THREE.MeshStandardMaterial({ color: '#6b6070', flatShading: true, roughness: 0.95 });

export class MineBugs3d {
  readonly group = new THREE.Group();
  private readonly views = new Map<number, View>();
  private readonly caught: { v: View; at: number }[] = [];
  /** THE GREAT STONE: twice a rock, lower and more broken after each third of the way. */
  private readonly stone: THREE.Mesh;
  private stoneHit = -9;
  private stoneH = 1;

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    this.stone = new THREE.Mesh(boulderGeometry(), new THREE.MeshStandardMaterial({ color: '#9aa3b8', vertexColors: true, flatShading: true, roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0 }));
    this.stone.castShadow = true;
    this.stone.visible = false;
    this.group.add(this.stone);
  }

  clear(): void {
    for (const v of [...this.views.values(), ...this.caught.map((c) => c.v)]) this.drop(v);
    this.views.clear();
    this.caught.length = 0;
    this.stone.visible = false;
    this.stoneH = 1;
  }

  private drop(v: View): void {
    this.group.remove(v.m.root, v.shade);
    if (v.bump) this.group.remove(v.bump);
    v.m.free();
  }

  /** The net came down on it (`at` = when, s): it goes into the net. */
  take(id: number, at: number): void {
    const v = this.views.get(id);
    if (!v) return;
    this.views.delete(id);
    this.caught.push({ v, at });
  }

  /** The pickaxe lands on the great stone at `at` (s). */
  hitStone(at: number): void {
    this.stoneHit = at;
  }

  /** The insect nearest a screen point within `px`, of those you can see. */
  bugAt(run: DungeonRun, toScreen: (p: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }, px: number): MineBug | null {
    let best: MineBug | null = null;
    let d = px;
    for (const b of run.dig?.bugs ?? []) {
      const v = this.views.get(b.id);
      if (!v?.m.root.visible && !v?.bump?.visible) continue;
      // Follow jumps and flight, but keep a burrowing worm's target at its mound.
      const s = toScreen(new THREE.Vector3(v.x, 0.2 + Math.max(0, v.m.root.position.y), v.z));
      const far = Math.hypot(s.x - at.x, s.y - at.y);
      if (far < d) {
        d = far;
        best = b;
      }
    }
    return best;
  }

  /** Where the mark goes: the insect you walk to, else the nearest one within `reach` px (world units; null = none). */
  mark(run: DungeonRun, reach: number): { x: number; z: number } | null {
    const b = run.dig?.bugs?.find((x) => x.id === run.player.targetBug) ?? nearBug(run, run.player, reach);
    const v = b && this.views.get(b.id);
    return v && (v.m.root.visible || v.bump?.visible) ? { x: v.x, z: v.z } : null;
  }

  update(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>, avatar: { x: number; z: number }): void {
    const still = reducedMotion();
    const cols = run.map.cols;
    const here = new Set<number>();
    for (const b of run.dig?.bugs ?? []) {
      if (b.node !== undefined) continue;
      here.add(b.id);
      const type = getBug(b.kind);
      let v = this.views.get(b.id);
      if (!v) {
        const m = bugModel(b.kind, b.id, still);
        const shade = new THREE.Mesh(shadeGeo, shadeMat);
        const bump = type.move === 'burrow' ? new THREE.Mesh(bumpGeo, bumpMat) : null;
        v = { m, shade, bump, x: b.x / U, z: b.y / U, air: type.move === 'fly' && b.act === 'go' ? 1 : 0, under: b.act === 'under' ? 1 : 0, bug: b, tx: b.x / U, tz: b.y / U, left: 0, leap: -1, crept: 0 };
        m.root.rotation.y = Math.atan2(b.dx, b.dy);
        this.group.add(m.root, shade);
        if (bump) this.group.add(bump);
        this.views.set(b.id, v);
      }
      v.bug = b;
      const px = v.x;
      const pz = v.z;
      if (b.x / U !== v.tx || b.y / U !== v.tz) {
        v.tx = b.x / U;
        v.tz = b.y / U;
        v.left = TICK_S;
      }
      const way = v.left > dtS ? dtS / v.left : 1;
      v.left = Math.max(0, v.left - dtS);
      v.x += (v.tx - v.x) * way;
      v.z += (v.tz - v.z) * way;
      v.air += ((type.move === 'fly' && !bugOut(b) ? 1 : 0) - v.air) * (1 - Math.exp(-dtS * 5));
      v.under += ((b.act === 'under' ? 1 : 0) - v.under) * (1 - Math.exp(-dtS * 9));
      const look = Math.atan2(b.dx, b.dy);
      const turn = Math.atan2(Math.sin(look - v.m.root.rotation.y), Math.cos(look - v.m.root.rotation.y));
      const turned = turn * (1 - Math.exp(-dtS * 9));
      v.m.root.rotation.y += turned;
      const dist = Math.hypot(v.x - px, v.z - pz) + Math.abs(turned) * TURN_STEP;
      const seen = lit.has(Math.floor(b.y / U) * cols + Math.floor(b.x / U));
      // The cricket goes in one long leap; the spider and the scarab run. The worm goes down through the floor.
      if (b.kind === 'frost_cricket') {
        if (b.act === 'go' && v.leap < 0) v.leap = 0;
        else if (v.leap >= 0) v.leap = v.leap + dtS < LEAP_S + LAND_S || b.act === 'go' ? v.leap + dtS : -1;
      }
      const leap = v.leap >= 0 && v.leap < LEAP_S ? v.leap / LEAP_S : undefined;
      const hop = leap === undefined ? 0 : 4 * leap * (1 - leap) * LEAP_Y * (still ? 0.3 : 1);
      const give = v.leap >= LEAP_S && !still ? Math.sin(Math.PI * Math.min(1, (v.leap - LEAP_S) / LAND_S)) * 0.22 : 0;
      v.m.root.position.set(v.x, hop + v.air * FLY_Y - v.under * 0.42, v.z);
      v.m.root.scale.set(BUG_K, BUG_K * (1 - give), BUG_K);
      v.m.root.visible = seen && v.under < 0.96;
      v.shade.visible = seen && v.air + hop > 0.05;
      v.shade.position.set(v.x, 0.015, v.z);
      v.m.pose({ t, dist, air: v.air, under: v.under, ...(leap === undefined ? {} : { leap }) });
      if (v.bump) {
        v.bump.visible = seen && v.under > 0.05;
        // The floor heaves as far as the worm pushes on, not by the clock.
        v.crept += dist;
        v.bump.position.set(v.x, -0.06 + v.under * 0.04 + (still ? 0 : Math.sin(v.crept * 22) * 0.015), v.z);
        v.bump.scale.setScalar(0.6 + 0.4 * v.under);
      }
    }
    for (const [id, v] of this.views) {
      if (here.has(id)) continue;
      this.drop(v);
      this.views.delete(id);
    }
    for (let i = this.caught.length - 1; i >= 0; i--) {
      const c = this.caught[i]!;
      const q = (t - c.at) / CAUGHT_S;
      c.v.shade.visible = false;
      if (c.v.bump) c.v.bump.visible = false;
      if (q >= 1) {
        this.drop(c.v);
        this.caught.splice(i, 1);
        continue;
      }
      const e = Math.max(0, q) ** 2;
      const y = c.v.m.root.position.y;
      c.v.m.root.position.set(c.v.x + (avatar.x - c.v.x) * e, q > 0 ? Math.max(y, 0.75 * e) : y, c.v.z + (avatar.z - c.v.z) * e);
      c.v.m.root.scale.setScalar(BUG_K * (1 - 0.75 * e));
      c.v.m.pose({ t, dist: 0, air: 0, kick: true });
    }
    this.drawStone(dtS, t, run, lit);
  }

  private drawStone(dtS: number, t: number, run: DungeonRun, lit: ReadonlySet<number>): void {
    const great = run.dig?.great;
    const cell = great?.cell ?? -1;
    this.stone.visible = !!great && greatStoneAt(run.dig!, cell) && lit.has(cell);
    if (!great || !this.stone.visible) return;
    const want = [1, 0.8, 0.62][great.stage]!;
    this.stoneH += (want - this.stoneH) * (1 - Math.exp(-dtS * 12));
    const age = t - this.stoneHit;
    const jar = age >= 0 && age < 0.22 && !reducedMotion() ? Math.sin((age / 0.22) * Math.PI) : 0;
    this.stone.position.set((cell % run.map.cols) + 0.5, -0.05, Math.floor(cell / run.map.cols) + 0.5);
    this.stone.rotation.y = cell * 0.7 + great.stage * 0.35;
    this.stone.scale.set(1.62 + jar * 0.07, 1.75 * this.stoneH * (1 - jar * 0.07), 1.62 + jar * 0.07);
    (this.stone.material as THREE.MeshStandardMaterial).emissiveIntensity = jar * 0.14;
  }
}
