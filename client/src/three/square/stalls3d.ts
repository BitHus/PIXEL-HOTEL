// CS1 THE STALLS in 3D (docs/PLAN-CASTLE-SQUARE.md 1.2, 3.2): each OPEN stall = ONE baked vertex-coloured mesh (counter, posts, striped
// awning, back shelf, crates and its goods: real furniture models at the carpenter, seed sacks and produce at the barrow) + its seller (a role
// doll behind the counter); the covered stalls share ONE baked "setting up" mesh drawn instanced; every sign is one plane of ONE canvas
// atlas (one draw call); every lantern glass is one glow mesh. Invisible boxes are the tap targets. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD_CELL, STALLS, STALL_D, STALL_W, type PaletteName, type Point, type StallDef, type StallId, type SquareView } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { ball, box, cyl, hex, mat, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { roleLook } from '../people/roles3d.ts';
import { bake, bakedGlow, bakedSolid, freeTemplate } from './squareBake.ts';
import { cullDolls } from './squareQuadrants.ts';
import { festivalSignPose } from './squareFestival3d.ts';
import { cooperGoods, curioGoods, masonGoods, parcelGoods, smithGoods, weaverGoods } from './stallGoods3d.ts';

/** CS3: the goods of the other stock stalls (stallGoods3d.ts). */
const GOODS: Partial<Record<StallId, (t: THREE.Object3D) => void>> = {
  hoop_stave: cooperGoods,
  chip_chisel: masonGoods,
  loose_thread: weaverGoods,
  square_anvil: smithGoods,
  parcel_counter: parcelGoods,
  odd_shelf: curioGoods,
};

/** The canopy: a lean-to over the BACK row only (from the back posts to just behind the seller), so the top-down camera always sees the
 * seller over the counter (a roof over the whole stall hid them). */
const AWNING_BACK = 2.75;
const AWNING_FRONT = 2.3;
/** Where the canopy ends (local z, cells from the stall's back edge). */
const AWNING_EDGE = 0.86;
const COUNTER_H = 0.82;
/** The seller stands here (local z): just behind the counter, in front of the canopy edge. */
const SELLER_Z = 1.02;

export interface Stalls3d {
  readonly group: THREE.Group;
  /** The stall under a ray (its counter, awning, sign or seller), or null. */
  pick(ray: THREE.Raycaster): StallId | null;
  /** The seller of a stall turns to the player and nods. */
  greet(id: StallId): void;
  /** The sellers standing behind open counters (town life: who calls out as you pass). */
  sellers(): { id: StallId; at: Point; root: THREE.Object3D }[];
  update(dt: number, t: number): void;
  dispose(): void;
}

/** The frame every stall shares: two tall back posts with the striped canopy and its scalloped valance, the counter with a plank top and
 * two short lantern posts, a back shelf. */
function frame(t: THREE.Object3D, awning: PaletteName, covered: boolean): void {
  const W = STALL_W;
  for (const x of [0.14, W - 0.14]) {
    box(t, 0.16, AWNING_BACK, 0.16, 'walnut', x, 0, 0.14, 0);
    // A brace from the post to the canopy's front edge.
    const brace = box(t, 0.08, 0.08, AWNING_EDGE, 'walnut', 0, 0, 0, 0);
    brace.position.set(x, AWNING_FRONT - 0.18, AWNING_EDGE / 2 + 0.1);
  }
  // Counter (front row): body, planks, a top; short posts with lanterns at its ends.
  box(t, W - 0.24, COUNTER_H - 0.08, 0.62, 'oak', W / 2, 0, STALL_D - 0.5, 0);
  for (let k = 0; k < 6; k++) box(t, 0.04, COUNTER_H - 0.16, 0.02, 'walnut', 0.36 + k * ((W - 0.72) / 5), 0.04, STALL_D - 0.18, 0);
  box(t, W - 0.1, 0.08, 0.74, 'walnut', W / 2, COUNTER_H - 0.08, STALL_D - 0.5, 0);
  for (const x of [0.12, W - 0.12]) {
    box(t, 0.12, 1.5, 0.12, 'walnut', x, 0, STALL_D - 0.18, 0);
    box(t, 0.2, 0.05, 0.2, 'outline', x, 1.5, STALL_D - 0.18, 0);
    box(t, 0.15, 0.2, 0.15, covered ? 'gold' : mat('gold', 1.6), x, 1.55, STALL_D - 0.18, 0);
    box(t, 0.21, 0.05, 0.21, 'outline', x, 1.75, STALL_D - 0.18, 0);
  }
  // Back shelf (the seller stands between it and the counter).
  box(t, W - 0.3, 1.5, 0.2, 'walnut', W / 2, 0, 0.12, 0);
  for (const y of [0.55, 1.05]) box(t, W - 0.3, 0.06, 0.34, 'oak', W / 2, y, 0.24, 0);
  // Canopy: six stripes sloping down from the back to AWNING_EDGE, then a scalloped valance.
  const depth = AWNING_EDGE + 0.15;
  const len = Math.hypot(depth, AWNING_BACK - AWNING_FRONT);
  const tilt = Math.atan2(AWNING_BACK - AWNING_FRONT, depth);
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const s = box(t, W / stripes + 0.01, 0.06, len, i % 2 ? 'cream' : awning, 0, 0, 0, 0);
    s.position.set((W / stripes) * (i + 0.5), (AWNING_BACK + AWNING_FRONT) / 2 + 0.03, depth / 2 - 0.08);
    s.rotation.x = tilt;
  }
  for (let i = 0; i < stripes * 2; i++) {
    const x = (W / (stripes * 2)) * (i + 0.5);
    const c: PaletteName = Math.floor(i / 2) % 2 ? 'cream' : awning;
    box(t, W / (stripes * 2) - 0.02, 0.16, 0.04, c, x, AWNING_FRONT - 0.13, AWNING_EDGE + 0.02, 0);
    ball(t, 0.065, c, x, AWNING_FRONT - 0.14, AWNING_EDGE + 0.02, 0);
  }
}

