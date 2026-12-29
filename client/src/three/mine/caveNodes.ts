// MINE CAVES slice 2: the pieces of a cave floor that are not the old dig mine's blocks (docs/PLAN-MINE-CAVES.md section 3): the NODE
// geometry (mineRocks.ts, after the owner's sheet: one geometry per kind and state, baked vertex colours, so one InstancedMesh per kind), the RIM boxes (the dark low lip of the bedrock round the floor, merged per chunk with room/mergeStatic.ts)
// and the LADDER (a dark hole, a wooden ladder top, a soft light). Draws only: no rules, no state.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CRYSTAL_VIOLET, type MineBlockId } from '@pixel-hotel/shared';
import { hex, mat } from '../kit.ts';
import { mergeInto } from '../room/mergeStatic.ts';
import type { MineBandLook } from './mineBand.ts';
import { cracksOver, isSizedOre, oreCrumb, oreParts, rockParts, SHEET_PX, wallLumps, wallRib, type NodeState, type RockPart, type RockSize } from './mineRocks.ts';
import { ORE_NETS } from './oreNets.ts';
import { readNet } from '../models/smallNet.ts';
import { mist, patchMaterial } from './mineMist3d.ts';

/** Kinds that are plain rock or clods (no ore on them). */
const PLAIN: ReadonlySet<string> = new Set(['stone', 'dirt', 'clay']);
export const isOreKind = (kind: string): boolean => !PLAIN.has(kind) && kind !== 'bedrock';

/** [dark, base, light] of every tone in mineRocks.ts, read off the sheet. */
type Tones = readonly [string, string, string];
const TONES: Readonly<Record<string, Tones>> = {
  crack: ['#1c1620', '#1c1620', '#1c1620'],
  pebble: ['#4b4d55', '#888c94', '#bcc0c6'],
  turf: ['#33491f', '#5d7f33', '#9db855'],
  root: ['#5b3d2a', '#a37a50', '#d8b487'],
  water: ['#3f5f8c', '#6c92bb', '#a9cbe2'],
  reed: ['#4d5f1c', '#8b9f2e', '#c6cf58'],
  glaze: ['#b85c33', '#d98149', '#f2ad6e'],
  hollow: ['#1d1030', '#3a1c52', '#5c2f7c'],
};
/** 24 Dec (owner: no brown cast): the rock round an ore is cool grey; only earth and clay are brown. */
const ROCK: Tones = ['#2c2e36', '#5d626d', '#a0a6b1'];
/** The body of a node: stone is a little greyer than the rock round the ore; earth and clay are their own. */
const BODY: Readonly<Record<string, Tones>> = {
  stone: ['#3f4249', '#7d828b', '#bcc0c7'],
  dirt: ['#4a2e22', '#84583a', '#bd9063'],
  clay: ['#6b2620', '#b04a30', '#dd7d54'],
  crystal: ['#38333f', '#6d6575', '#a69db0'],
};
const ORE: Readonly<Record<string, Tones>> = {
  coal: ['#0d0b14', '#262337', '#5a6078'],
  copper: ['#8c2c12', '#de5f22', '#ffab5c'],
  iron: ['#3a1b15', '#67382b', '#a06a52'],
  silver: ['#747e8c', '#bcc5d0', '#ffffff'],
  gold_rock: ['#a66a10', '#e2aa24', '#ffe38a'],
  cobalt: ['#1a37a8', '#3a66ea', '#9db8ff'],
  mithril: ['#2f64a8', '#66aee2', '#d4f3ff'],
  crystal: ['#5a2a9c', CRYSTAL_VIOLET, '#f0b4ff'],
  gold_vein: ['#a35a14', '#f0a52a', '#ffe77e'],
  diamond: ['#3f8fc0', '#93dcf2', '#ffffff'],
};
/** How far the ore shines by itself (a rarer one more), so it reads outside the lantern light. */
const GLOW: Readonly<Record<string, number>> = { coal: 0.22, copper: 0.34, iron: 0.2, silver: 0.3, gold_rock: 0.3, cobalt: 0.36, mithril: 0.55, crystal: 0.75, gold_vein: 0.6, diamond: 0.6 };

function paint(parts: readonly RockPart[], tones: (tone: string) => Tones, glow: number): THREE.BufferGeometry {
  const n = parts.reduce((a, p) => a + p.tris.length * 3, 0);
  const [pos, col, shine] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n)];
  const c = new THREE.Color();
  let at = 0;
  for (const p of parts) {
    const [dark, base, light] = tones(p.tone).map((t) => new THREE.Color(t)) as [THREE.Color, THREE.Color, THREE.Color];
    p.tris.forEach((t, i) => t.forEach((v, k) => {
      const s = p.shade[i]![k]!;
      c.copy(base).lerp(s < 0 ? dark : light, Math.abs(s)).toArray(col, at * 3);
      pos.set([v[0] / SHEET_PX, v[1] / SHEET_PX, v[2] / SHEET_PX], at * 3);
      shine[at++] = p.glow ? glow : 0;
    }));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(shine, 1));
  g.computeVertexNormals();
  return g;
}

