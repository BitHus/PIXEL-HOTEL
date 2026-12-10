// L2e TOWN PARK slice 1 (docs/PLAN-TOWN-PARK.md): the lakeside dressed as the town park. The south GATE (two stone posts, a timber arch
// with a 'Castle Square' board and two lanterns: the way back to the square), low clipped HEDGES with flower strips, wooden BENCHES that
// face the pond, iron LAMP POSTS that glow at night with a soft pool on the grass, and a GRAVEL PATH from the gate to the pier. Look only
// (parkPlan.ts keeps it out of the way). Every plain colour is ONE lite batch (room/mergeStatic.ts): the dressing costs 4 draw calls
// (batch, lamp glass, night pools, flowers) + a shadow proxy. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, hex, U } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { flowerMesh, hash2 } from './outdoorKit.ts';
import { parkPlan, type ParkPlan } from './parkPlan.ts';

export interface ParkDress {
  group: THREE.Group;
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

/** The gate: two stone posts with caps, a timber arch with a sign board, two lanterns (glass = the night glow material). */
function gate(p: THREE.Object3D, glass: THREE.Material, g: ParkPlan['gate']): void {
  const half = g.gap / 2 + 0.2;
  for (const s of [-1, 1]) {
    const x = g.x + s * half;
    box(p, 0.44, 1.7, 0.44, 'silver', x, 0, g.z, 0.05);
    box(p, 0.54, 0.12, 0.54, 'steel', x, 1.7, g.z, 0.03);
    box(p, 0.18, 0.24, 0.18, glass, x, 1.82, g.z, 0.02);
    box(p, 0.24, 0.05, 0.24, 'ink', x, 2.06, g.z, 0);
  }
  // The arch: a beam across, a lower rail, the sign board hanging under it.
  box(p, g.gap + 0.9, 0.16, 0.2, 'walnut', g.x, 2.16, g.z, 0.04);
  box(p, g.gap + 0.4, 0.08, 0.14, 'walnut', g.x, 1.88, g.z, 0.02);
  box(p, 1.3, 0.36, 0.06, 'oak', g.x, 1.42, g.z + 0.02, 0.03);
  box(p, 1.1, 0.2, 0.02, 'cream', g.x, 1.5, g.z + 0.06, 0);
  // A little castle painted on the board (the way to the square): a wall with three merlons and a door.
  box(p, 0.36, 0.08, 0.01, 'slate', g.x, 1.53, g.z + 0.075, 0);
  for (const mx of [-0.14, 0, 0.14]) box(p, 0.07, 0.05, 0.01, 'slate', g.x + mx, 1.61, g.z + 0.075, 0);
  box(p, 0.08, 0.06, 0.012, 'walnut', g.x, 1.53, g.z + 0.08, 0);
  // Two little ropes from the beam to the board.
  for (const s of [-0.5, 0.5]) box(p, 0.03, 0.1, 0.03, 'tan', g.x + s, 1.78, g.z + 0.02, 0);
}

/** The gravel path: a ribbon along the plan's points, slightly above the grass, warm tan with a soft speckle (vertex colours). */
function gravelPath(points: readonly { x: number; z: number }[], width: number): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color(hex('tan'));
  const edge = new THREE.Color(hex('sand'));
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
export function buildParkDress(parent: THREE.Object3D, roomW: number, roomH: number, doorXPx: number): ParkDress {
  const plan = parkPlan(roomW / U, roomH / U, doorXPx / U);
  const group = new THREE.Group();
  group.name = 'park-dress';
  const glass = new THREE.MeshStandardMaterial({ color: hex('butter'), emissive: new THREE.Color(hex('orange')), emissiveIntensity: 0.25, roughness: 0.4 });
  const solid = new THREE.Group();
  gate(solid, glass, plan.gate);
  plan.hedges.forEach((r, i) => hedge(solid, r, i * 13 + 1));
  for (const b of plan.benches) bench(solid, b.x, b.z, b.yaw);
  for (const l of plan.lamps) lampPost(solid, glass, l.x, l.z);
  group.add(solid);
  mergeStatic(solid, { lite: true });
  group.add(gravelPath(plan.path, plan.pathWidth));
  group.add(flowerMesh(plan.flowers.map((f, i) => ({ x: f.x, z: f.z, k: hash2(i, 3, 71) }))));
  const pools = lightPools([...plan.lamps, { x: plan.gate.x, z: plan.gate.z - 0.4 }]);
  group.add(pools);
  parent.add(group);
  return {
    group,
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
