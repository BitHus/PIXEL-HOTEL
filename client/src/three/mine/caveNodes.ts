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
import { cellHash } from './mineLayout.ts';
import type { MineBandLook } from './mineBand.ts';
import { mist, patchMaterial } from './mineMist3d.ts';

/** Kinds drawn whole as crystal prisms (emissive); every other kind sits on a rock. */
const CRYSTALS: ReadonlySet<string> = new Set(['crystal']);
/** Kinds that are plain rock or clods (no ore on them). */
const PLAIN: ReadonlySet<string> = new Set(['stone', 'dirt', 'clay']);
/** M1 22 DEC: an ore node stands a quarter bigger than plain rock, so it reads first. */
export const ORE_SCALE = 1.25;
export const isOreKind = (kind: string): boolean => !PLAIN.has(kind) && kind !== 'bedrock';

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

type Lump = { g: THREE.BufferGeometry; c: string; top?: string };

/**
 * M1 22 DEC: every ore has its OWN SHAPE and colour, readable from across the cave (they were the same dots on the same rock):
 * coal = jagged black chunks with cold glints, copper = round orange knobs with a green one, iron = flat rusty plates, mithril = thin
 * blue-silver needles, a gold vein = one thick band right across the stone, a diamond = one big cut stone.
 */
function oreLumps(kind: string, look: BlockLook): Lump[] {
  const out: Lump[] = [];
  const put = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, top?: string): void => {
    out.push({ g: g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c, top });
  };
  if (kind === 'coal') {
    const jet = hex('ink');
    for (const [x, y, z, r] of [[0, 0.86, 0, 0.3], [0.3, 0.6, 0.16, 0.22], [-0.3, 0.62, 0.1, 0.24], [0.04, 0.6, -0.34, 0.22], [0.02, 0.52, 0.4, 0.18]] as const) {
      put(new THREE.BoxGeometry(r * 1.5, r * 1.3, r * 1.3), jet, x, y, z, x * 2 + 0.5, z * 5 + 0.4, 0.5, hex('night'));
    }
    for (const [x, y, z] of [[0.1, 1.04, 0.14], [-0.3, 0.8, 0.2], [0.34, 0.76, 0.02]] as const) put(new THREE.OctahedronGeometry(0.075, 0), hex('silver'), x, y, z);
  } else if (kind === 'copper') {
    for (const [x, y, z, r, c] of [[0.02, 0.88, 0, 0.25, 'orange'], [0.31, 0.66, 0.12, 0.2, 'orange'], [-0.28, 0.68, 0.16, 0.2, 'green'], [-0.1, 0.62, -0.34, 0.19, 'orange'], [0.08, 0.5, 0.42, 0.17, 'orange']] as const) {
      put(new THREE.SphereGeometry(r, 7, 5), c === 'orange' ? hex('clay') : hex('forest'), x, y, z, 0, 0, 0, hex(c));
    }
  } else if (kind === 'iron') {
    // Leaning plates, like a stack of roof tiles.
    for (const [x, y, z, w, ry, rz] of [[0, 0.95, 0, 0.6, 0.3, 0.12], [0.22, 0.74, 0.2, 0.52, 1.1, -0.3], [-0.24, 0.74, 0.14, 0.5, -0.5, 0.34], [-0.02, 0.62, -0.3, 0.5, 2, -0.12]] as const) {
      put(new THREE.BoxGeometry(w, 0.13, w * 0.62), hex('crimson'), x, y, z, 0.1, ry, rz, hex('rust'));
    }
  } else if (kind === 'mithril') {
    for (const [x, z, h, lx, lz] of [[0, 0, 1.0, 0.05, 0], [0.2, 0.1, 0.78, 0.4, 0.15], [-0.2, 0.08, 0.84, -0.38, 0.12], [0.05, -0.2, 0.7, 0.1, -0.45], [0.02, 0.24, 0.62, -0.1, 0.5]] as const) {
      put(new THREE.ConeGeometry(0.085, h, 4).translate(0, h / 2, 0), hex('sky'), x, 0.6, z, lz, 0, -lx, hex('white'));
    }
  } else if (kind === 'gold_vein') {
    // One band over the whole stone (an arch standing proud of the rock), and two nuggets.
    put(new THREE.TorusGeometry(0.5, 0.12, 5, 9, Math.PI), hex('gold'), 0, 0.42, 0, 0, 0.5, 0.12, hex('butter'));
    put(new THREE.DodecahedronGeometry(0.15, 0), hex('gold'), 0.2, 0.78, 0.24, 0, 0, 0, hex('butter'));
    put(new THREE.DodecahedronGeometry(0.13, 0), hex('gold'), -0.26, 0.72, -0.2, 0, 0, 0, hex('butter'));
  } else if (kind === 'diamond') {
    // One cut stone: a wide girdle, a flat table, the point down in the rock.
    put(new THREE.CylinderGeometry(0.2, 0.4, 0.22, 8), hex('silver'), 0, 1.16, 0, 0.12, 0, 0.1, hex('white'));
    put(new THREE.CylinderGeometry(0.4, 0.05, 0.5, 8), hex('cyan'), 0, 0.81, 0, 0.12, 0, 0.1);
  } else {
    for (const [x, y, z, r] of [[0.1, 0.86, 0.1, 0.2], [-0.24, 0.7, 0.14, 0.17], [0.02, 0.66, -0.3, 0.16]] as const) put(new THREE.OctahedronGeometry(r, 0), hex(look.detail), x, y, z);
  }
  return out;
}

