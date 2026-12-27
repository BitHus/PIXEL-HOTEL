// MINE 10 Dec: draws the CAVE DRESSING (caveDress.ts dressPlan): per piece kind one or two InstancedMeshes of a small merged model with
// vertex colours (a lit part and an unlit "glow" part: mushroom caps, crystal shards, the lantern's flame, the camp fire), only the pieces
// on seen cells. The camp fire gets one warm point light (always in the scene, 0 when there is no camp: no shader recompiles).
// Original low-poly shapes, palette colours only. Draws only: no rules, nothing blocks the walk.
import * as THREE from 'three';
import type { DungeonRun } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { DRESS_MAX, dressPlan, type DressKind, type DressPiece } from './caveDress.ts';
import { CAVE_DRESS } from './mineLooks.ts';
import { bandDress, mineBandAt } from './mineBand.ts';
import { mist } from './mineMist3d.ts';
import { glowTexture } from '../square/townNight3d.ts';
import { floorLook } from './mineMood.ts';
import type { ShaftLook } from './shaftLook.ts';

type Part = THREE.BufferGeometry;

/** A primitive in one colour, moved into place (non-indexed, with a colour attribute). */
export function part(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, rz = 0): Part {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.rotateX(rx);
  g.rotateZ(rz);
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}

