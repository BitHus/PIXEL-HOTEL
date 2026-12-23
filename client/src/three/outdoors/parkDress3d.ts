// L2e TOWN PARK slice 1 (docs/PLAN-TOWN-PARK.md): the lakeside dressed as the town park. The south GATE (DOORS D9: two old trees bent into an arch
// with a castle board and a hanging lantern: the way back to the square), low clipped HEDGES with flower strips, wooden BENCHES that
// face the pond, iron LAMP POSTS that glow at night with a soft pool on the grass, and a GRAVEL PATH from the gate to the pier. Look only
// (parkPlan.ts keeps it out of the way). Every plain colour is ONE lite batch (room/mergeStatic.ts): the dressing costs 4 draw calls
// (batch, lamp glass, night pools, flowers) + a shadow proxy. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cyl, hex, U } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { flowerMesh, hash2 } from './outdoorKit.ts';
import { parkPlan, type ParkPlan } from './parkPlan.ts';

export interface ParkDress {
  group: THREE.Group;
  /** The lamps' glass (its glow follows the hour: lakeSee3d.ts must not copy it). */
  glass: THREE.Material;
  /** Midwinter: what is kept clear of snow (the trodden path, the swept benches); empty otherwise. */
  bare: readonly THREE.Object3D[];
  night(n: boolean): void;
  /** TOWN 10 DEC: the park follows the town's hour grade: lamps and their pools fade in with the dark (0 day .. 1 night). */
  dusk(dark: number): void;
}

function bench(p: THREE.Object3D, x: number, z: number, yaw: number): void {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = yaw;
  // Seat slats, a back board on two posts, iron side frames.
  for (const dz of [-0.06, 0.14]) box(b, 1.3, 0.06, 0.18, 'oak', 0, 0.38, dz, 0.025);
  box(b, 1.3, 0.1, 0.06, 'oak', 0, 0.58, -0.2, 0.02);
  box(b, 1.3, 0.1, 0.06, 'oak', 0, 0.74, -0.2, 0.02);
  for (const sx of [-0.56, 0.56]) {
    box(b, 0.07, 0.38, 0.07, 'ink', sx, 0, 0.16, 0);
    box(b, 0.07, 0.86, 0.07, 'ink', sx, 0, -0.2, 0);
    box(b, 0.07, 0.05, 0.46, 'ink', sx, 0.33, -0.02, 0);
  }
  p.add(b);
}

function lampPost(p: THREE.Object3D, glass: THREE.Material, x: number, z: number): void {
  cyl(p, 0.13, 0.16, 0.16, 'slate', x, 0, z, 8);
  cyl(p, 0.045, 0.055, 1.75, 'ink', x, 0.16, z, 6);
  box(p, 0.26, 0.05, 0.26, 'ink', x, 1.86, z, 0);
  box(p, 0.2, 0.26, 0.2, glass, x, 1.91, z, 0.02);
  cyl(p, 0, 0.19, 0.16, 'ink', x, 2.17, z, 4).rotation.y = Math.PI / 4;
}

function hedge(p: THREE.Object3D, r: ParkPlan['hedges'][number], salt: number): void {
  const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
  const n = Math.max(1, Math.round(len / 1.1));
  const along = r.z0 === r.z1;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n;
    const x = r.x0 + (r.x1 - r.x0) * a;
    const z = r.z0 + (r.z1 - r.z0) * a;
    const piece = len / n + 0.04;
    const tall = 0.46 + hash2(i, salt, 5) * 0.08;
    const tone = hash2(i, salt, 9) > 0.5 ? 'green' : 'forest';
    box(p, along ? piece : 0.5, tall, along ? 0.5 : piece, tone, x, 0, z, 0.14);
  }
}

/** A tapering limb from a to b (x, y in the gate's plane at depth z): one 7-sided cylinder turned about z. */
function limb(p: THREE.Object3D, a: readonly [number, number], b: readonly [number, number], r0: number, r1: number, z: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const m = cyl(p, r1, r0, len + 0.06, 'walnut', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (len + 0.06) / 2, z, 7);
  m.rotation.z = -Math.atan2(dx, dy);
}

/**
 * DOORS D9 (PLAN-DOORS-14DEC 3, 'PARK'): the south gate is TWO OLD TREES that bend toward each other into an arch, their crowns meeting
 * over the path, a lantern hanging where they touch (glass = the night glow material) and the little castle board nailed to the left trunk
 * (the way back to the square). Same spot and width as the old stone gate; about 600 triangles, all in the park's one lite batch.
 */