function oreGeometry(kind: string, look: BlockLook): THREE.BufferGeometry {
  return mergeColoured(
    oreLumps(kind, look).map(({ g, c, top }) => {
      const m = mergeParts([g]);
      const n = m.attributes.normal as THREE.BufferAttribute;
      const base = new THREE.Color(c);
      const lit = new THREE.Color(top ?? c);
      // Upward facets take the light step of the ore's own colours.
      colourFaces(m, (f) => (n.getY(f * 3) > 0.62 ? lit : base));
      return m;
    }),
  );
}

/** M1: the ore flecks in the wall beside a vein's node (one unit, in the middle of a +z wall face; the instance colour is the ore's). */
export function fleckGeometry(): THREE.BufferGeometry {
  const parts = ([[-0.2, 0.3, 0.13], [0.12, 0.52, 0.17], [0.27, 0.2, 0.1], [-0.12, 0.76, 0.11]] as const).map(([x, y, r]) => new THREE.OctahedronGeometry(r, 0).scale(1, 1, 0.6).translate(x, y, 0.53));
  const g = mergeParts(parts);
  const n = g.attributes.position!.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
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

/** The geometry of a node kind in a band (cached): the band's own rock (+ the ore's shape), or prisms for crystals. Bottom at y 0. */
export function nodeGeometry(kind: MineBlockId, look: BlockLook, band: MineBandLook): THREE.BufferGeometry {
  const key = `${kind}|${band.id}`;
  let g = geos.get(key);
  if (g) return g;
  if (CRYSTALS.has(kind)) g = crystalGeometry(hex(look.base), hex(look.detail));
  else {
    // Dirt and clay keep their own earth; stone and every ore sit in the band's rock.
    const own = kind === 'dirt' || kind === 'clay';
    // In the deeper bands mostly the band's rock: a red clod in the slate read as iron ore.
    const soil = (n: string): string => `#${new THREE.Color(n).lerp(new THREE.Color(hex(band.host.dark)), band.decor === 'timber' ? 0.3 : 0.75).getHexString()}`;
    const rock = own ? rockGeometry(soil(hex(look.base)), soil(hex(look.top)), rampShade(hex(look.base), -0.5)) : rockGeometry(hex(band.host.base), hex(band.host.light), hex(band.host.dark));
    if (PLAIN.has(kind)) g = rock;
    else {
      g = mergeColoured([rock, oreGeometry(kind, look)]);
      // The ore carries aGlow 1 (the rock 0): nodeMaterial lets it shine by itself, stronger for a rarer ore.
      const glow = new Float32Array(g.attributes.position!.count);
      glow.fill(1, rock.attributes.position!.count);
      g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
    }
  }
  geos.set(key, g);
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

const mats = new Map<string, THREE.MeshStandardMaterial>();

/** The material of a node kind (cached): vertex colours, flat shaded; crystals glow, ore shines a little; the mist never swallows ore. */
export function nodeMaterial(kind: MineBlockId, look: BlockLook): THREE.MeshStandardMaterial {
  let m = mats.get(kind);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 - look.shine * 0.55, metalness: look.shine > 0.6 ? 0.15 : 0 });
  if (CRYSTALS.has(kind)) {
    m.emissive = new THREE.Color(hex(look.base));
    m.emissiveIntensity = Math.max(0.35, look.glow * 0.8);
  } else if (!PLAIN.has(kind)) glowPatch(m, kind === 'coal' ? 0.25 : ORE_GLOW_BASE + look.glow * ORE_GLOW_PER);
  mist(m, isOreKind(kind) ? 0.45 : 0.8);
  mats.set(kind, m);
  return m;
}

/** CAVES LOOK 22 DEC: vertices with aGlow shine by themselves in their own colour, so ore reads outside the lantern light and a rarer
 *  ore (mineLooks.json glow) reads brighter. One shader patch, no extra mesh, light or draw call. */
const ORE_GLOW_BASE = 0.3;
const ORE_GLOW_PER = 1.1;
export function glowPatch(m: THREE.MeshStandardMaterial, k: number): void {
  patchMaterial(m, `mine-glow${k.toFixed(2)}`, (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vOreGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOreGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOreGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * (vOreGlow * ${k.toFixed(3)});`);
  });
}

// (WALLS 17 DEC: the cave rims are chunky rock walls now, drawn instanced in mineMap3d.ts updateRocks.)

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

/** M1 22 DEC: a soft column of light that rises from the ladder (additive, open, fading upward and at its sides). */
export function buildBeam(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.3, 0.42, 6, 10, 1, true).translate(0, 3, 0);
  const pos = geo.attributes.position!;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color(hex('butter')).multiplyScalar(0.07);
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 1) c.toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.visible = false;
  return m;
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