export function merge(parts: Part[]): THREE.BufferGeometry {
  const n = parts.reduce((a, g) => a + g.attributes.position!.count, 0);
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let at = 0;
  for (const g of parts) {
    pos.set((g.attributes.position as THREE.BufferAttribute).array as Float32Array, at * 3);
    col.set((g.attributes.color as THREE.BufferAttribute).array as Float32Array, at * 3);
    at += g.attributes.position!.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

const cone = (r: number, h: number, sides = 5): THREE.BufferGeometry => new THREE.CylinderGeometry(0.015, r, h, sides, 1).translate(0, h / 2, 0);
const boxG = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);

/** A clump of three round-capped mushrooms (stalk and / or cap colour; null = leave that part out). */
function caps(stalk: string | null, cap: string | null, k: number): Part[] {
  return ([[0, 0, 0.3, 0.19], [0.2, 0.08, 0.18, 0.13], [-0.16, 0.13, 0.14, 0.11]] as const).flatMap(([x, z, h, r]) => [
    ...(stalk ? [part(new THREE.CylinderGeometry(r * 0.35 * k, r * 0.42 * k, h * k, 6).translate(0, (h * k) / 2, 0), stalk, x, 0, z)] : []),
    ...(cap ? [part(new THREE.SphereGeometry(r * k, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), cap, x, h * k, z)] : []),
  ]);
}

const picked = new Map<string, { stalks: THREE.BufferGeometry; caps: THREE.BufferGeometry }>();
/** M4: a clump you can PICK: fatter than the dressing's, with pale spots on its caps (cached). */
export function capGeometry(cap: 'brown_cap' | 'glowcap'): { stalks: THREE.BufferGeometry; caps: THREE.BufferGeometry } {
  let g = picked.get(cap);
  if (g) return g;
  const glow = cap === 'glowcap';
  const k = glow ? 1.7 : 1.6;
  const spots = ([[0.02, 0.18, 0.05, 0.05], [-0.09, 0.14, 0.06, 0.04], [0.08, 0.13, -0.08, 0.045], [0.22, 0.09, 0.12, 0.035]] as const).map(([x, y, z, r]) => part(new THREE.SphereGeometry(r * k, 5, 3), hex(glow ? 'white' : 'cream'), x * k, (x > 0.2 ? 0.18 : 0.3) * k + y * k * 0.92, z * k));
  g = { stalks: merge(caps(hex(glow ? 'silver' : 'cream'), null, k)), caps: merge([...caps(null, hex(glow ? 'cyan' : 'rust'), k), ...spots]) };
  picked.set(cap, g);
  return g;
}

/** The models: [lit parts, glow parts] per kind. */
function models(): Record<DressKind, [Part[], Part[]]> {
  const slate = hex('slate');
  const steel = hex('steel');
  const night = hex('night');
  const walnut = hex('walnut');
  const oak = hex('oak');
  const outline = hex('outline');
  const white = hex('white');
  // R21-LOOK-W10: one cell of cart track (rails along z, three sleepers), flat on the floor; the buffer stop adds two posts, a beam
  // across and two braces at +z. 72 and 132 triangles.
  const rails = (): Part[] => [
    ...[-0.33, 0, 0.33].map((z) => part(boxG(0.62, 0.035, 0.13), walnut, 0, 0, z)),
    part(boxG(0.05, 0.05, 1), steel, -0.2, 0.03, 0),
    part(boxG(0.05, 0.05, 1), steel, 0.2, 0.03, 0),
  ];
  return {
    track: [rails(), []],
    buffer: [
      [
        ...rails(),
        part(boxG(0.1, 0.42, 0.1), walnut, -0.2, 0, 0.34),
        part(boxG(0.1, 0.42, 0.1), walnut, 0.2, 0, 0.34),
        part(boxG(0.64, 0.13, 0.12), oak, 0, 0.26, 0.3),
        part(boxG(0.06, 0.4, 0.06), walnut, -0.2, 0.02, 0.04, 0.7),
        part(boxG(0.06, 0.4, 0.06), walnut, 0.2, 0.02, 0.04, 0.7),
      ],
      [],
    ],
    stalagmite: [[part(cone(0.18, 0.85), white), part(cone(0.12, 0.5), white, 0.18, 0, 0.08), part(cone(0.09, 0.34), white, -0.15, 0, -0.1)], []],
    // M1 22 DEC, per band: fat brown caps in the earth, tall glowing caps in the quartz, a glowing crack in the obsidian floor.
    // M4: smaller than the caps you can pick (capGeometry), so the two are never mistaken.
    brown_cap: [caps(hex('tan'), hex('walnut'), 0.65), []],
    glow_cap: [caps(hex('steel'), null, 0.7), caps(null, hex('sky'), 0.7)],
    ember: [[], [part(boxG(0.7, 0.03, 0.07), hex('orange'), 0, -0.03, 0), part(boxG(0.34, 0.03, 0.06).rotateY(0.9), hex('gold'), 0.12, -0.028, 0.1), part(boxG(0.3, 0.03, 0.05).rotateY(-0.8), hex('orange'), -0.2, -0.028, -0.08)]],
    mushroom: [
      [part(new THREE.CylinderGeometry(0.025, 0.03, 0.16, 5).translate(0, 0.08, 0), hex('sand')), part(new THREE.CylinderGeometry(0.02, 0.025, 0.1, 5).translate(0, 0.05, 0), hex('sand'), 0.12, 0, 0.05)],
      [part(new THREE.SphereGeometry(0.09, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), hex('lime'), 0, 0.15, 0), part(new THREE.SphereGeometry(0.06, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), hex('green'), 0.12, 0.09, 0.05), part(new THREE.SphereGeometry(0.03, 5, 3), hex('lime'), -0.08, 0.02, 0.07)],
    ],
    // A mine prop against the wall: two dark posts, a cap beam flush with them and two short corner braces (never a gate).
    timber: [
      [
        part(boxG(0.1, 0.86, 0.1), outline, -0.32, 0, 0),
        part(boxG(0.1, 0.86, 0.1), outline, 0.32, 0, 0),
        part(boxG(0.74, 0.11, 0.13), walnut, 0, 0.84, 0),
        part(boxG(0.05, 0.28, 0.06), walnut, -0.22, 0.6, 0, 0, -0.75),
        part(boxG(0.05, 0.28, 0.06), walnut, 0.22, 0.6, 0, 0, 0.75),
      ],
      [],
    ],
    shard: [[], [part(cone(0.07, 0.42, 6), hex('cyan'), 0, 0, 0, 0.15, 0.2), part(cone(0.05, 0.28, 6), hex('sky'), 0.1, 0, 0.04, -0.2, -0.25), part(cone(0.04, 0.2, 6), hex('white'), -0.08, 0, -0.05, 0.1, 0.35)]],
    puddle: [[part(new THREE.CircleGeometry(0.36, 10).rotateX(-Math.PI / 2).scale(1, 1, 0.7), hex('navy'), 0, -0.022, 0)], []],
    lantern: [
      [
        part(boxG(0.1, 1.3, 0.1), outline),
        part(boxG(0.36, 0.06, 0.08), outline, 0.14, 1.26, 0),
        part(boxG(0.05, 0.1, 0.05), night, 0.28, 1.16, 0),
        part(boxG(0.24, 0.05, 0.24), night, 0.28, 0.86, 0),
        part(boxG(0.2, 0.06, 0.2), night, 0.28, 1.13, 0),
      ],
      [part(boxG(0.16, 0.22, 0.16), hex('butter'), 0.28, 0.91, 0), part(boxG(0.08, 0.1, 0.08), hex('white'), 0.28, 0.96, 0)],
    ],
    crate: [[part(boxG(0.46, 0.38, 0.4), oak), part(boxG(0.48, 0.05, 0.42), outline, 0, 0.1, 0), part(boxG(0.48, 0.05, 0.42), outline, 0, 0.28, 0), part(boxG(0.06, 0.06, 0.5), steel, 0.12, 0.38, 0, 0, 0.5)], []],
    campfire: [
      [
        ...[0, 1, 2, 3, 4, 5].map((i) => part(new THREE.DodecahedronGeometry(0.07, 0), i % 2 ? slate : steel, Math.cos((i / 6) * Math.PI * 2) * 0.24, 0.03, Math.sin((i / 6) * Math.PI * 2) * 0.24)),
        part(boxG(0.38, 0.06, 0.07), walnut, 0, 0.02, 0, 0, 0.25),
        part(boxG(0.07, 0.06, 0.38), walnut, 0, 0.02, 0, 0.25, 0),
      ],
      [part(cone(0.12, 0.34, 5), hex('orange'), 0, 0.05, 0), part(cone(0.07, 0.24, 5), hex('butter'), 0.03, 0.05, 0.02)],
    ],
    // TWO SHAFTS. A round warm pool: a ring of wet stones with moss, bright water inside with a pale middle.
    spring: [
      Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2;
        const k = i % 3;
        return part(new THREE.DodecahedronGeometry(0.13 + k * 0.025, 0).scale(1, 0.62, 1).rotateY(i), k === 1 ? hex('green') : k ? steel : slate, Math.cos(a) * 0.62, 0.03, Math.sin(a) * 0.62);
      }),
      [part(new THREE.CircleGeometry(0.6, 16).rotateX(-Math.PI / 2), hex('sky'), 0, 0.02, 0), part(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), hex('cyan'), 0.03, 0.026, -0.02), part(new THREE.CircleGeometry(0.16, 10).rotateX(-Math.PI / 2), white, 0.06, 0.032, -0.05)],
    ],
    // One tall mushroom with two small ones at its foot: pale stalks, round glowing caps with spots, a dark gill ring under them.
    bigcap: (() => {
      const set = [[0, 0, 0.78, 0.36], [0.27, 0.14, 0.34, 0.17], [-0.24, 0.17, 0.24, 0.13]] as const;
      return [
        set.flatMap(([x, z, h, r]) => [
          part(new THREE.CylinderGeometry(r * 0.24, r * 0.36, h, 8).translate(0, h / 2, 0), hex('cream'), x, 0, z),
          part(new THREE.CylinderGeometry(r * 0.98, r * 0.4, r * 0.2, 12), hex('tan'), x, h - r * 0.08, z),
        ]),
        [
          ...set.map(([x, z, h, r]) => part(new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.82, 1), hex('green'), x, h, z)),
          ...[0, 1, 2, 3, 4].map((i) => part(new THREE.SphereGeometry(0.055, 6, 4), hex('lime'), Math.cos(i * 1.26) * 0.24, 0.96, Math.sin(i * 1.26) * 0.24)),
          part(new THREE.SphereGeometry(0.075, 6, 4), hex('lime'), 0, 1.06, 0),
        ],
      ];
    })(),
    // Tall six-sided crystals leaning out of one foot, unlike the cyan crystal you can dig: violet, and part of the rock.
    cluster: [
      [part(new THREE.DodecahedronGeometry(0.24, 0).scale(1.2, 0.5, 1), night, 0, 0.03, 0)],
      ([[0, 0, 0.92, 0.13, 0, 0, 'orchid'], [0.16, 0.05, 0.6, 0.1, 0.12, -0.42, 'rose'], [-0.17, 0.03, 0.66, 0.1, -0.1, 0.4, 'orchid'], [0.03, 0.18, 0.44, 0.08, 0.5, 0.05, 'white'], [-0.05, -0.16, 0.5, 0.08, -0.42, -0.1, 'rose']] as const).flatMap(([x, z, h, r, rx, rz, c]) => [
        part(new THREE.CylinderGeometry(r * 0.85, r * 0.7, h * 0.72, 6).translate(0, h * 0.36, 0), hex(c), x, 0.04, z, rx, rz),
        part(new THREE.ConeGeometry(r * 0.85, h * 0.28, 6).translate(0, h * 0.86, 0), hex(c === 'white' ? 'white' : 'rose'), x, 0.04, z, rx, rz),
      ]),
    ],
    // What the old miners left: a trestle with a plank shelf, crates and a keg under it, and a lamp still burning.
    scaffold: [
      [
        ...[-0.36, 0.36].flatMap((x) => [part(boxG(0.09, 1.12, 0.09), outline, x, 0, -0.06), part(boxG(0.07, 0.5, 0.07), walnut, x * 0.82, 0.66, -0.06, 0, x > 0 ? 0.6 : -0.6)]),
        part(boxG(0.98, 0.07, 0.4), oak, 0, 1.1, 0),
        part(boxG(0.98, 0.075, 0.03), walnut, 0, 1.1, 0.2),
        part(boxG(0.34, 0.3, 0.32), oak, -0.13, 0, 0.06),
        part(boxG(0.36, 0.045, 0.34), walnut, -0.13, 0.05, 0.06),
        part(boxG(0.36, 0.045, 0.34), walnut, -0.13, 0.22, 0.06),
        part(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 10).translate(0, 0.16, 0), hex('tan'), 0.2, 0, 0.08),
        part(new THREE.CylinderGeometry(0.137, 0.137, 0.04, 10), steel, 0.2, 0.09, 0.08),
        part(new THREE.CylinderGeometry(0.137, 0.137, 0.04, 10), steel, 0.2, 0.24, 0.08),
        part(boxG(0.24, 0.2, 0.22), hex('tan'), -0.22, 1.17, 0),
        part(boxG(0.03, 0.14, 0.03), night, 0.24, 0.96, 0.12),
        part(boxG(0.16, 0.04, 0.16), night, 0.24, 0.93, 0.12),
        part(boxG(0.16, 0.04, 0.16), night, 0.24, 0.73, 0.12),
      ],
      [part(boxG(0.11, 0.16, 0.11), hex('butter'), 0.24, 0.77, 0.12)],
    ],
    // Ore breaking out of the foot of the rock: a heap of dark stones with fat nuggets set in it.
    orevein: [
      ([[-0.24, -0.08, 0.26], [0.16, -0.12, 0.32], [0.02, 0.14, 0.2]] as const).map(([x, z, r], i) => part(new THREE.DodecahedronGeometry(r, 0).rotateY(i * 1.3), i === 1 ? slate : hex('dusk'), x, r * 0.45, z)),
      ([[-0.26, 0.3, 0.06, 0.1], [0.1, 0.42, 0.06, 0.13], [0.36, 0.24, 0.06, 0.1], [0.04, 0.2, 0.3, 0.1], [-0.08, 0.36, -0.06, 0.08]] as const).map(([x, y, z, r], i) => part(new THREE.DodecahedronGeometry(r, 0).scale(1.15, 0.85, 1).rotateY(i), white, x, y, z)),
    ],
  };
}

