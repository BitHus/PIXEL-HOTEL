// MINE CAVES slice 2: the pieces of a cave floor that are not the old dig mine's blocks (docs/PLAN-MINE-CAVES.md section 3): the NODE
// geometry (a low irregular rock; ore = the rock plus ore studs; crystals = prisms; one geometry per kind, vertex colours, so one
// InstancedMesh per kind), the RIM boxes (the dark low lip of the bedrock round the floor, merged per chunk with room/mergeStatic.ts)
// and the LADDER (a dark hole, a wooden ladder top, a soft light). Draws only: no rules, no state.
import * as THREE from 'three';
import type { MineBlockId } from '@pixel-hotel/shared';
import type { BlockLook } from '../blocks/blockLooks.ts';
import { rampShade } from '../core/ramps.ts';
import { hex, mat, pixelTexture } from '../kit.ts';
import { mergeInto } from '../room/mergeStatic.ts';
import { cellHash, RIM_H } from './mineLayout.ts';

/** Kinds drawn as crystal prisms (emissive); every other kind is a rock (ore kinds get studs). */
const CRYSTALS: ReadonlySet<string> = new Set(['crystal', 'diamond']);
/** Kinds that are plain rock or clods (no studs). */
const PLAIN: ReadonlySet<string> = new Set(['stone', 'dirt', 'clay']);

function hashAt(x: number, y: number, z: number, salt: number): number {
  return cellHash(Math.round(x * 97) * 7919 + Math.round(y * 89) * 104729 + Math.round(z * 83) * 1299709, salt);
}

/** Paints every vertex of a (non-indexed) geometry per triangle: `pick(face index, centre y)` returns the colour. */
function colourFaces(geo: THREE.BufferGeometry, pick: (face: number, cy: number) => THREE.Color): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let f = 0; f < pos.count / 3; f++) {
    const cy = (pos.getY(f * 3) + pos.getY(f * 3 + 1) + pos.getY(f * 3 + 2)) / 3;
    const c = pick(f, cy);
    for (let v = 0; v < 3; v++) c.toArray(col, (f * 3 + v) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** A low irregular rock: an icosahedron with jittered corners and a flat foot, 0..1 tall (the instance scales it to 0.45 .. 0.6). */
function rockGeometry(base: string, light: string, dark: string): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const j = 0.82 + hashAt(x, y, z, 11) * 0.36;
    // Wide and flat: the foot is cut at the bottom, the middle bulges.
    pos.setXYZ(i, x * j * 0.92, Math.max(y * j, -0.32) + 0.5, z * j * 0.92);
  }
  geo.computeVertexNormals();
  const b = new THREE.Color(base);
  const l = new THREE.Color(light);
  const d = new THREE.Color(dark);
  colourFaces(geo, (f, cy) => {
    const c = b.clone();
    const k = hashAt(f, 3, 5, 12);
    if (k > 0.66) c.lerp(l, 0.35);
    else if (k < 0.25) c.lerp(d, 0.25);
    if (cy > 0.72) c.lerp(l, 0.3);
    if (cy < 0.2) c.lerp(d, 0.2);
    return c;
  });
  return geo;
}

/** Small ore studs sitting on the upper half of a rock (octahedra, hashed places), merged into one geometry in the stud colour. */
function studsGeometry(colour: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const spots: [number, number, number, number][] = [
    [0.18, 0.78, 0.18, 0.11], [-0.2, 0.7, 0.14, 0.1], [0.02, 0.9, -0.12, 0.09], [0.26, 0.55, -0.2, 0.08], [-0.24, 0.6, -0.22, 0.09], [-0.02, 0.62, 0.34, 0.08],
  ];
  for (const [x, y, z, r] of spots) {
    // MINE 10 Dec: studs a quarter bigger, so an ore rock reads as ore from the default zoom on a phone.
    const g = new THREE.OctahedronGeometry(r * 1.25, 0);
    g.scale(1, 0.85, 1);
    g.rotateY(hashAt(x, y, z, 13) * 3);
    g.translate(x, y, z);
    parts.push(g);
  }
  const merged = mergeParts(parts);
  const c = new THREE.Color(colour);
  const hi = c.clone().lerp(new THREE.Color('#ffffff'), 0.35);
  colourFaces(merged, (f, cy) => (cy > 0.7 || f % 3 === 0 ? hi : c));
  return merged;
}

