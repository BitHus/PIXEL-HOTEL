// C3 TOY BLOCKS in the realm (shared/src/toyBlocks.ts + realm/toys.ts): the land mesh draws every block as a vertex-coloured cube, so a toy
// gets its LOOK from a small chunky model on that cube, drawn by InstancedParts (one draw call per part for all toys):
//   song block      three xylophone keys on its top in the colour of ITS NOTE (red C4 ... orchid E5) and a gold note on each side;
//                   the keys dip and flash when it plays.
//   spring cushion  a puffy quilted cushion with gold buttons and two gold coil bands; it squashes and pops on a bounce.
//   call bell       a brass counter bell on its top; it wobbles when rung.
//   lantern block   glowing panes with dark bars on its four sides and a cap; the nearest LANTERN_LIGHTS get a real warm light.
// The grid is scanned when the land changes (set). Draws only: the rules are in shared/.
import * as THREE from 'three';
import { realmSongNote, realmToyAt, isBlockId, isTapToy, toyUseOf, type PaletteName, type RealmGrid, type ToyUse } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat } from '../kit.ts';
import { coastalBeacon } from './coastalBeacon.ts';
import { type ChunkRef, type ColumnArea, chunkAreas, chunkSet, gridArea, inChunkSet } from './chunkScan.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { InstancedParts } from './instancedParts.ts';
import { WaterGauges } from './waterGauge3d.ts';

/** The colour of each note of the scale (0 = C4 ... 7 = E5): a rainbow, low = warm. */
export const NOTE_COLORS: readonly PaletteName[] = ['red', 'orange', 'gold', 'lime', 'green', 'cyan', 'sky', 'orchid'];
/** Real point lights for the lantern blocks nearest the avatar (the rest only glow). */
export const LANTERN_LIGHTS = 3;
const PULSE_MS = 320;
/** D27: the lit panes' brightness by full day (lerps to 1 with the dusk share); a lamp turned low, never dead. */
const DUSK_PANE_DAY_MIN = 0.55;

const unlit = new Map<PaletteName, THREE.MeshBasicMaterial>();
/** A flat, unlit colour (a glow that never goes dark at night). */
function glow(n: PaletteName): THREE.MeshBasicMaterial {
  let m = unlit.get(n);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: hex(n) });
    unlit.set(n, m);
  }
  return m;
}
let brass: THREE.MeshStandardMaterial | null = null;
const brassMat = (): THREE.MeshStandardMaterial => (brass ??= new THREE.MeshStandardMaterial({ color: hex('gold'), roughness: 0.35, metalness: 0.55 }));

/** The four side faces: offset (dx, dz) from the middle and the turn that makes a flat plate face out. */
const SIDES: readonly [number, number, number][] = [
  [0, 0.505, 0],
  [0, -0.505, Math.PI],
  [0.505, 0, Math.PI / 2],
  [-0.505, 0, -Math.PI / 2],
];

/** A flat emblem plate group on each side face (built facing +z at the face, then turned). */
function onSides(root: THREE.Group, make: (g: THREE.Group) => void): void {
  for (const [dx, dz, yaw] of SIDES) {
    const g = new THREE.Group();
    make(g);
    g.position.set(dx, 0, dz);
    g.rotation.y = yaw;
    root.add(g);
  }
}