/** 29 Dec: how wide an ore model stands in a size (units; its height goes along, nothing is stretched). A heart keeps the cut gem of the owner's sheet. */
const NET_WIDE: Readonly<Record<RockSize, number>> = { small: 0.66, normal: 0.92, big: 1.11, heart: 0 };

/** The owner's ore models (art-src/blender/pack_small.py) as a node: their own colours with a hint of the band in the rock, their ore shining. */
function netNode(kind: string, host: THREE.Color, state: NodeState, size: RockSize): THREE.BufferGeometry | null {
  const wide = NET_WIDE[size];
  const net = ORE_NETS[state === 2 ? `${kind}:broken` : kind];
  const whole = ORE_NETS[kind];
  if (!net || !whole || !wide) return null;
  const k = wide / (whole.box[3]! - whole.box[0]!);
  const { pos, col, ore } = readNet(net);
  const c = new THREE.Color();
  const shine = new Float32Array(ore.length);
  for (let i = 0; i < pos.length; i++) pos[i] = pos[i]! * k;
  ore.forEach((o, i) => {
    if (o) shine[i] = GLOW[kind] ?? 0;
    else c.fromArray(col, i * 3).lerp(host, 0.1).toArray(col, i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(shine, 1));
  g.computeVertexNormals();
  if (state !== 1) return g;
  const at = (i: number) => [pos[i * 3]! * SHEET_PX, pos[i * 3 + 1]! * SHEET_PX, pos[i * 3 + 2]! * SHEET_PX] as const;
  const tris = Array.from({ length: pos.length / 9 }, (_, t) => [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)] as const);
  return mergeGeometries([g, paint(cracksOver(tris, whole.box[4]! * k * SHEET_PX), () => TONES.crack!, 0)]);
}

const geos = new Map<string, THREE.BufferGeometry>();

/** The geometry of a node kind in a band and a state (cached; true size, floor at y 0, front to +z): the sheet's rock, with a hint of the band's own colour. */
export function nodeGeometry(kind: MineBlockId, band: MineBandLook, state: NodeState = 0, size: RockSize = 'normal'): THREE.BufferGeometry {
  const key = `${kind}|${band.id}|${state}|${size}`;
  let g = geos.get(key);
  if (g) return g;
  const model = netNode(kind, new THREE.Color(hex(band.host.base)), state, isSizedOre(kind) ? size : 'normal'); // the geode and the clod know one size
  if (model) {
    geos.set(key, model);
    return model;
  }
  const own = 0.1; // a hint of the band, not its brown
  const host = [band.host.dark, band.host.base, band.host.light];
  const body = (BODY[kind] ?? ROCK).map((t, i) => `#${new THREE.Color(t).lerp(new THREE.Color(hex(host[i]!)), own).getHexString()}`) as unknown as Tones;
  const ore = ORE[kind] ?? ORE.iron!;
  g = paint(isSizedOre(kind) ? oreParts(kind, size, state) : rockParts(kind, state), (tone) => (tone === 'rock' ? body : tone === 'ore' ? ore : TONES[tone]!), GLOW[kind] ?? 0.3);
  geos.set(key, g);
  return g;
}

/** How high a whole node stands (world units, before its own size). */
export function nodeHeight(kind: MineBlockId, band: MineBandLook, size: RockSize = 'normal'): number {
  const g = nodeGeometry(kind, band, 0, size);
  if (!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox!.max.y;
}

/** M1: the ore in the wall beside a vein's node: cut lumps like the node's own (one unit, in the middle of a +z wall face; the instance colour is the ore's). */
export function fleckGeometry(): THREE.BufferGeometry {
  return paint(wallLumps(), () => ['#77737c', '#d8d5dc', '#ffffff'], 1);
}

/** A crumb of ore on the floor (the instance colour is the ore's). */
export function crumbGeometry(): THREE.BufferGeometry {
  return paint(oreCrumb(), () => ['#77737c', '#d8d5dc', '#ffffff'], 0.5);
}
/** An ore's own colour (the middle tone of its lumps). */
export const oreColour = (kind: MineBlockId): string => (ORE[kind] ?? ORE.iron!)[kind === 'coal' ? 2 : 1];

/** The marble rib of a tall wall. */
export function ribGeometry(): THREE.BufferGeometry {
  return paint(wallRib().map((p) => ({ ...p, glow: true })), () => [hex('steel'), '#a9b3c9', hex('white')], 0.1);
}

const mats = new Map<number, THREE.MeshStandardMaterial>();

/** The material of a node (vertex colours, flat faces; the ore shines by itself, aGlow). `max` = how much mist it takes: the mist never swallows ore. */
export function nodeMaterial(max: number): THREE.MeshStandardMaterial {
  let m = mats.get(max);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 });
  glowPatch(m, 1);
  mats.set(max, mist(m, max));
  return m;
}

/** CAVES LOOK 22 DEC: vertices with aGlow shine by themselves in their own colour. One shader patch, no extra mesh, light or draw call. */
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
