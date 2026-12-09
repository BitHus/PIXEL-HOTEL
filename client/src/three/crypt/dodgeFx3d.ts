// L7 DODGE ENEMIES in 3D (draw only; the plan is dodgeLines.ts, the rules are shared/ ranged.ts): aim lines, warning lines, beams,
// arrows and the laser room's wall eyes with CHEAP meshes: one instanced quad mesh for every line piece (additive, drawn over the
// floor and props so a tell is never hidden), one instanced arrow mesh, one instanced eye mesh = 3 draw calls for all of it.
// SHAPE + SOUND, never colour only: dashed = aim, solid thin with beads = warning, wide bar = beam; cue() plays the tell's tune.
// REDUCED MOTION: no marching dashes, no blinking; the lines stand still and only grow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUNGEON_BLOCK, windupProgressOf, type DungeonRun } from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { hex } from '../kit.ts';
import { DODGE_CUES, dashSpans, dodgeLines, lineLit, type DodgeCue } from './dodgeLines.ts';

const U = DUNGEON_BLOCK;
const BARS = 220;
const ARROWS = 16;
const EYES = 8;
/** The same cue plays at most once per this long (s): a laser room's three eyes do not stutter. */
const CUE_GAP_S = 0.12;
const AIM = new THREE.Color(hex('red'));
const AIM_HOT = new THREE.Color(hex('orange'));
const LASER = new THREE.Color(hex('cyan'));
const CORE = new THREE.Color(hex('white'));

export class DodgeFx3d {
  readonly group = new THREE.Group();
  private readonly bars: THREE.InstancedMesh;
  private readonly arrows: THREE.InstancedMesh;
  private readonly eyes: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly c = new THREE.Color();
  private readonly pos = new THREE.Vector3();
  private readonly scl = new THREE.Vector3();
  /** Arrows between two ticks: the last rule position and when it was seen (s), so the flight is smooth. */
  private readonly seen = new Map<number, { x: number; y: number; at: number }>();
  private readonly cueAt = new Map<DodgeCue, number>();
  private n = 0;