const pieces = new Map<DressKind, { lit: THREE.BufferGeometry; glow: THREE.BufferGeometry | null }>();
/** One dressing piece as two merged shapes with vertex colours (the crypt's moods stand the same crystals and mushrooms along their walls). */
export function dressGeometry(kind: DressKind): { lit: THREE.BufferGeometry; glow: THREE.BufferGeometry | null } {
  let g = pieces.get(kind);
  if (!g) {
    const [lit, shine] = models()[kind];
    pieces.set(kind, (g = { lit: merge(lit), glow: shine.length > 0 ? merge(shine) : null }));
  }
  return g;
}

const KINDS: DressKind[] = ['stalagmite', 'mushroom', 'timber', 'shard', 'puddle', 'lantern', 'crate', 'campfire', 'track', 'buffer', 'brown_cap', 'glow_cap', 'ember', 'spring', 'bigcap', 'cluster', 'scaffold', 'orevein'];
/** TWO SHAFTS: these glow parts take the shaft's own colour (white in the model). */
const TINTED: ReadonlySet<DressKind> = new Set<DressKind>(['orevein']);

export class CaveDress3d {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<DressKind, THREE.InstancedMesh[]>();
  private plan: DressPiece[] = [];
  private shownKey = '';
  private readonly fireLight = new THREE.PointLight(hex('orange'), 0, 4.5, 1.5);
  private fire: DressPiece | null = null;
  private fireShown = false;
  /** TWO SHAFTS: the floor's shaft look, and one light that goes to its piece nearest the avatar (always in the scene, 0 without a shaft). */
  private shaft: ShaftLook | null = null;
  private readonly shaftLight = new THREE.PointLight(0xffffff, 0, 5, 1.4);
  private shaftShown: DressPiece[] = [];
  /** The warm pools under the lanterns of a dark floor. */
  private readonly pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('clay'), map: glowTexture(), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), DRESS_MAX);
  private readonly tint = new THREE.Color();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly stone = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    const lit = mist(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), 0.8);
    const wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.85, depthWrite: false });
    const glow = mist(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.4);
    const all = models();
    for (const kind of KINDS) {
      const [solid, shine] = all[kind];
      const list: THREE.InstancedMesh[] = [];
      for (const [parts, m] of [[solid, kind === 'puddle' ? wet : lit], [shine, glow]] as [Part[], THREE.Material][]) {
        if (parts.length === 0) continue;
        const mesh = new THREE.InstancedMesh(merge(parts), m, DRESS_MAX);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        list.push(mesh);
        this.group.add(mesh);
      }
      this.meshes.set(kind, list);
    }
    this.pools.count = 0;
    this.pools.frustumCulled = false;
    this.group.add(this.fireLight, this.shaftLight, this.pools);
  }

  /** A new floor: the plan of its dressing (nothing shows until seen). */
  setFloor(run: DungeonRun): void {
    // M1 22 DEC: the depth band decides what grows, and the stalagmites stand in the band's own stone.
    const band = mineBandAt(run.floor);
    this.plan = bandDress(dressPlan(run, CAVE_DRESS), band.id);
    this.stone.set(hex(band.host.light));
    this.shaft = floorLook(run);
    this.pools.visible = this.shaft?.dim !== undefined;
    this.shaftShown = [];
    this.shaftLight.intensity = 0;
    if (this.shaft) this.tint.set(hex(this.shaft.light));
    this.shaftLight.color.copy(this.tint);
    this.fire = this.plan.find((p) => p.kind === 'campfire') ?? null;
    this.shownKey = '';
    for (const list of this.meshes.values()) for (const m of list) m.count = 0;
    this.fireShown = false;
    this.fireLight.intensity = 0;
  }

  /** Shows the pieces on seen cells (redrawn only when the seen count changed). */
  refresh(seen: ReadonlySet<number>): void {
    const key = String(seen.size);
    if (key === this.shownKey) return;
    this.shownKey = key;
    const by = new Map<DressKind, DressPiece[]>();
    for (const p of this.plan) {
      if (!seen.has(p.cell)) continue;
      let l = by.get(p.kind);
      if (!l) by.set(p.kind, (l = []));
      l.push(p);
    }
    for (const [kind, list] of this.meshes) {
      const pieces = by.get(kind) ?? [];
      list.forEach((mesh, part) => {
        pieces.forEach((p, i) => {
          this.v.set(p.x, 0, p.z);
          this.q.setFromAxisAngle(this.up, p.yaw);
          this.s.setScalar(kind === 'lantern' || kind === 'campfire' ? 1 : p.scale);
          this.m.compose(this.v, this.q, this.s);
          mesh.setMatrixAt(i, this.m);
          if (kind === 'stalagmite') mesh.setColorAt(i, this.stone);
          else if (TINTED.has(kind) && part === 1) mesh.setColorAt(i, this.tint);
        });
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.count = pieces.length;
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
    if (this.pools.visible) {
      const lamps = by.get('lantern') ?? [];
      lamps.forEach((p, i) => this.pools.setMatrixAt(i, this.m.makeTranslation(p.x, 0.005, p.z)));
      this.pools.count = lamps.length;
      this.pools.instanceMatrix.needsUpdate = true;
    }
    this.shaftShown = this.shaft ? (by.get(this.shaft.piece) ?? []) : [];
    this.fireShown = !!this.fire && seen.has(this.fire.cell);
    if (this.fire) this.fireLight.position.set(this.fire.x, 0.55, this.fire.z);
  }

  /** TWO SHAFTS, per frame: the light at the piece nearest the avatar, breathing slowly; returns the pieces near enough to throw a speck. */
  shaftUpdate(t: number, dt: number, x: number, z: number, reduced: boolean): { look: ShaftLook; near: DressPiece[] } | null {
    if (!this.shaft || this.shaftShown.length === 0) return null;
    const far = (p: DressPiece): number => Math.hypot(p.x - x, p.z - z);
    const near = this.shaftShown.filter((p) => far(p) < 7);
    const best = near.length > 0 ? near.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    const l = this.shaftLight;
    const want = best ? 3.2 * (reduced ? 1 : 0.92 + 0.08 * Math.sin(t * 2.1)) : 0;
    // It fades out before it goes over to another piece, so the light never jumps.
    const here = best !== null && Math.hypot(l.position.x - best.x, l.position.z - best.z) < 0.01;
    if (best && !here && l.intensity < 0.05) l.position.set(best.x, 0.9, best.z);
    l.intensity += ((here ? want : 0) - l.intensity) * Math.min(1, dt * 7);
    return { look: this.shaft, near };
  }

  /** Per frame: the camp fire flickers (light and flame height). */
  update(t: number, reduced: boolean): void {
    if (!this.fireShown || !this.fire) {
      this.fireLight.intensity = 0;
      return;
    }
    const f = reduced ? 1 : 0.88 + Math.sin(t * 11) * 0.07 + Math.sin(t * 23 + 1) * 0.05;
    this.fireLight.intensity = 2.2 * f;
    const flame = this.meshes.get('campfire')?.[1];
    if (flame && flame.count > 0) {
      this.v.set(this.fire.x, 0, this.fire.z);
      this.q.setFromAxisAngle(this.up, reduced ? this.fire.yaw : this.fire.yaw + t * 0.8);
      this.s.set(1, f * 1.1, 1);
      this.m.compose(this.v, this.q, this.s);
      flame.setMatrixAt(0, this.m);
      flame.instanceMatrix.needsUpdate = true;
    }
  }

  /** Draw calls of the dressing now (perf check). */
  calls(): number {
    let n = 0;
    for (const list of this.meshes.values()) for (const m of list) if (m.count > 0) n++;
    return n;
  }
}