function gate(p: THREE.Object3D, glass: THREE.Material, g: ParkPlan['gate']): void {
  const half = g.gap / 2 + 0.3;
  // Each trunk: four limbs from a wide root to the meeting point over the middle (mirrored).
  const bend: readonly (readonly [number, number])[] = [[half, 0], [half - 0.05, 0.85], [half - 0.3, 1.65], [0.62, 2.25], [0, 2.42]];
  const radius = [0.22, 0.18, 0.15, 0.12, 0.09];
  for (const s of [-1, 1]) {
    for (let i = 0; i < bend.length - 1; i++) {
      const a = bend[i]!;
      const b = bend[i + 1]!;
      limb(p, [g.x + s * a[0], a[1]], [g.x + s * b[0], b[1]], radius[i]!, radius[i + 1]!, g.z);
    }
    // Roots spreading over the grass, and a short side branch.
    for (const [rx, rz, ry] of [[0.26, 0.12, 0.5], [-0.2, 0.18, -0.6], [0.05, -0.24, 1.4]] as const)
      box(p, 0.34, 0.1, 0.12, 'walnut', g.x + s * (half + rx), 0, g.z + rz, 0).rotation.y = ry * s;
    limb(p, [g.x + s * (half - 0.1), 1.35], [g.x + s * (half + 0.45), 1.95], 0.07, 0.04, g.z);
  }
  // The crowns: leafy clumps along the arch (green and forest), one on the side branches.
  const clumps: readonly (readonly [number, number, number, 'green' | 'forest'])[] = [
    [half + 0.45, 2.0, 0.34, 'forest'], [half - 0.15, 2.05, 0.4, 'green'], [0.75, 2.5, 0.42, 'forest'], [0.22, 2.68, 0.36, 'green'],
  ];
  for (const s of [-1, 1]) for (const [cx, cy, r, tone] of clumps) ball(p, r, tone, g.x + s * cx, cy, g.z + (s > 0 ? 0.06 : -0.04), 0);
  ball(p, 0.32, 'forest', g.x, 2.78, g.z - 0.05, 0);
  // The lantern hanging where the trees meet: a short chain, an iron cap, the lit glass, an iron base.
  box(p, 0.03, 0.22, 0.03, 'ink', g.x, 2.12, g.z + 0.02, 0);
  box(p, 0.24, 0.05, 0.24, 'ink', g.x, 2.08, g.z + 0.02, 0);
  box(p, 0.18, 0.24, 0.18, glass, g.x, 1.84, g.z + 0.02, 0);
  box(p, 0.22, 0.04, 0.22, 'ink', g.x, 1.8, g.z + 0.02, 0);
  // The board on the left trunk, facing the park: a little castle painted on it (a wall with three merlons and a door).
  const bx = g.x - half + 0.02;
  const bz = g.z + 0.22;
  box(p, 0.62, 0.34, 0.05, 'oak', bx, 0.95, bz, 0);
  box(p, 0.52, 0.24, 0.02, 'cream', bx, 1.0, bz + 0.03, 0);
  box(p, 0.3, 0.08, 0.01, 'slate', bx, 1.06, bz + 0.045, 0);
  for (const mx of [-0.11, 0, 0.11]) box(p, 0.06, 0.05, 0.01, 'slate', bx + mx, 1.14, bz + 0.045, 0);
  box(p, 0.07, 0.06, 0.012, 'walnut', bx, 1.06, bz + 0.05, 0);
}