/** A "setting up" stall: the frame, a cloth over the counter, crates stacked in front of the shelf, a rolled-up awning. */
function coveredTemplate(): THREE.Group {
  const t = new THREE.Group();
  frame(t, 'tan', true);
  box(t, STALL_W - 0.06, 0.06, 0.82, 'sand', STALL_W / 2, COUNTER_H, STALL_D - 0.5, 0.02);
  box(t, STALL_W - 0.02, 0.5, 0.04, 'sand', STALL_W / 2, COUNTER_H - 0.44, STALL_D - 0.1, 0);
  for (const [x, y] of [[0.7, 0], [1.25, 0], [0.98, 0.48]] as const) {
    box(t, 0.5, 0.46, 0.46, 'oak', x, y, 0.75, 0.02);
    box(t, 0.52, 0.05, 0.48, 'walnut', x, y + 0.2, 0.75, 0);
  }
  cyl(t, 0.25, 0.22, 0.6, 'oak', 2.2, 0, 0.75, 10);
  return t;
}

/** The Seed Barrow's goods: open seed sacks in four colours, a crate of turnips and potatoes, a carrot bundle, a little barrow. */
function seedGoods(t: THREE.Object3D): void {
  const top = COUNTER_H;
  const seeds: [PaletteName, PaletteName][] = [['sand', 'butter'], ['tan', 'clay'], ['sand', 'orange'], ['tan', 'gold']];
  seeds.forEach(([sack, seed], i) => {
    const x = 0.45 + i * 0.7;
    cyl(t, 0.2, 0.24, 0.34, sack, x, top, STALL_D - 0.5, 9);
    cyl(t, 0.22, 0.2, 0.06, sack, x, top + 0.32, STALL_D - 0.5, 9);
    cyl(t, 0.17, 0.17, 0.04, seed, x, top + 0.36, STALL_D - 0.5, 9);
  });
  // Shelf produce.
  for (let i = 0; i < 6; i++) ball(t, 0.11, i % 2 ? 'cream' : 'rose', 0.4 + i * 0.25, 1.17, 0.24, 0);
  for (let i = 0; i < 6; i++) ball(t, 0.1, i % 3 ? 'tan' : 'clay', 1.65 + i * 0.2, 1.16, 0.24, 0);
  for (let i = 0; i < 5; i++) {
    const c = cyl(t, 0.05, 0.01, 0.34, 'orange', 0.5 + i * 0.12, 0.62, 0.28, 6);
    c.rotation.z = Math.PI / 2;
  }
  box(t, 0.12, 0.12, 0.12, 'lime', 0.28, 0.64, 0.28, 0);
  // The barrow beside the counter (inside the footprint, at the left).
  box(t, 0.6, 0.28, 0.42, 'oak', 0.45, 0.26, 0.8, 0.02);
  cyl(t, 0.16, 0.16, 0.06, 'walnut', 0.45, 0.12, 1.02, 10).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) ball(t, 0.11, 'orange', 0.34 + (i % 2) * 0.22, 0.6, 0.72 + Math.floor(i / 2) * 0.16, 0);
  // Leafy tops on the counter.
  for (let i = 0; i < 3; i++) ball(t, 0.08, 'green', 2.5 + i * 0.12, top + 0.08, STALL_D - 0.25, 0);
}

