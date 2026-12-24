// 3D outdoors: small shared pieces for the farm and the lakeside (a seeded hash, a round leafy tree, grass tufts, butterflies,
// fireflies). Code-made models only, colours from kit.ts. No rules here.
import * as THREE from 'three';
import { BARK, type Bunch, crown as addCrown, LEAF, type Soup, stump, tier, trunk } from '../nature/foliage.ts';
import { box, cyl, hex, mat } from '../kit.ts';
import { createSkyBackdrop } from '../fx/skyDome3d.ts';


/** A stable 0..1 hash of two integers (the same cell always gets the same tuft, flower, lily pad). */
export function hash2(a: number, b: number, salt = 0): number {
  let h = (a * 374761393 + b * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let leafMat: THREE.MeshStandardMaterial | null = null;
/** A leaf kit triangle list (nature/foliage.ts) as one mesh; every such mesh shares one matte vertex-colour material. */
export function soupMesh(s: Soup): THREE.Mesh {
  const m = new THREE.Mesh(soupGeometry(s), (leafMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function soupGeometry(s: Soup): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  return g;
}
const soup = (): Soup => ({ pos: [], nrm: [], col: [] });

/** The round tree's crown (its middle 1.5 up, about 0.8 wide at s = 1), four looks by `seed`: a heavy oak, an upright elm, a low apple and
 * a pale parasol. */
function roundCrown(out: Soup, s: number, seed: number): void {
  const looks: readonly [Bunch[], (typeof LEAF)['oak']][] = [
    [[...tier(5, 0.54, 1.3, 0.42, 0.35, seed), ...tier(3, 0.28, 1.74, 0.44, 0.35, seed + 1)], LEAF.oak],
    [[...tier(4, 0.36, 1.24, 0.42, 0.38, seed), ...tier(3, 0.26, 1.74, 0.4, 0.36, seed + 1), { x: 0, y: 2.16, z: 0, r: 0.34, h: 0.3 }], LEAF.elm],
    [[...tier(5, 0.5, 1.22, 0.4, 0.32, seed), ...tier(3, 0.26, 1.58, 0.42, 0.33, seed + 1)], LEAF.apple],
    [[{ x: 0, y: 1.5, z: 0, r: 0.5, h: 0.32 }, ...tier(6, 0.6, 1.4, 0.36, 0.28, seed), ...tier(3, 0.26, 1.72, 0.38, 0.28, seed + 1)], LEAF.pear],
  ];
  const [list, tone] = looks[seed % looks.length]!;
  addCrown(out, list, tone, { s, seed });
}
const roundTrunk = (out: Soup, s: number, seed: number): void =>
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, 0.26 * s], [0.06 * s, 0.22 * s, 0, 0.18 * s], [0, 1.25 * s, 0, 0.13 * s]], n: 6, roots: 0.85, seed }, BARK.oak);

/** A round leafy tree of the leaf kit. y = 0 at its foot; about 2.2 units tall at s = 1. Two draw calls: the trunk, and the crown as a
 *  group of its own (it sways, the tree shakes and falls). */
export function leafyTree(s = 1, tone = 0): THREE.Group {
  const t = new THREE.Group();
  const [wood, leaves] = [soup(), soup()];
  roundTrunk(wood, s, tone);
  roundCrown(leaves, s, tone);
  const crown = new THREE.Group();
  crown.name = 'crown';
  crown.add(soupMesh(leaves));
  t.add(crown, soupMesh(wood));
  return t;
}
/** What is left of a chopped tree, and the young tree that grows from it. */
export function treeStump(r = 0.22, h = 0.28): THREE.Mesh {
  const s = soup();
  stump(s, 0, 0, 0, { r, h, n: 8, seed: 3, moss: true }, BARK.oak);
  return soupMesh(s);
}
export function youngTree(): THREE.Mesh {
  const s = soup();
  stump(s, 0, 0, 0, { r: 0.2, h: 0.2, n: 8, seed: 3 }, BARK.oak);
  trunk(s, 0.05, 0.18, 0, { line: [[0, 0, 0, 0.04], [0, 0.46, 0, 0.03]], n: 4 }, BARK.birch);
  addCrown(s, [{ x: 0.05, y: 0.74, z: 0, r: 0.2, h: 0.17 }, { x: -0.08, y: 0.6, z: 0.05, r: 0.13, h: 0.11 }, { x: 0.17, y: 0.62, z: -0.04, r: 0.13, h: 0.11 }], LEAF.apple, { seed: 2 });
  return soupMesh(s);
}

