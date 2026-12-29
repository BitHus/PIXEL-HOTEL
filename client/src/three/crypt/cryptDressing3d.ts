// LF18 CRYPT LOOK (draws only): lit wall tops, the lantern's circle on the floor and cheap mood dressing, all INSTANCED (6 draw calls
// for a whole floor). RIMS: a thin warm strip on every floor-facing wall top edge, warm near the avatar's torch and the wall fires
// (cryptDressing.rimWarmth), so the room's outline reads where the light gives out. LANTERN: a stepped warm circle on the floor that
// follows the avatar at the torch's reach (the light radius you can see). DRESSING: hanging chains that sway a little, iron candle
// sconces (unlit-looking stubs with tiny flames, no light), cobwebs in north corners. Chains, sconces and webs drop with their wall
// when it is cut low (like the torches). Placement is pure: cryptDressing.ts.
import * as THREE from 'three';
import { DEFAULT_MOOD_DRESSING, isPaletteName, type DungeonMap, type MoodDressing, type PaletteName } from '@pixel-hotel/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex, reducedMotion } from '../kit.ts';
import { fadeToFog, type FadeUniforms } from './cryptGround3d.ts';
import { cryptWallsIn, wallMaterial, wallPiece } from './cryptWalls3d.ts';
import { CRYPT_CHAMFER, cellHash, hungDrop, SIDES } from './cryptLayout.ts';
import { CHAIN_CAP, SCONCE_CAP, WEB_CAP, dressingCells, rimEdges, rimWarmth, type Dressing, type RimEdge } from './cryptDressing.ts';

/** A palette name from mood data as hex (an unknown name falls back). */
export function paletteHex(name: string, fallback: PaletteName): string {
  return hex(isPaletteName(name) ? name : fallback);
}

const RIM_W = 0.09;
const RIM_H = 0.05;
/** Rim strength on a plain floor and on the dark twist (where the outline matters most but the light is low). */
const RIM_GAIN = 0.55;
const RIM_GAIN_DARK = 0.42;
/** CRYPT 18 DEC: the wall-top rims are off (they read as loose gold planks); the chunky chamfered tops carry the outline alone. */
const RIMS_ON = false;

/** Paints a geometry one flat colour (vertex colours) so several parts merge into one mesh and one draw call. */
function paint(g: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(colour);
  const a = new Float32Array(n.attributes.position!.count * 3);
  for (let i = 0; i < a.length; i += 3) {
    a[i] = c.r;
    a[i + 1] = c.g;
    a[i + 2] = c.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  n.deleteAttribute('uv');
  return n;
}

/** A hanging chain, pivot at the wall hook (y 0, local z = out of the wall): a ring plate, 7 links turning 90 degrees each, a shackle. */
function chainGeo(): THREE.BufferGeometry {
  const iron = hex('steel');
  const dark = hex('dusk');
  const parts: THREE.BufferGeometry[] = [paint(new THREE.BoxGeometry(0.16, 0.12, 0.03).translate(0, 0.02, -0.01), dark), paint(new THREE.BoxGeometry(0.05, 0.05, 0.05).translate(0, 0, 0.02), iron)];
  for (let i = 0; i < 7; i++) {
    const link = new THREE.TorusGeometry(0.035, 0.013, 3, 6).scale(1, 1.45, 1);
    if (i % 2) link.rotateY(Math.PI / 2);
    parts.push(paint(link.translate(0, -0.06 - i * 0.075, 0.05), i % 3 === 0 ? iron : dark));
  }
  parts.push(paint(new THREE.TorusGeometry(0.075, 0.018, 3, 8, Math.PI * 1.3).rotateZ(Math.PI * 1.15).translate(0, -0.66, 0.05), iron));
  return mergeGeometries(parts)!;
}

/** An iron candle sconce on the wall face (local z = out of the wall, floor y = 0): back plate, arm, a cup with two wax stubs. */
function sconceGeo(): THREE.BufferGeometry {
  const dark = hex('dusk');
  const iron = hex('slate');
  const wax = hex('cream');
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.12, 0.26, 0.03).translate(0, 1.12, 0.015), dark),
    paint(new THREE.BoxGeometry(0.04, 0.04, 0.16).translate(0, 1.04, 0.09), iron),
    paint(new THREE.CylinderGeometry(0.11, 0.07, 0.05, 6).translate(0, 1.08, 0.16), iron),
    paint(new THREE.CylinderGeometry(0.03, 0.032, 0.13, 5).translate(-0.04, 1.165, 0.15), wax),
    paint(new THREE.CylinderGeometry(0.026, 0.03, 0.08, 5).translate(0.045, 1.14, 0.17), wax),
    paint(new THREE.BoxGeometry(0.025, 0.05, 0.025).translate(-0.04, 1.21, 0.18), wax),
  ])!;
}