/** Plank & Peg's goods: the real chair, stool and lamp models (small), plank stacks, a saw and a mallet on the shelf. */
function carpenterGoods(t: THREE.Object3D): void {
  const top = COUNTER_H;
  const show = (typeId: string, w: number, d: number, x: number, y: number, z: number, s: number, yaw = 0): void => {
    const m = furnitureModel(typeId, w, d);
    m.scale.setScalar(s);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    t.add(m);
  };
  show('chair', 32, 32, 0.55, top, STALL_D - 0.5, 0.55, 0.4);
  show('bar_stool', 32, 32, 1.45, top, STALL_D - 0.5, 0.55);
  show('lamp', 32, 32, 2.4, top, STALL_D - 0.5, 0.5);
  show('crate', 32, 32, 2.6, 0, 0.78, 0.6);
  // Planks on the shelf, a saw and a mallet hanging on the back.
  for (let i = 0; i < 4; i++) box(t, 1.1, 0.05, 0.16, i % 2 ? 'oak' : 'tan', 0.85, 1.12 + i * 0.05, 0.26, 0);
  box(t, 0.6, 0.16, 0.02, 'silver', 2.05, 1.25, 0.24, 0);
  box(t, 0.18, 0.12, 0.04, 'walnut', 2.4, 1.27, 0.24, 0);
  box(t, 0.05, 0.36, 0.04, 'walnut', 1.7, 0.6, 0.24, 0);
  box(t, 0.18, 0.12, 0.1, 'oak', 1.7, 0.9, 0.24, 0);
  // A finished bench-end and shavings at the foot.
  for (let i = 0; i < 5; i++) ball(t, 0.05, 'sand', 0.3 + hash2(i, 1, 4) * 0.8, 0.03, 0.7 + hash2(i, 2, 4) * 0.4, 0);
}

/** One board of the sign atlas: its words, the colour band under them, and a small second line (a covered stall's 'Setting up'). */
interface SignBoard {
  sign: string;
  band: PaletteName;
  sub: string | null;
}