/** Grass tufts as ONE instanced mesh: a few blades per given spot. */
export function tuftMesh(spots: readonly { x: number; z: number; k: number }[]): THREE.InstancedMesh {
  const geo = new THREE.ConeGeometry(0.04, 0.18, 4);
  geo.translate(0, 0.09, 0);
  // White base: the instance colours are the blade colours (a green base would darken them to black at night).
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), Math.max(1, spots.length * 3));
  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let i = 0;
  for (const s of spots) {
    for (let b = 0; b < 3; b++) {
      e.set((b - 1) * 0.35, s.k * 6, 0);
      q.setFromEuler(e);
      mx.compose(new THREE.Vector3(s.x + (b - 1) * 0.05, 0, s.z), q, new THREE.Vector3(1, 0.7 + s.k * 0.7, 1));
      m.setMatrixAt(i, mx);
      m.setColorAt(i, new THREE.Color(hex(b === 1 ? 'lime' : 'green')));
      i++;
    }
  }
  m.count = i;
  m.receiveShadow = true;
  return m;
}

/** Little flowers as ONE instanced mesh (a coloured blob on a stem height). */
export function flowerMesh(spots: readonly { x: number; z: number; k: number }[]): THREE.InstancedMesh {
  const geo = new THREE.IcosahedronGeometry(0.06, 0);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), Math.max(1, spots.length));
  const colours = ['white', 'butter', 'orchid', 'sky', 'red'] as const;
  const mx = new THREE.Matrix4();
  spots.forEach((s, i) => {
    mx.makeTranslation(s.x, 0.14, s.z);
    m.setMatrixAt(i, mx);
    m.setColorAt(i, new THREE.Color(hex(colours[Math.floor(s.k * colours.length)]!)));
  });
  m.count = spots.length;
  return m;
}

/** A flyer's pose at time t around its home (Flyers; the realm's instanced meadow life, realm/realmLife3d.ts, uses the same motion). */
export function flyerPose(t: number, phase: number, home: { x: number; y: number; z: number }, range: number): { x: number; y: number; z: number; yaw: number; flap: number } {
  const a = t * 0.5 + phase;
  return {
    x: home.x + Math.sin(a) * range,
    y: home.y + Math.sin(t * 2.3 + phase) * 0.15,
    z: home.z + Math.sin(a * 1.3 + 1) * range * 0.7,
    yaw: Math.atan2(Math.cos(a), Math.cos(a * 1.3 + 1) * 1.3),
    flap: Math.sin(t * 18 + phase) * 0.9,
  };
}

/** A firefly's offset from its spot and its glow scale at time t (Fireflies and realm/realmLife3d.ts). */
export function fireflyPose(t: number, ph: number): { dx: number; dy: number; dz: number; glow: number } {
  return { dx: Math.sin(t * 0.4 + ph) * 0.6, dy: 0.5 + Math.sin(t * 0.9 + ph) * 0.3, dz: Math.cos(t * 0.33 + ph) * 0.6, glow: Math.max(0.05, Math.sin(t * 1.7 + ph)) };
}

interface Flyer {
  root: THREE.Group;
  wings: THREE.Mesh[];
  phase: number;
  home: THREE.Vector3;
  range: number;
}

/** Butterflies (day) or dragonflies wandering around a home point; update(t) flaps and moves them. */
export class Flyers {
  readonly group = new THREE.Group();
  private readonly list: Flyer[] = [];