/** The two tiny candle flames of a sconce (unlit material, no light). */
function sconceFlameGeo(at: readonly { x: number; y: number; z: number }[] = [{ x: -0.04, y: 1.24, z: 0.15 }, { x: 0.045, y: 1.185, z: 0.17 }]): THREE.BufferGeometry {
  return mergeGeometries(at.map((w, i) => new THREE.OctahedronGeometry(i ? 0.027 : 0.03, 0).scale(0.8, 1.6, 0.8).translate(w.x, w.y + 0.03, w.z)))!;
}

/** A sagging quarter web in a top corner (corner at the origin, walls along +x and +z): a fan of 6 triangles. */
function webGeo(): THREE.BufferGeometry {
  const R = 0.56;
  const top = 1.56;
  const pos: number[] = [0, top, 0];
  const uv: number[] = [0, 0];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    pos.push(x, top - Math.sin(a * 2) * 0.26, z);
    uv.push(x / R, z / R);
  }
  const idx: number[] = [];
  for (let i = 1; i <= steps; i++) idx.push(0, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The web's strands: spokes from the corner and four sagging rings, 1 px pixel lines (alpha cut, no smoothing). */
function webTexture(): THREE.CanvasTexture {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  for (let s = 0; s <= 4; s++) {
    const a = (s / 4) * (Math.PI / 2);
    for (let r = 0; r < S; r++) g.fillRect(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 1, 1);
  }
  for (const ring of [8, 15, 22, 29]) {
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * (Math.PI / 2);
      const rr = ring - Math.sin(a * 2) * 1.5;
      g.fillRect(Math.round(Math.cos(a) * rr), Math.round(Math.sin(a) * rr), 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The lantern's circle: three stepped bands of warm light (pixel steps, not a smooth blur), so the light's reach reads as a shape. */
function lanternTexture(): THREE.CanvasTexture {
  const S = 96;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const bands: [number, number][] = [
    [0.46, 0.5],
    [0.72, 0.3],
    [0.93, 0.13],
  ];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2);
      // A 2 x 2 checker dither on each band edge (2 px wide) softens the step without blurring it.
      const dith = (x + y) % 2 === 0 ? 0.02 : -0.02;
      const band = bands.find(([r]) => d + dith <= r);
      if (!band) continue;
      g.fillStyle = `rgba(255,255,255,${band[1]})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

function instanced(geo: THREE.BufferGeometry, m: THREE.Material, cap: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, m, Math.max(1, cap));
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const floorQuad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class CryptDressing3d {
  private readonly rimMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  private rims = instanced(unitBox, this.rimMat, 1);
  private edges: RimEdge[] = [];
  private readonly rimColour = new THREE.Color(hex('gold'));
  private rimGain = RIM_GAIN;
  private rimAt = { x: NaN, z: NaN };
  private readonly lanternMat = new THREE.MeshBasicMaterial({ map: lanternTexture(), color: hex('orange'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  private readonly lantern = new THREE.Mesh(floorQuad, this.lanternMat);
  private reach = 8;
  private lanternGain = 0.2;
  private readonly chains: THREE.InstancedMesh;
  private readonly sconces: THREE.InstancedMesh;
  private readonly sconceFlames: THREE.InstancedMesh;
  private readonly flameMat = new THREE.MeshBasicMaterial({ color: hex('butter'), fog: false });
  private readonly webs: THREE.InstancedMesh;
  private readonly webMat: THREE.MeshBasicMaterial;
  /** BIG-CRYPT-1 19 Dec: the mood's sconce flame colour. */
  private flameHex = hex('butter');
  private dressing: Dressing = { chains: [], sconces: [], webs: [] };
  /** Chains shown now: index into dressing.chains (for the sway) and how far they sank with their wall. */
  private shownChains: { i: number; drop: number }[] = [];
  private cols = 1;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly e = new THREE.Euler();
  private readonly tint = new THREE.Color();

  private made = false;

  constructor(private readonly group: THREE.Group, private readonly dim: FadeUniforms) {
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 });
    fadeToFog(metal, dim);
    this.chains = instanced(chainGeo(), metal, CHAIN_CAP);
    this.sconces = instanced(sconceGeo(), metal, SCONCE_CAP);
    this.sconceFlames = instanced(sconceFlameGeo(), this.flameMat, SCONCE_CAP);
    const webMat = (this.webMat = new THREE.MeshBasicMaterial({ map: webTexture(), color: hex('steel'), transparent: true, opacity: 0.7, alphaTest: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    fadeToFog(webMat, dim);
    this.webs = instanced(webGeo(), webMat, WEB_CAP);
    this.chains.name = 'crypt-chain';
    this.sconces.name = 'crypt-sconce';
    this.rims.renderOrder = 2;
    this.lantern.renderOrder = 1;
    this.lantern.frustumCulled = false;
    group.add(this.rims, this.lantern, this.chains, this.sconces, this.sconceFlames, this.webs);
  }

  /** 29 DEC: the made sconce and chain (cryptWalls3d.ts) take the place of the plain ones once their file is in. */
  private takeMade(): void {
    if (this.made || !cryptWallsIn()) return;
    this.made = true;
    const mat = wallMaterial(this.dim);
    const sconce = wallPiece('sconce')!;
    (this.chains.material as THREE.Material).dispose();
    const chain = wallPiece('chain')!.geo.clone();
    chain.computeBoundingBox();
    chain.translate(0, 0.04 - chain.boundingBox!.max.y, 0); // it turns round its top link
    for (const [mesh, geo] of [[this.chains, chain], [this.sconces, sconce.geo], [this.sconceFlames, sconceFlameGeo(sconce.wicks.map((w) => ({ x: w.x, y: w.y - 0.015, z: w.z })))]] as const) {
      mesh.geometry.dispose();
      mesh.geometry = geo;
    }
    this.chains.material = this.sconces.material = mat;
  }

  /**
   * A new floor: where the dressing goes (skip = wall blocks with a torch or a banner), the rim colour (the mood's fire), the torch's
   * reach and whether this is the dark twist. BIG-CRYPT-1 19 Dec: `look` = the floor mood's dressing (density, web tint, sconce flame).
   */
  setFloor(m: DungeonMap, skip: ReadonlySet<number>, fire: string, reach: number, dark: boolean, look: MoodDressing = DEFAULT_MOOD_DRESSING): void {
    this.cols = m.cols;
    this.takeMade();
    this.dressing = dressingCells(m, skip, look);
    this.webMat.color.set(paletteHex(look.webTint, 'steel'));
    this.flameHex = paletteHex(look.sconceFlame, 'butter');
    this.rimColour.set(fire);
    this.rimGain = dark ? RIM_GAIN_DARK : RIM_GAIN;
    this.reach = reach;
    this.lanternGain = dark ? 0.26 : 0.2;
    const d = reach * 2 * 0.98;
    this.lantern.scale.set(d, 1, d);
    this.group.remove(this.rims);
    this.rims.dispose();
    this.rims = instanced(unitBox, this.rimMat, m.cols * m.rows);
    this.rims.renderOrder = 2;
    this.group.add(this.rims);
    this.edges = [];
    this.rimAt = { x: NaN, z: NaN };
    for (const mesh of [this.chains, this.sconces, this.sconceFlames, this.webs]) mesh.count = 0;
    this.shownChains = [];
  }

  /**
   * After the walls were laid out (cryptMap3d refresh, cut key): rims on the drawn walls' floor edges; chains, sconces and webs on
   * seen walls, sinking with them (heights = drawn wall cells, low = the ones drawn low, `up` = how far up a wall stands, 0 = none).
   */
  layout(m: DungeonMap, heights: ReadonlyMap<number, number>, low: ReadonlySet<number>, up: (cell: number) => number, seen: ReadonlySet<number>, solid: ReadonlySet<number>): void {
    const cols = this.cols;
    // WALLS 17 DEC: rims only on walls standing full height (on low walls the gold frame made every stub read as a tray), just under the
    // rounded top edge (CRYPT_CHAMFER).
    // CRYPT 18 DEC: rims off (RIMS_ON): a tester still read the warm strips as loose yellow planks on the wall tops.
    this.edges = RIMS_ON ? rimEdges(m, heights, solid).filter((e) => !low.has(e.r * cols + e.c)).slice(0, this.rims.instanceMatrix.count) : [];
    this.edges.forEach((ed, i) => {
      const [dc, dr] = SIDES[ed.side]!;
      const x = ed.c + 0.5 + dc * 0.5;
      const z = ed.r + 0.5 + dr * 0.5;
      this.m.compose(this.v.set(x, ed.h * (1 - CRYPT_CHAMFER) - RIM_H / 2 - 0.005, z), this.q.identity(), this.s.set(dc === 0 ? 1 : RIM_W, RIM_H, dr === 0 ? 1 : RIM_W));
      this.rims.setMatrixAt(i, this.m);
    });
    this.rims.count = this.edges.length;
    this.rims.instanceMatrix.needsUpdate = true;
    this.rimAt = { x: NaN, z: NaN };
    this.shownChains = [];
    this.dressing.chains.forEach((w, i) => {
      const h = up(w.r * cols + w.c);
      if (h > 0 && seen.has((w.r + 1) * cols + w.c)) this.shownChains.push({ i, drop: hungDrop(h) });
    });
    let n = 0;
    for (const w of this.dressing.sconces) {
      const h = up(w.r * cols + w.c);
      if (h <= 0 || !seen.has((w.r + 1) * cols + w.c)) continue;
      const off = ((cellHash(w.c, w.r, 18) % 5) - 2) * 0.08;
      this.m.makeTranslation(w.c + 0.5 + off, -hungDrop(h), w.r + 1);
      this.sconces.setMatrixAt(n, this.m);
      this.sconceFlames.setMatrixAt(n++, this.m);
    }
    this.sconces.count = this.sconceFlames.count = n;
    let wn = 0;
    for (const w of this.dressing.webs) {
      const h = Math.min(up((w.r - 1) * cols + w.c), up(w.r * cols + w.c + w.side));
      if (h <= 0 || !seen.has(w.r * cols + w.c)) continue;
      // Corner at the cell's north-west (side -1) or north-east (side 1) top; the east web is the west one mirrored on x.
      const k = 0.85 + (cellHash(w.c, w.r, 22) % 4) * 0.08;
      this.m.compose(this.v.set(w.c + (w.side < 0 ? 0 : 1), -hungDrop(h), w.r), this.q.identity(), this.s.set(w.side * k, 1, k));
      this.webs.setMatrixAt(wn++, this.m);
    }
    this.webs.count = wn;
    for (const mesh of [this.sconces, this.sconceFlames, this.webs]) mesh.instanceMatrix.needsUpdate = true;
  }

  /** Per frame: rim warmth (only when the avatar moved), the lantern circle under the avatar, chains sway, flames flicker. */
  update(t: number, avatar: { x: number; z: number }, fires: readonly { x: number; z: number }[]): void {
    const still = reducedMotion();
    const flick = still ? 1 : 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 19) * 0.025;
    this.lantern.position.set(avatar.x, 0.085, avatar.z);
    this.lanternMat.opacity = this.lanternGain * flick;
    this.rimMat.color.setScalar(flick);
    if (Math.hypot(avatar.x - this.rimAt.x, avatar.z - this.rimAt.z) > 0.05 || Number.isNaN(this.rimAt.x)) {
      this.rimAt = { x: avatar.x, z: avatar.z };
      const near = fires.filter((f) => Math.abs(f.x - avatar.x) < 16 && Math.abs(f.z - avatar.z) < 16);
      this.edges.forEach((ed, i) => {
        const [dc, dr] = SIDES[ed.side]!;
        const x = ed.c + 0.5 + dc * 0.5;
        const z = ed.r + 0.5 + dr * 0.5;
        let fd = Infinity;
        for (const f of near) fd = Math.min(fd, Math.hypot(f.x - x, f.z - z));
        const w = rimWarmth(Math.hypot(x - avatar.x, z - avatar.z), this.reach, fd) * this.rimGain;
        this.rims.setColorAt(i, this.tint.copy(this.rimColour).multiplyScalar(w));
      });
      if (this.rims.instanceColor) this.rims.instanceColor.needsUpdate = true;
    }
    let n = 0;
    for (const { i, drop } of this.shownChains) {
      const w = this.dressing.chains[i]!;
      const sway = still ? 0 : Math.sin(t * 1.3 + i * 2.1) * 0.06;
      const off = ((cellHash(w.c, w.r, 19) % 5) - 2) * 0.09;
      const len = 0.8 + (cellHash(w.c, w.r, 20) % 3) * 0.12;
      this.m.compose(this.v.set(w.c + 0.5 + off, 1.42 - drop, w.r + 1), this.q.setFromEuler(this.e.set(sway, 0, sway * 0.5)), this.s.set(1, len, 1));
      this.chains.setMatrixAt(n++, this.m);
    }
    this.chains.count = n;
    this.chains.instanceMatrix.needsUpdate = true;
    if (this.sconceFlames.count > 0) this.flameMat.color.set(this.flameHex).multiplyScalar(still ? 1 : 0.9 + Math.sin(t * 13) * 0.1);
  }
}