/** The gravel path: a ribbon along the plan's points, slightly above the grass, warm tan with a soft speckle (vertex colours). */
function gravelPath(points: readonly { x: number; z: number }[], width: number, winter = false): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color(hex('tan'));
  const edge = new THREE.Color(hex('sand'));
  if (winter) {
    // Trodden snow: the gravel shows through in the middle, the edges are pressed snow.
    base.lerp(new THREE.Color(hex('silver')), 0.5);
    edge.lerp(new THREE.Color(hex('silver')), 0.85);
  }
  const c = new THREE.Color();
  const steps: { x: number; z: number; nx: number; nz: number }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(2, Math.ceil(len / 0.35));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      steps.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: -(b.z - a.z) / len, nz: (b.x - a.x) / len });
    }
  }
  const last = points[points.length - 1]!;
  const prev = steps[steps.length - 1]!;
  steps.push({ x: last.x, z: last.z, nx: prev.nx, nz: prev.nz });
  steps.forEach((s, i) => {
    // The edge wobbles a little, so it reads trodden, not drawn with a ruler.
    const wL = width / 2 + (hash2(i, 1, 31) - 0.5) * 0.14;
    const wR = width / 2 + (hash2(i, 2, 31) - 0.5) * 0.14;
    for (const [w, k] of [[-wL, 0], [0, 1], [wR, 2]] as const) {
      pos.push(s.x + s.nx * w, 0.014, s.z + s.nz * w);
      c.copy(k === 1 ? base : edge).multiplyScalar(0.92 + hash2(i, k, 37) * 0.12);
      col.push(c.r, c.g, c.b);
    }
    if (i > 0) {
      const a = (i - 1) * 3;
      const b = i * 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true;
  m.name = 'park-path';
  return m;
}

/** Soft warm pools under the lamps at night: one mesh of flat discs, additive. */
function lightPools(spots: readonly { x: number; z: number }[]): THREE.Mesh {
  const discs = spots.map((s) => new THREE.CircleGeometry(1.35, 20).rotateX(-Math.PI / 2).translate(s.x, 0.03, s.z));
  const geo = mergeGeometries(discs, false) ?? new THREE.BufferGeometry();
  for (const d of discs) d.dispose();
  const tex = poolTexture();
  // UVs per disc already run 0..1 over each circle: the radial texture fades every pool to its rim.
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex('butter'), map: tex, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.renderOrder = 2;
  m.name = 'park-pools';
  m.visible = false;
  return m;
}

let poolTex: THREE.Texture | null = null;
function poolTexture(): THREE.Texture {
  if (poolTex) return poolTex;
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.min(1, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2));
      const a = Math.round(255 * (1 - d) * (1 - d));
      data.set([255, 255, 255, a], (y * n + x) * 4);
    }
  poolTex = new THREE.DataTexture(data, n, n);
  poolTex.needsUpdate = true;
  return poolTex;
}

/** Builds the park dressing for the lakeside room (w x h cells, door middle at doorX cells) under `parent`. */
export function buildParkDress(parent: THREE.Object3D, roomW: number, roomH: number, doorXPx: number, winter = false): ParkDress {
  const plan = parkPlan(roomW / U, roomH / U, doorXPx / U);
  const group = new THREE.Group();
  group.name = 'park-dress';
  const glass = new THREE.MeshStandardMaterial({ color: hex('butter'), emissive: new THREE.Color(hex('orange')), emissiveIntensity: 0.25, roughness: 0.4 });
  const solid = new THREE.Group();
  gate(solid, glass, plan.gate);
  plan.hedges.forEach((r, i) => hedge(solid, r, i * 13 + 1));
  // Midwinter: the benches are swept (people sit on them), so they stay out of the batch that gets snow.
  const benches = winter ? new THREE.Group() : solid;
  for (const b of plan.benches) bench(benches, b.x, b.z, b.yaw);
  for (const l of plan.lamps) lampPost(solid, glass, l.x, l.z);
  group.add(solid);
  mergeStatic(solid, { lite: true });
  if (winter) {
    group.add(benches);
    mergeStatic(benches, { lite: true });
  }
  const path = gravelPath(plan.path, plan.pathWidth, winter);
  group.add(path);
  if (!winter) group.add(flowerMesh(plan.flowers.map((f, i) => ({ x: f.x, z: f.z, k: hash2(i, 3, 71) }))));
  const pools = lightPools([...plan.lamps, { x: plan.gate.x, z: plan.gate.z - 0.4 }]);
  group.add(pools);
  parent.add(group);
  return {
    group,
    glass,
    bare: winter ? [path, benches] : [],
    night(n) {
      glass.emissiveIntensity = n ? 2.2 : 0.25;
      pools.visible = n;
      (pools.material as THREE.MeshBasicMaterial).opacity = 0.75;
    },
    dusk(dark) {
      const k = Math.max(0, Math.min(1, dark));
      glass.emissiveIntensity = 0.25 + (2.2 - 0.25) * k;
      (pools.material as THREE.MeshBasicMaterial).opacity = 0.75 * k;
      pools.visible = k > 0.02;
    },
  };
}