  constructor(homes: readonly { x: number; z: number }[], colours: readonly string[], range = 2, height = 0.8, kind: 'butterfly' | 'dragonfly' = 'butterfly') {
    // LOOK 18 DEC (tester: park dragonflies read as flat teal rectangles floating in the air): the wing plane stood UPRIGHT (PlaneGeometry
    // is x-y) and the flap about z only spun it inside its own plane. Now it lies flat (x-z) so the flap lifts it; a dragonfly has a long
    // coloured body with two pairs of thin pale wings instead of two big coloured cards.
    const dragon = kind === 'dragonfly';
    this.group.name = kind;
    const wingGeo = dragon ? new THREE.PlaneGeometry(0.18, 0.05) : new THREE.PlaneGeometry(0.14, 0.1);
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.translate(dragon ? 0.095 : 0.07, 0, 0);
    const glassy = dragon ? new THREE.MeshStandardMaterial({ color: hex('white'), side: THREE.DoubleSide, roughness: 0.6, transparent: true, opacity: 0.75, depthWrite: false }) : null;
    homes.forEach((h, i) => {
      const root = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: colours[i % colours.length], side: THREE.DoubleSide, roughness: 0.8 });
      const wings = (dragon ? [0, 1, 2, 3] : [0, 1]).map((w) => {
        const wing = new THREE.Mesh(wingGeo, glassy ?? m);
        wing.rotation.y = w % 2 ? Math.PI : 0;
        if (dragon) wing.position.z = w < 2 ? 0.035 : -0.02;
        root.add(wing);
        return wing;
      });
      if (dragon) {
        box(root, 0.05, 0.045, 0.28, m, 0, -0.03, -0.05, 0);
        box(root, 0.065, 0.055, 0.06, 'outline', 0, -0.035, 0.1, 0);
      } else box(root, 0.03, 0.03, 0.12, 'outline', 0, -0.015, 0, 0);
      this.list.push({ root, wings, phase: i * 1.9, home: new THREE.Vector3(h.x, height, h.z), range });
      this.group.add(root);
    });
  }

  update(t: number): void {
    for (const f of this.list) {
      const p = flyerPose(t, f.phase, f.home, f.range);
      f.root.position.set(p.x, p.y, p.z);
      f.root.rotation.y = p.yaw;
      // The second wing of a pair is turned PI about y AFTER its flap (Euler XYZ), so the same angle lifts both tips together.
      for (const wing of f.wings) wing.rotation.z = p.flap;
    }
  }
}

/** Fireflies: small glowing dots that drift and blink (shown at night). */
export class Fireflies {
  readonly group = new THREE.Group();
  private readonly dots: { x: number; z: number; ph: number }[] = [];
  /** TOWN 10 DEC (FI-5): ONE instanced mesh for every dot (was one mesh each: 18-22 draw calls). */
  private readonly mesh: THREE.InstancedMesh;
  private readonly mx = new THREE.Matrix4();

  constructor(area: { x0: number; z0: number; x1: number; z1: number }, n: number, salt = 0) {
    const geo = new THREE.SphereGeometry(0.035, 6, 4);
    this.mesh = new THREE.InstancedMesh(geo, mat('butter', 3), Math.max(1, n));
    this.mesh.count = n;
    // The dots drift over the whole area: never culled by the (start) bounding sphere.
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      const x = area.x0 + hash2(i, 1, salt) * (area.x1 - area.x0);
      const z = area.z0 + hash2(i, 2, salt) * (area.z1 - area.z0);
      this.dots.push({ x, z, ph: i * 2.1 });
    }
    this.update(0);
    this.group.add(this.mesh);
  }

  update(t: number): void {
    this.dots.forEach((d, i) => {
      const p = fireflyPose(t, d.ph);
      this.mx.makeScale(p.glow, p.glow, p.glow).setPosition(d.x + p.dx, p.dy, d.z + p.dz);
      this.mesh.setMatrixAt(i, this.mx);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** ONE instanced mesh from a list of matrices (and optional colours): many equal pieces = one draw call. */
export function instanced(geo: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], list: readonly THREE.Matrix4[], colours?: readonly string[], shadow = true): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, material, Math.max(1, list.length));
  list.forEach((mx, i) => {
    m.setMatrixAt(i, mx);
    const c = colours?.[i];
    if (c) m.setColorAt(i, new THREE.Color(c));
  });
  m.count = list.length;
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
/** A matrix: position, a turn around y (and an optional tilt), a scale. */
export function placeAt(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, yaw = 0, tilt = 0): THREE.Matrix4 {
  tmpE.set(tilt, yaw, 0);
  tmpQ.setFromEuler(tmpE);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ, new THREE.Vector3(sx, sy, sz));
}