/** The sign atlas: one 256 x 64 board per row (the stalls, then CS7's festival board), the page font, warm wood and gold letters. */
function signAtlas(stalls: readonly SignBoard[]): THREE.CanvasTexture {
  const W = 256;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H * stalls.length;
  const g = c.getContext('2d')!;
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  stalls.forEach((s, i) => {
    const y0 = i * H;
    g.fillStyle = hex('walnut');
    g.fillRect(0, y0, W, H);
    g.fillStyle = hex('oak');
    g.fillRect(4, y0 + 4, W - 8, H - 8);
    g.fillStyle = 'rgba(255,240,200,0.18)';
    g.fillRect(4, y0 + 4, W - 8, 3);
    g.fillStyle = hex(s.band);
    g.fillRect(4, y0 + H - 10, W - 8, 6);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 26;
    g.font = `bold ${size}px ${font}`;
    const fit = W - 28;
    const tw = g.measureText(s.sign).width;
    if (tw > fit) {
      size = Math.max(12, Math.floor((size * fit) / tw));
      g.font = `bold ${size}px ${font}`;
    }
    const cy = y0 + (s.sub === null ? H / 2 - 2 : H / 2 - 9);
    g.fillStyle = hex('outline');
    g.fillText(s.sign, W / 2 + 1, cy + 2);
    g.fillStyle = hex('butter');
    g.fillText(s.sign, W / 2, cy);
    if (s.sub !== null) {
      g.font = `${14}px ${font}`;
      g.fillStyle = hex('cream');
      g.fillText(s.sub, W / 2, y0 + H / 2 + 13);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

/** Builds every stall of the view under `parent`. */
export function buildStalls(parent: THREE.Object3D, view: SquareView): Stalls3d {
  const group = new THREE.Group();
  const hits = new THREE.Group();
  group.add(hits);
  const owned: { dispose(): void }[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  owned.push(hitMat);
  const isOpen = (s: StallDef): boolean => view.stalls.find((v) => v.id === s.id)?.open ?? false;
  const glows: THREE.BufferGeometry[] = [];
  const sellers = new Map<StallId, Character>();
  const greetAt = new Map<StallId, number>();
  const at = (s: StallDef): { x: number; z: number } => ({ x: (s.cell.c * BUILD_CELL) / U, z: (s.cell.r * BUILD_CELL) / U });

  // Covered stalls: one baked template, instanced.
  const closed = STALLS.filter((s) => !isOpen(s));
  if (closed.length > 0) {
    const tpl = coveredTemplate();
    const b = bake(tpl);
    freeTemplate(tpl);
    if (b.solid) {
      const im = new THREE.InstancedMesh(b.solid, bakedSolid, closed.length);
      closed.forEach((s, i) => {
        const p = at(s);
        im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0, p.z));
      });
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
      owned.push(b.solid);
    }
    b.glow?.dispose();
  }

  // Open stalls: one baked mesh each, the seller behind the counter.
  for (const s of STALLS.filter(isOpen)) {
    const tpl = new THREE.Group();
    frame(tpl, s.awning as PaletteName, false);
    if (s.id === 'seed_barrow') seedGoods(tpl);
    else if (s.id === 'plank_peg') carpenterGoods(tpl);
    else GOODS[s.id]?.(tpl);
    const b = bake(tpl);
    freeTemplate(tpl);
    const p = at(s);
    if (b.solid) {
      const m = new THREE.Mesh(b.solid, bakedSolid);
      m.position.set(p.x, 0, p.z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      owned.push(b.solid);
    }
    if (b.glow) {
      b.glow.translate(p.x, 0, p.z);
      glows.push(b.glow);
    }
    try {
      const c = new Character(roleLook(s.seller.role), { x: (s.cell.c + STALL_W / 2) * BUILD_CELL, y: (s.cell.r + SELLER_Z) * BUILD_CELL }, 0, 40 + STALLS.indexOf(s));
      c.face(YAW.down);
      c.root.rotation.y = YAW.down;
      // CS2 budget: sellers stand under their canopy; contact shadow only (no shadow-map pass for the doll).
      c.root.traverse((o) => void (o.castShadow = false));
      group.add(c.root);
      cullDolls(c.root); // TM3: a seller out of view is not drawn
      sellers.set(s.id, c);
    } catch (e) {
      console.warn('stall seller look', s.seller.role, e);
    }
  }
  if (glows.length > 0) {
    const merged = new THREE.Mesh(glows.length === 1 ? glows[0]! : mergeAll(glows), bakedGlow);
    group.add(merged);
    owned.push(merged.geometry);
  }

  // Signs: one atlas, one plane per stall standing on the awning's front edge, merged into one mesh.
  // CS7: a festival adds its board as one more atlas row (no extra draw call).
  const fest = view.festival;
  const boards: SignBoard[] = STALLS.map((s) => ({ sign: s.sign, band: s.awning as PaletteName, sub: isOpen(s) ? null : 'Setting up' }));
  if (fest) boards.push({ sign: fest.sign.text, band: fest.bulbs[1] ?? fest.bulbs[0] ?? 'crimson', sub: null });
  const atlas = signAtlas(boards);
  const signMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.7 });
  owned.push(atlas, signMat);
  const planes: THREE.BufferGeometry[] = [];
  STALLS.forEach((s, i) => {
    const g = new THREE.PlaneGeometry(1.9, 0.475);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const n = boards.length;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    const p = at(s);
    g.rotateX(-0.25);
    g.translate(p.x + STALL_W / 2, AWNING_FRONT + 0.36, p.z + AWNING_EDGE + 0.06);
    planes.push(g);
  });
  if (fest) {
    const pose = festivalSignPose(fest);
    const g = new THREE.PlaneGeometry(pose.w, pose.h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) / boards.length); // the last row = the bottom of the atlas
    g.translate(pose.x, pose.y, pose.z);
    planes.push(g);
  }
  const signs = new THREE.Mesh(mergeAll(planes), signMat);
  group.add(signs);
  owned.push(signs.geometry);

  // Tap targets: the whole stall box (counter to sign).
  for (const s of STALLS) {
    const p = at(s);
    const geo = new THREE.BoxGeometry(STALL_W, AWNING_BACK + 0.4, STALL_D + 0.1);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set(p.x + STALL_W / 2, (AWNING_BACK + 0.4) / 2, p.z + (STALL_D + 0.1) / 2);
    m.userData.stall = s.id;
    hits.add(m);
  }

  parent.add(group);
  return {
    group,
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.stall as StallId | undefined) ?? null;
    },
    greet(id) {
      const c = sellers.get(id);
      if (!c) return;
      c.gesture('wave', 1200);
      greetAt.set(id, performance.now());
    },
    sellers: () => [...sellers].map(([id, c]) => ({ id, at: c.pos, root: c.root })),
    update(dt, t) {
      for (const c of sellers.values()) c.update(dt, t);
    },
    dispose() {
      group.removeFromParent();
      for (const c of sellers.values()) c.dispose();
      for (const o of owned) o.dispose();
    },
  };
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const g of list) g.dispose();
  for (const g of parts) g.dispose();
  return geo;
}

