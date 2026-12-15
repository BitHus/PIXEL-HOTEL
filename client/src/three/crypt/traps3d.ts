// D17 CRYPT 3 traps in 3D (rules: shared/src/dungeon/traps.ts; this file only draws): SPIKE PLATES (an iron plate in the floor, five
// spikes that peek while it warns and spring up when it fires) and DART WALLS (a slit in the wall face that glows, a warning stripe on
// the floor along its line, a dart that crosses when it fires). The warning blinks faster as it nears (shape + motion + colour); under
// reduced motion it only grows brighter and the dart is not animated. Shown once the fog showed one of its blocks. Instanced: plates,
// spikes, slits, stripes and darts are one draw call each (none while the floor has no traps).
import * as THREE from 'three';
import { DUNGEON_BLOCK, TRAP_PERIOD_MS, dartLine, trapCells, trapLook, trapPhaseMs, trapWarnProgress, type DungeonRun, type Trap } from '@pixel-hotel/shared';
import { blinkLevel, dartFlight, spikeHeight } from './crypt3Look.ts';

const U = DUNGEON_BLOCK;
const MAX = 8;
const SPIKES = 5;
const SPIKE_AT: readonly [number, number][] = [[0, 0], [-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]];
const SLIT_Y = 0.28;
const plateIdle = new THREE.Color('#5a6988');
const warnHot = new THREE.Color('#e43b44');
const black = new THREE.Color(0, 0, 0);

export class Traps3d {
  private readonly group = new THREE.Group();
  private readonly plates: THREE.InstancedMesh;
  private readonly spikes: THREE.InstancedMesh;
  private readonly slits: THREE.InstancedMesh;
  private readonly stripes: THREE.InstancedMesh;
  private readonly darts: THREE.InstancedMesh;
  private items: Trap[] = [];
  private cols = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(scene: THREE.Object3D) {
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(g, mat, n);
      im.count = 0;
      im.frustumCulled = false;
      this.group.add(im);
      return im;
    };
    this.plates = inst(new THREE.BoxGeometry(0.82, 0.05, 0.82), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.3 }), MAX);
    this.spikes = inst(new THREE.ConeGeometry(0.06, 0.3, 4), new THREE.MeshStandardMaterial({ color: '#c0cbdc', roughness: 0.4, metalness: 0.5 }), MAX * SPIKES);
    this.slits = inst(new THREE.BoxGeometry(0.34, 0.09, 0.05), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX);
    this.stripes = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), MAX);
    this.darts = inst(new THREE.BoxGeometry(0.05, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: '#3e2731', roughness: 0.7 }), MAX);
    this.stripes.renderOrder = 1;
    // The first setColorAt makes the colour buffers.
    for (const im of [this.plates, this.slits, this.stripes]) im.setColorAt(0, black);
    scene.add(this.group);
  }

  setFloor(r: DungeonRun): void {
    this.items = r.traps?.floor === r.floor ? r.traps.items.slice(0, MAX) : [];
    this.cols = r.map.cols;
  }

  clear(): void {
    this.items = [];
    for (const im of [this.plates, this.spikes, this.slits, this.stripes, this.darts]) im.count = 0;
  }

  /** True when trap `id` is within `blocks` of the point (px): its sound is worth hearing. */
  near(id: number, x: number, y: number, blocks: number): boolean {
    const t = this.items.find((i) => i.id === id);
    return !!t && trapCells(t).some((c) => Math.hypot((c.c + 0.5) * U - x, (c.r + 0.5) * U - y) <= blocks * U);
  }

  update(t: number, run: DungeonRun, seen: ReadonlySet<number>, reduced: boolean): void {
    const now = run.timeMs + run.carryMs;
    let np = 0;
    let ns = 0;
    let nd = 0;
    let nf = 0;
    for (const tr of this.items) {
      if (!trapCells(tr).some((c) => seen.has(c.r * this.cols + c.c))) continue;
      const look = trapLook(tr, now);
      const k = trapWarnProgress(tr, now);
      const glow = look === 'warn' ? blinkLevel(k, t, reduced) : 0;
      this.c.copy(plateIdle).lerp(warnHot, glow * 0.8);
      if (tr.kind === 'spikes') {
        const x = tr.c + 0.5;
        const z = tr.r + 0.5;
        this.m.compose(this.v.set(x, 0.02, z), this.q.identity(), this.s.set(1, 1, 1));
        this.plates.setMatrixAt(np, this.m);
        this.plates.setColorAt(np++, this.c);
        const h = spikeHeight(look, k);
        for (const [ox, oz] of SPIKE_AT) {
          this.m.compose(this.v.set(x + ox, 0.15 + h, z + oz), this.q.identity(), this.s.set(1, 1, 1));
          this.spikes.setMatrixAt(ns++, this.m);
        }
        continue;
      }
      const dc = tr.dc ?? 0;
      const dr = tr.dr ?? 0;
      const yaw = Math.atan2(dc, dr);
      this.q.setFromAxisAngle(this.v.set(0, 1, 0), yaw);
      // The slit on the wall face, glowing ember-red while it warns.
      this.m.compose(this.v.set(tr.c + 0.5 + dc * 0.52, SLIT_Y, tr.r + 0.5 + dr * 0.52), this.q, this.s.set(1, 1, 1));
      this.slits.setMatrixAt(nf, this.m);
      this.slits.setColorAt(nf, this.c.copy(black).lerp(warnHot, 0.25 + glow * 0.75));
      // The stripe along its line (additive: black = gone while idle).
      const l = dartLine(tr);
      const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) / U;
      this.m.compose(this.v.set((l.x1 + l.x2) / 2 / U, 0.02, (l.y1 + l.y2) / 2 / U), this.q, this.s.set(0.16, 1, len));
      this.stripes.setMatrixAt(nf, this.m);
      this.stripes.setColorAt(nf++, this.c.copy(black).lerp(warnHot, glow * 0.7));
      // The dart crossing just after it fired (not drawn under reduced motion: the stripe flash is enough).
      const fly = reduced ? null : dartFlight(trapPhaseMs(tr, now) % TRAP_PERIOD_MS);
      if (fly !== null) {
        this.m.compose(this.v.set((l.x1 + (l.x2 - l.x1) * fly) / U, SLIT_Y, (l.y1 + (l.y2 - l.y1) * fly) / U), this.q, this.s.set(1, 1, 1));
        this.darts.setMatrixAt(nd++, this.m);
      }
    }
    this.plates.count = np;
    this.spikes.count = ns;
    this.slits.count = nf;
    this.stripes.count = nf;
    this.darts.count = nd;
    for (const im of [this.plates, this.spikes, this.slits, this.stripes, this.darts]) {
      if (im.count === 0) continue;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
}