const templates = new Map<string, THREE.Group>();
/** The model of a toy (song: one per note colour). Origin = the bottom middle of the block; the block spans y 0..1. */
function template(use: ToyUse, note: number): THREE.Group {
  const key = use === 'song' ? `song${note}` : use;
  let t = templates.get(key);
  if (t) return t;
  t = new THREE.Group();
  if (use === 'song') {
    const c = NOTE_COLORS[note] ?? 'gold';
    box(t, 0.9, 0.04, 0.07, 'walnut', 0, 0.995, -0.28, 0);
    box(t, 0.9, 0.04, 0.07, 'walnut', 0, 0.995, 0.28, 0);
    const keys = new THREE.Group();
    keys.name = 'keys';
    for (const [x, d] of [[-0.29, 0.66], [0, 0.78], [0.29, 0.66]] as const) box(keys, 0.24, 0.07, d, c, x, 1.02, 0, 0.02);
    t.add(keys);
    onSides(t, (g) => {
      box(g, 0.2, 0.15, 0.02, 'gold', -0.06, 0.3, 0, 0.03);
      box(g, 0.05, 0.36, 0.02, 'gold', 0.06, 0.37, 0, 0);
      box(g, 0.16, 0.06, 0.02, 'gold', 0.12, 0.67, 0, 0);
    });
  } else if (use === 'spring') {
    const pillow = new THREE.Group();
    pillow.name = 'pillow';
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8), mat('rose'));
    p.scale.set(0.98, 0.3, 0.98);
    pillow.add(p);
    for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]] as const) ball(pillow, 0.045, 'gold', x, 0.12, z, 0);
    pillow.position.y = 1;
    t.add(pillow);
    for (const y of [0.22, 0.5]) box(t, 1.03, 0.07, 1.03, brassMat(), 0, y, 0, 0);
  } else if (use === 'bell') {
    const bell = new THREE.Group();
    bell.name = 'bell';
    cyl(bell, 0.36, 0.38, 0.05, 'walnut', 0, 1, 0, 14);
    cyl(bell, 0.13, 0.3, 0.26, brassMat(), 0, 1.05, 0, 14);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), brassMat());
    dome.position.y = 1.31;
    bell.add(dome);
    ball(bell, 0.045, 'walnut', 0, 1.47, 0, 0);
    t.add(bell);
  } else {
    box(t, 1.05, 0.08, 1.05, 'walnut', 0, 0.97, 0, 0.02);
    box(t, 0.2, 0.08, 0.2, 'walnut', 0, 1.05, 0, 0.02);
    onSides(t, (g) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), glow('butter'));
      pane.position.set(0, 0.5, 0.004);
      g.add(pane);
      const core = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), glow('white'));
      core.position.set(0, 0.48, 0.006);
      g.add(core);
      box(g, 0.06, 0.66, 0.02, 'walnut', 0, 0.17, 0.01, 0);
      box(g, 0.66, 0.06, 0.02, 'walnut', 0, 0.47, 0.01, 0);
    });
  }
  t.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
  templates.set(key, t);
  return t;
}