/** Crystal prisms: a cluster of three tapered hexagonal prisms leaning a little, two colours. */
function crystalGeometry(base: string, detail: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const prisms: [number, number, number, number, number, number][] = [
    // x, z, height (before the instance scale), radius, lean x, lean z
    [0, 0, 1.45, 0.17, 0.05, 0.02], [0.24, 0.1, 1.0, 0.12, 0.22, -0.1], [-0.2, 0.12, 0.85, 0.11, -0.2, 0.12], [0.04, -0.24, 0.75, 0.1, 0.05, -0.25],
  ];
  for (const [x, z, h, r, lx, lz] of prisms) {
    const g = new THREE.CylinderGeometry(0.02, r, h, 6, 1).toNonIndexed();
    g.translate(0, h / 2, 0);
    g.rotateZ(-lx);
    g.rotateX(lz);
    g.translate(x, 0, z);
    parts.push(g);
  }
  const merged = mergeParts(parts);
  const b = new THREE.Color(base);
  const d = new THREE.Color(detail);
  colourFaces(merged, (f, cy) => (cy > 0.9 ? d : b.clone().lerp(d, 0.2 + hashAt(f, 1, 2, 14) * 0.3)));
  return merged;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const total = parts.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position!.count), 0);
  const pos = new Float32Array(total * 3);
  let at = 0;
  for (const g of parts) {
    const flat = g.index ? g.toNonIndexed() : g;
    const p = flat.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos[at++] = p.getX(i);
      pos[at++] = p.getY(i);
      pos[at++] = p.getZ(i);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, at), 3));
  out.computeVertexNormals();
  return out;
}

const geos = new Map<string, THREE.BufferGeometry>();

/** The geometry of a node kind (cached): rock (+ studs for ore), or prisms for crystals. Bottom at y 0, about 1 tall (see nodeLook). */
export function nodeGeometry(kind: MineBlockId, look: BlockLook): THREE.BufferGeometry {
  let g = geos.get(kind);
  if (g) return g;
  if (CRYSTALS.has(kind)) g = crystalGeometry(hex(look.base), hex(look.detail));
  else {
    const rock = rockGeometry(hex(look.base), hex(look.top), rampShade(hex(look.base), -0.5));
    if (PLAIN.has(kind)) g = rock;
    else {
      const stud = studsGeometry(hex(look.detail));
      g = mergeColoured([rock, stud]);
    }
  }
  geos.set(kind, g);
  return g;
}

function mergeColoured(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const n = list.reduce((a, g) => a + g.attributes.position!.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let at = 0;
  for (const g of list) {
    pos.set((g.attributes.position as THREE.BufferAttribute).array as Float32Array, at * 3);
    nor.set((g.attributes.normal as THREE.BufferAttribute).array as Float32Array, at * 3);
    col.set((g.attributes.color as THREE.BufferAttribute).array as Float32Array, at * 3);
    at += g.attributes.position!.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** The material of a node kind: vertex colours, flat shaded; crystals and gems glow (the look's glow), shiny ore a little smoother. */
export function nodeMaterial(kind: MineBlockId, look: BlockLook): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 - look.shine * 0.55, metalness: look.shine > 0.6 ? 0.25 : 0 });
  if (CRYSTALS.has(kind)) {
    m.emissive = new THREE.Color(hex(look.base));
    m.emissiveIntensity = Math.max(0.35, look.glow * 0.8);
  }
  return m;
}

// ---------- rims ----------

let rimMat: THREE.MeshStandardMaterial | null = null;
let rimGeo: THREE.BufferGeometry | null = null;

/** The rim material: one small texture, left half the dark stone sides, right half the ink top (the box UVs are squeezed into the halves). */
function rimMaterial(): THREE.MeshStandardMaterial {
  if (rimMat) return rimMat;
  const tex = pixelTexture(32, (g, rnd) => {
    g.fillStyle = '#3a4466';
    g.fillRect(0, 0, 16, 32);
    g.fillStyle = '#181425';
    g.fillRect(16, 0, 16, 32);
    const dots = (c: string, n: number, x0: number, w: number): void => {
      g.fillStyle = c;
      for (let i = 0; i < n; i++) g.fillRect(x0 + Math.floor(rnd() * (16 - w)), Math.floor(rnd() * 31), w, 1);
    };
    dots('#262b44', 22, 0, 3);
    dots('#5a6988', 14, 0, 2);
    dots('#262b44', 10, 16, 2);
    g.fillStyle = '#5a6988';
    g.fillRect(0, 0, 16, 2);
    g.fillStyle = '#181425';
    g.fillRect(0, 30, 16, 2);
  });
  rimMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  return rimMat;
}

function rimGeometry(): THREE.BufferGeometry {
  if (rimGeo) return rimGeo;
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (Math.floor(i / 4) === 2 ? 0.5 : 0));
  rimGeo = g;
  return g;
}