  constructor(parent: THREE.Object3D) {
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.bars = new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }), BARS);
    this.bars.renderOrder = 19;
    this.bars.frustumCulled = false;
    this.bars.count = 0;
    // The arrow: a shaft, a head and two fletchings along +z.
    const shaft = new THREE.BoxGeometry(0.045, 0.045, 0.5);
    const head = new THREE.ConeGeometry(0.075, 0.18, 4).rotateX(Math.PI / 2).translate(0, 0, 0.33);
    const fletch = new THREE.BoxGeometry(0.16, 0.02, 0.12).translate(0, 0, -0.22);
    const arrow = mergeGeometries([shaft, head, fletch], false)!;
    for (const g of [shaft, head, fletch]) g.dispose();
    this.arrows = new THREE.InstancedMesh(arrow, new THREE.MeshBasicMaterial({ color: hex('butter') }), ARROWS);
    this.arrows.frustumCulled = false;
    this.arrows.count = 0;
    this.eyes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), EYES);
    this.eyes.frustumCulled = false;
    this.eyes.count = 0;
    for (const mesh of [this.bars, this.arrows, this.eyes]) mesh.raycast = () => {};
    this.group.add(this.bars, this.arrows, this.eyes);
    parent.add(this.group);
  }

  clear(): void {
    this.bars.count = this.arrows.count = this.eyes.count = 0;
    this.seen.clear();
  }

  /** The tell's sound (aim locked, arrow away, beam charging, beam burning). */
  cue(name: DodgeCue, t: number): void {
    if (t - (this.cueAt.get(name) ?? -9) < CUE_GAP_S) return;
    this.cueAt.set(name, t);
    audio3d.tune(DODGE_CUES[name]);
  }

  /** One quad on the floor from `a` to `b` units along the line (x1, z1) -> (x2, z2), `w` wide; turn = a diamond bead instead. */
  private bar(x1: number, z1: number, dx: number, dz: number, a: number, b: number, w: number, color: THREE.Color, bright: number, diamond = false): void {
    if (this.n >= BARS) return;
    const mid = (a + b) / 2;
    const yaw = Math.atan2(dx, dz) + (diamond ? Math.PI / 4 : 0);
    this.q.setFromAxisAngle(this.up, yaw);
    this.m.compose(this.pos.set(x1 + dx * mid, 0.04, z1 + dz * mid), this.q, this.scl.set(w, 1, diamond ? w : Math.max(0.01, b - a)));
    this.bars.setMatrixAt(this.n, this.m);
    this.bars.setColorAt(this.n, this.c.copy(color).multiplyScalar(bright));
    this.n++;
  }

  update(t: number, run: DungeonRun, lit: ReadonlySet<number>, reduced: boolean): void {
    this.n = 0;
    const cols = run.map.cols;
    // 3.2b: a ?mobs=1 run has no dodge state but its Tomb Rams draw their lane here too.
    if (!run.dodge && !run.mobs) {
      if (this.bars.count + this.arrows.count + this.eyes.count > 0) this.clear();
      return;
    }
    const blink = (hz: number): number => (reduced ? 1 : 0.7 + 0.3 * Math.sign(Math.sin(t * hz)));
    for (const l of dodgeLines(run, (e) => windupProgressOf(run, e))) {
      if (!lineLit(l, lit, cols)) continue;
      const len = Math.hypot(l.x2 - l.x1, l.z2 - l.z1);
      if (len < 0.05) continue;
      const dx = (l.x2 - l.x1) / len;
      const dz = (l.z2 - l.z1) / len;
      if (l.kind === 'aim' || l.kind === 'aim_locked') {
        // DASHED: thin and dim while it follows you; thick, bright and still once locked, with a diamond head where it ends.
        const locked = l.kind === 'aim_locked';
        const march = reduced || locked ? 0 : t * 1.4;
        for (const [a, b] of dashSpans(len, locked ? 0.42 : 0.26, locked ? 0.14 : 0.22, march)) this.bar(l.x1, l.z1, dx, dz, a, b, locked ? 0.13 : 0.06, locked ? AIM_HOT : AIM, locked ? blink(26) : 0.55);
        if (locked) this.bar(l.x1, l.z1, dx, dz, len, len, 0.3, AIM_HOT, 1, true);
      } else if (l.kind === 'warn') {
        // SOLID and thin, growing with the charge, a diamond bead every block; it flickers in the last third.
        const w = 0.04 + 0.07 * l.k;
        this.bar(l.x1, l.z1, dx, dz, 0, len, w, LASER, (0.3 + 0.5 * l.k) * (l.k > 0.66 ? blink(30) : 1));
        for (let a = 0.5; a < len; a += 1) this.bar(l.x1, l.z1, dx, dz, a, a, 0.1 + 0.1 * l.k, LASER, 0.5 + 0.5 * l.k, true);
      } else {
        // The BEAM: a wide soft bar with a white-hot core.
        this.bar(l.x1, l.z1, dx, dz, 0, len, 0.62, LASER, 0.45);
        this.bar(l.x1, l.z1, dx, dz, 0, len, 0.3, LASER, 0.9);
        this.bar(l.x1, l.z1, dx, dz, 0, len, 0.12, CORE, 1);
      }
    }

    // Arrows: the rule's position, flown on between two ticks at the arrow's own speed; a short floor mark under each (its shadow line).
    let na = 0;
    const alive = new Set<number>();
    for (const s of run.dodge?.shots ?? []) {
      alive.add(s.id);
      let seen = this.seen.get(s.id);
      if (!seen || seen.x !== s.x || seen.y !== s.y) this.seen.set(s.id, (seen = { x: s.x, y: s.y, at: t }));
      const ahead = (s.speed * Math.min(0.1, Math.max(0, t - seen.at))) / U;
      const x = s.x / U + s.dx * ahead;
      const z = s.y / U + s.dy * ahead;
      if (na >= ARROWS || !lit.has(Math.floor(s.y / U) * cols + Math.floor(s.x / U))) continue;
      this.q.setFromAxisAngle(this.up, Math.atan2(s.dx, s.dy));
      this.m.compose(this.pos.set(x, 0.72, z), this.q, this.scl.set(1, 1, 1));
      this.arrows.setMatrixAt(na++, this.m);
      this.bar(x, z, s.dx, s.dy, -0.3, 0.3, 0.07, AIM_HOT, s.spent ? 0.25 : 0.8);
    }
    for (const id of [...this.seen.keys()]) if (!alive.has(id)) this.seen.delete(id);
    this.arrows.count = na;
    if (na > 0) this.arrows.instanceMatrix.needsUpdate = true;

    // The laser room's wall eyes: a small crystal at the start of each line; it swells while its beam charges.
    let ne = 0;
    for (const em of run.dodge?.emitters ?? []) {
      if (ne >= EYES || !lit.has(Math.floor(em.y1 / U) * cols + Math.floor((em.x1 + 1) / U))) continue;
      const beam = run.dodge?.beams.find((b) => b.ownerId === -em.id);
      const k = beam ? Math.min(1, Math.max(0, (run.timeMs - beam.warnAt) / Math.max(1, beam.fireAt - beam.warnAt))) : 0;
      this.q.setFromAxisAngle(this.up, reduced ? 0 : t * (1 + 3 * k));
      const s = 1 + 0.6 * k;
      this.m.compose(this.pos.set(em.x1 / U + 0.12, 0.55, em.y1 / U), this.q, this.scl.set(s, s * 1.3, s));
      this.eyes.setMatrixAt(ne, this.m);
      this.eyes.setColorAt(ne, this.c.copy(LASER).lerp(CORE, k * 0.8));
      ne++;
    }
    this.eyes.count = ne;
    if (ne > 0) {
      this.eyes.instanceMatrix.needsUpdate = true;
      if (this.eyes.instanceColor) this.eyes.instanceColor.needsUpdate = true;
    }

    this.bars.count = this.n;
    if (this.n > 0) {
      this.bars.instanceMatrix.needsUpdate = true;
      if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of [this.bars, this.arrows, this.eyes]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.group.removeFromParent();
  }
}