/**
 * The little island around an outdoor room: a grass ring flush with the ground (y = top) with a hole the size of the room
 * (w x h units, from 0,0), its earth side and a rocky underside. Returns the radius.
 */
export function islandAround(p: THREE.Object3D, w: number, h: number, top = -0.01, extra = 4): number {
  const cx = w / 2;
  const cz = h / 2;
  const radius = Math.hypot(cx, cz) + extra;
  createSkyBackdrop(p, top - 9); // LOOK 21 DEC point 3: a sky gradient + mist sea under the island instead of one flat colour (1 triangle)
  const shape = new THREE.Shape();
  shape.absarc(cx, -cz, radius, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  // Shape y = -z (the ring is turned flat below).
  hole.moveTo(0, 0);
  hole.lineTo(0, -h);
  hole.lineTo(w, -h);
  hole.lineTo(w, 0);
  hole.lineTo(0, 0);
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape, 48);
  geo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(geo, mat('green'));
  ring.position.y = top;
  ring.receiveShadow = true;
  p.add(ring);
  const side = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius - 0.3, 0.7, 48, 1, true), mat('walnut'));
  side.position.set(cx, top - 0.35, cz);
  p.add(side);
  cyl(p, radius - 0.3, radius * 0.45, 3, 'walnut', cx, top - 3.7, cz, 12);
  cyl(p, radius * 0.45, 0.2, 2.2, 'outline', cx, top - 5.9, cz, 9);
  return radius;
}

/** Round trees as THREE looks, each ONE instanced mesh: for the scenery around a place, never chopped. */
export function forest(spots: readonly { x: number; z: number; s: number }[], salt = 0): THREE.Group {
  const g = new THREE.Group();
  const at: THREE.Matrix4[][] = [[], [], []];
  const e = new THREE.Euler();
  spots.forEach((t, i) => {
    e.set(0, hash2(i, 3, salt) * Math.PI * 2, 0);
    at[Math.floor(hash2(i, 1, salt) * 3)]!.push(new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(t.s, t.s, t.s)));
  });
  at.forEach((list, k) => {
    if (!list.length) return;
    const s = soup();
    roundTrunk(s, 1, k);
    roundCrown(s, 1, k);
    g.add(instanced(soupGeometry(s), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), list));
  });
  return g;
}

/** Spots on the island ring (outside the room rectangle with a margin), seeded: trees near the rim, tufts and rocks between. */
export function ringSpots(w: number, h: number, radius: number, n: number, salt: number, keep: (x: number, z: number) => boolean = () => true): { x: number; z: number; k: number }[] {
  const out: { x: number; z: number; k: number }[] = [];
  const cx = w / 2;
  const cz = h / 2;
  for (let i = 0; i < n * 4 && out.length < n; i++) {
    const a = hash2(i, 7, salt) * Math.PI * 2;
    const d = Math.sqrt(hash2(i, 9, salt)) * (radius - 0.6);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (x > -0.8 && x < w + 0.8 && z > -0.8 && z < h + 0.8) continue;
    if (!keep(x, z)) continue;
    out.push({ x, z, k: hash2(i, 11, salt) });
  }
  return out;
}