/**
 * One merged mesh of rim lips (RIM_H tall, a little hashed height, ink tops) for the given cells: a chunk's rims. Added to `into`
 * (it must sit at the origin); null for no cells. One draw call per chunk.
 */
export function buildRimChunk(cells: readonly number[], cols: number, into: THREE.Object3D): THREE.Mesh | null {
  const m = rimMaterial();
  const geo = rimGeometry();
  const meshes: THREE.Mesh[] = [];
  for (const cell of cells) {
    const mesh = new THREE.Mesh(geo, m);
    const h = RIM_H * (0.88 + cellHash(cell, 21) * 0.24);
    mesh.position.set((cell % cols) + 0.5, -0.02, Math.floor(cell / cols) + 0.5);
    mesh.scale.set(1.02, h, 1.02);
    mesh.updateMatrix();
    mesh.matrixWorld.copy(mesh.matrix);
    meshes.push(mesh);
  }
  const made = mergeInto(meshes, into);
  return made[0] ?? null;
}

// ---------- the ladder ----------

export interface LadderLook {
  group: THREE.Group;
  /** The meshes (hole, frame, ladder); hidden until the ladder is found. */
  parts: THREE.Group;
  light: THREE.PointLight;
}

/** A dark hole in the floor, a low stone frame and the top of a wooden ladder (two rails, three rungs) with a soft warm light. */
export function buildLadder(): LadderLook {
  const group = new THREE.Group();
  const parts = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#040308' }));
  hole.position.y = 0.012;
  parts.add(hole);
  const frame: THREE.Mesh[] = [];
  const stone = mat('steel');
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, into: THREE.Mesh[]): void => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y + h / 2, z);
    b.updateMatrix();
    b.matrixWorld.copy(b.matrix);
    into.push(b);
  };
  box(stone, 0.96, 0.1, 0.12, 0, 0, -0.43, frame);
  box(stone, 0.96, 0.1, 0.12, 0, 0, 0.43, frame);
  box(stone, 0.12, 0.1, 0.74, -0.43, 0, 0, frame);
  box(stone, 0.12, 0.1, 0.74, 0.43, 0, 0, frame);
  const wood: THREE.Mesh[] = [];
  const rail = mat('walnut');
  const rung = mat('oak');
  box(rail, 0.07, 0.62, 0.07, -0.17, -0.1, -0.12, wood);
  box(rail, 0.07, 0.62, 0.07, 0.17, -0.1, -0.12, wood);
  for (const y of [0.1, 0.27, 0.44]) box(rung, 0.34, 0.05, 0.06, 0, y, -0.12, wood);
  mergeInto(frame, parts);
  const railsMade = mergeInto(wood.filter((m) => m.material === rail), parts);
  const rungsMade = mergeInto(wood.filter((m) => m.material === rung), parts);
  for (const r of [...railsMade, ...rungsMade]) r.castShadow = false;
  const light = new THREE.PointLight(hex('orange'), 0, 4, 1.6);
  light.position.set(0, 0.7, 0.1);
  group.add(parts, light);
  parts.visible = false;
  return { group, parts, light };
}

/** A soft warm pool of light on the floor (one additive radial disc; the crypt's pattern). */
export function buildPool(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#6a4422', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  mesh.renderOrder = 1;
  mesh.position.y = 0.01;
  return mesh;
}