// One instanced bucket for the entire beacon decoration. Keep it close to the glass
// so the signal never projects through a neighbouring build. +z is the outward face.
const signalBox = new THREE.BoxGeometry(1, 1, 1);
function beaconLens(root: THREE.Group, side: NonNullable<ReturnType<typeof coastalBeacon>>): THREE.Group {
  const lens = new THREE.Group();
  lens.position.set(side.dx, 0.5, side.dz);
  lens.rotation.y = Math.atan2(side.dx, side.dz);
  root.add(lens);
  const rays = new THREE.Group();
  lens.add(rays);
  const bar = (parent: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(signalBox, glow('butter'));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // Twin brass rings, a bright diamond and four short compass rays on the lens.
  for (const y of [-0.43, 0.43]) {
    for (const sign of [-1, 1]) {
      bar(lens, 1.03, 0.045, 0.035, 0, y, sign * 0.5);
      bar(lens, 0.035, 0.045, 0.965, sign * 0.5, y, 0);
    }
  }
  bar(lens, 0.29, 0.29, 0.07, 0, 0, 0.52).rotation.z = Math.PI / 4;
  for (const sign of [-1, 1]) {
    bar(rays, 0.12, 0.05, 0.045, sign * 0.315, 0, 0.525);
    bar(rays, 0.05, 0.12, 0.045, 0, sign * 0.315, 0.525);
  }
  return rays;
}

interface ToyView {
  side: ReturnType<typeof coastalBeacon>;
  rays: THREE.Group | null;
  use: ToyUse;
  x: number;
  y: number;
  z: number;
  note: number;
  root: THREE.Group;
  /** The moving part (keys, pillow, bell) or null. */
  part: THREE.Object3D | null;
  pulseAt: number;
  pulse: number;
}

/** True if the palette holds any toy kind (else the scan is skipped). */
function hasToys(g: RealmGrid): boolean {
  return g.palette.some((k) => {
    const id = k.split('@')[0]!;
    return isBlockId(id) && toyUseOf(id) !== null && !isTapToy(id); // D7 tap toys are plain blocks on the land
  });
}

export class RealmToys3d {
  readonly group = new THREE.Group();
  private readonly parts = new InstancedParts(this.group);
  private readonly waterGauges = new WaterGauges(this.parts);
  private readonly views = new Map<string, ToyView>();
  private readonly lights: THREE.PointLight[] = [];
  private reduced = false;
  private lightAt = -Infinity;
  /** D27 on the land: the dusk share (fx/duskGlow.ts; 1 = night or no clock): the lantern lights and lit panes burn low by day. */
  private dusk = 1;

  constructor(parent: THREE.Object3D) {
    this.group.name = 'realmToys';
    parent.add(this.group);
    for (let i = 0; i < LANTERN_LIGHTS; i++) {
      const l = new THREE.PointLight('#ffb64a', 0, 6, 1.5);
      this.lights.push(l);
      this.group.add(l);
    }
  }

  get count(): number {
    return this.views.size;
  }

  // A rope post is an ordinary block, not a toy. Read it after water and piers settle.
  syncGauges(g: RealmGrid, flows?: (x: number, y: number, z: number) => boolean): void {
    this.waterGauges.sync(g, flows);
  }

  gauges() { return this.waterGauges.list(); }

  /** D27: the land's dusk share (DUSK_GLOW_DAY by day .. 1 from dusk to dawn): lantern lights x share, the lit panes and beacon bars
   *  dim to DUSK_PANE_DAY_MIN .. 1 (shared unlit materials, so no extra draw call). */
  setDusk(share: number): void {
    const k = Math.max(0, Math.min(1, share));
    if (k === this.dusk) return;
    this.dusk = k;
    this.lightAt = -Infinity;
    const lit = DUSK_PANE_DAY_MIN + (1 - DUSK_PANE_DAY_MIN) * k;
    for (const n of ['butter', 'white'] as const) glow(n).color.set(hex(n)).multiplyScalar(lit);
  }

  /** Every toy shown now (e2e). */
  list(): { use: ToyUse; x: number; y: number; z: number; note: number; beacon?: boolean }[] {
    return [...this.views.values()].map((v) => ({ use: v.use, x: v.x, y: v.y, z: v.z, note: v.note, ...(v.side ? { beacon: true } : {}) }));
  }

  /** Rescans the land: a toy that is new (or whose note changed) gets its model, a gone one is removed. */
  set(g: RealmGrid): void {
    this.scan(g, [gridArea(g)], null);
  }

  /** LAND HOLD PERF: after a hit, place or plant: rescans only the `changed` chunks (realm3d refresh); toys elsewhere stay as they are. */
  setChunks(g: RealmGrid, changed: readonly ChunkRef[]): void {
    this.scan(g, chunkAreas(g, changed), chunkSet(changed));
  }

  /** Scans `areas`; a view in `within` (null = everywhere) that the scan did not see is removed. */
  private scan(g: RealmGrid, areas: readonly ColumnArea[], within: ReadonlySet<string> | null): void {
    const seen = new Set<string>();
    if (hasToys(g)) {
      for (const a of areas)
        for (let z = a.z0; z < a.z1; z++)
          for (let x = a.x0; x < a.x1; x++)
            for (let y = 1; y < g.h; y++) {
              const use = realmToyAt(g, x, y, z);
              if (!use) continue;
              const key = `${x},${y},${z}`;
              const note = use === 'song' ? (realmSongNote(g, x, y, z) ?? 0) : 0;
              seen.add(key);
              const had = this.views.get(key);
              const side = use === 'lantern' ? coastalBeacon(g, x, y, z) : null;
              if (had && had.use === use && had.note === note && had.side === side) continue;
              if (had) this.parts.remove(had.root);
              const root = template(use, note).clone();
              root.position.set(x + 0.5, y, z + 0.5);
              const part = root.getObjectByName(use === 'song' ? 'keys' : use === 'spring' ? 'pillow' : 'bell') ?? null;
              const rays = side ? beaconLens(root, side) : null;
              this.views.set(key, { side, rays, use, x, y, z, note, root, part, pulseAt: -Infinity, pulse: 0 });
              this.parts.add(root);
            }
    }
    for (const [key, v] of this.views) {
      if (seen.has(key) || (within && !inChunkSet(within, v.x, v.z))) continue;
      this.parts.remove(v.root);
      this.views.delete(key);
    }
    this.lightAt = -Infinity;
  }

  /** The toy at a cell plays its move (song keys dip, the cushion squashes by `strength` 0..1, the bell wobbles). `t` = the frame clock (s). */
  poke(x: number, y: number, z: number, t: number, strength = 1): void {
    const v = this.views.get(`${x},${y},${z}`);
    if (!v) return;
    v.pulseAt = t;
    v.pulse = Math.max(0.3, Math.min(1, strength));
  }

  /** Animates the moving parts, puts the lights on the nearest lanterns and writes the instances. */
  update(t: number, feet: { x: number; y: number; z: number }): void {
    if (t - this.lightAt > 0.25) this.reduced = prefersReducedMotion();
    this.waterGauges.update(t, this.reduced);
    for (const v of this.views.values()) {
      if (v.rays) {
        const elapsed = (t - v.pulseAt) * 1000;
        const signal = elapsed >= 0 && elapsed < PULSE_MS ? 0.36 * Math.sin(Math.PI * elapsed / PULSE_MS) : 0;
        const scale = this.reduced ? 1 : 0.96 + 0.08 * Math.sin(t * 1.6) + signal;
        v.rays.scale.set(scale, scale, 1);
      }
      if (!v.part) continue;
      const k = (t - v.pulseAt) * 1000;
      if (k < 0 || k > PULSE_MS) {
        if (v.part.userData.moved) {
          v.part.position.y = v.use === 'spring' ? 1 : 0;
          v.part.scale.set(1, 1, 1);
          v.part.rotation.set(0, 0, 0);
          v.part.userData.moved = false;
        }
        continue;
      }
      const f = Math.sin((k / PULSE_MS) * Math.PI); // 0 -> 1 -> 0
      v.part.userData.moved = true;
      if (v.use === 'song') v.part.position.y = -0.035 * f;
      else if (v.use === 'spring') {
        const squash = k < PULSE_MS * 0.35 ? 1 - 0.45 * v.pulse * Math.sin((k / (PULSE_MS * 0.35)) * Math.PI) : 1 + 0.25 * v.pulse * Math.sin(((k - PULSE_MS * 0.35) / (PULSE_MS * 0.65)) * Math.PI);
        v.part.scale.set(1 + (1 - squash) * 0.4, squash, 1 + (1 - squash) * 0.4);
        v.part.position.y = 1 - (1 - Math.min(1, squash)) * 0.08;
      } else if (v.use === 'bell') v.part.rotation.z = Math.sin(k / 30) * 0.18 * (1 - k / PULSE_MS);
    }
    if (t - this.lightAt > 0.25) {
      this.lightAt = t;
      const near = [...this.views.values()]
        .filter((v) => v.use === 'lantern')
        .map((v) => ({ v, d: (v.x + 0.5 - feet.x) ** 2 + (v.y - feet.y) ** 2 + (v.z + 0.5 - feet.z) ** 2 }))
        .sort((a, b) => a.d - b.d);
      this.lights.forEach((l, i) => {
        const n = near[i];
        const side = n?.v.side;
        const power = side ? (this.reduced ? 2.7 : 2.7 + 0.5 * Math.sin(t * 1.6)) : 4;
        l.intensity = n && n.d < 30 * 30 ? power * this.dusk : 0;
        if (n) l.position.set(n.v.x + 0.5 + (side?.dx ?? 0) * 0.22, n.v.y + 0.5, n.v.z + 0.5 + (side?.dz ?? 0) * 0.22);
      });
    }
    this.parts.sync();
  }

  dispose(): void {
    this.waterGauges.clear();
    this.parts.dispose();
    this.views.clear();
  }
}
