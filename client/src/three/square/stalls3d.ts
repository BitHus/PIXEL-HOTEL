// CS1 THE STALLS in 3D: every place of the town market (stalls.json; stallModels3d.ts builds the looks) = ONE baked vertex-coloured mesh + its seller,
// a role doll that stands free in front of it; every lantern glass is one glow mesh. No rules here.
// TOWN MARKET 27 DEC (owner's plan Desktop/Bladen/markt-EF.png): no sign boards any more (no marks on things): a place is known by its own shape and its
// one kind of goods. WHAT YOU SEE IS WHAT YOU TAP: a tap looks for the real mesh and the seller's doll, the nearest one wins; only between a place's
// own things (the gaps of a rack, the cobbles between baskets) its low footprint box answers, so a tap never opens a neighbour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD_CELL, getStall, sellerSpot, stallCells, STALLS, TOWN, tavernFrontWords, type PaletteName, type Point, type StallDef, type StallId, type SquareView } from '@pixel-hotel/shared';
import { TOWN_TOOLS } from '../people/held3d.ts';
import { Character } from '../character.ts';
import { natureMaterial } from '../nature/paint3d.ts';
import { YAW } from '../core/facing.ts';
import { hex, reducedMotion } from '../kit.ts';
import { sellerLook } from './townDress3d.ts';
import { bakedGlow, bakedSolid } from './squareBake.ts';
import { cullDolls } from './squareQuadrants.ts';
import { townCull } from './squareCull.ts';
import { mergeDollShadows } from './dollShadows3d.ts';
import { followTownBlock } from './townFade3d.ts';
import { bakeStall } from './stallBake.ts';
import { FIRE, FORGE_BOX, flicker, inFire } from './stallMarks.ts';
import { GIFT_HUT, STALL_MODELS } from './stallModels3d.ts';
import { tavernBoardPose } from './townHouses3d.ts';

export interface Stalls3d {
  readonly group: THREE.Group;
  /** Every stall's own mesh by id (e2e: where to tap). */
  meshes(): Record<string, THREE.Mesh>;
  /** The stall under a ray (the nearest of its wares, its house or its seller), or null. */
  pick(ray: THREE.Raycaster): StallId | null;
  /** 27 DEC: is the smith's anvil or its forge under this ray? (Ask after pick: it lies inside that stall's box.) */
  pickForge(ray: THREE.Raycaster): boolean;
  /** BIG-ALL-6: the event whose festival stall is under a ray (the nearest hit), or null. */
  pickEvent(ray: THREE.Raycaster): string | null;
  /** The seller of a stall turns to the player and nods. */
  greet(id: StallId): void;
  /** BIG-ALL-6: the festival stall's seller waves. */
  greetEvent(): void;
  /** The sellers standing behind open counters (town life: who calls out as you pass). */
  sellers(): { id: StallId; at: Point; root: THREE.Object3D }[];
  update(dt: number, t: number): void;
  dispose(): void;
}

/** One WORD board of the sign atlas (the tavern's front): its words, the colour band under them, and a small second line. */
interface SignBoard {
  sign: string;
  band: PaletteName;
  sub: string | null;
  /** SQ5: big letters (the tavern's OPEN / CLOSED board: one short word that must read from the far camera). */
  big?: boolean;
}

/** A UV rectangle of the atlas (three's v: 0 = the canvas bottom). */
interface UvRect {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/** The atlas of the tavern's word boards (the page font, warm wood and gold letters, 256 x 64 each): the texture and the UV rectangle of each board. */
function wordAtlas(words: readonly SignBoard[]): { tex: THREE.CanvasTexture; word: UvRect[] } {
  const W = 256;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H * words.length;
  const g = c.getContext('2d')!;
  const uv = (x0: number, y0: number, w: number, h: number): UvRect => ({ u0: x0 / W, u1: (x0 + w) / W, v0: 1 - (y0 + h) / c.height, v1: 1 - y0 / c.height });
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  const word = words.map((s, i) => {
    const y0 = i * H;
    const BW = 256;
    g.fillStyle = hex('walnut');
    g.fillRect(0, y0, BW, H);
    g.fillStyle = hex('oak');
    g.fillRect(4, y0 + 4, BW - 8, H - 8);
    g.fillStyle = 'rgba(255,240,200,0.18)';
    g.fillRect(4, y0 + 4, BW - 8, 3);
    g.fillStyle = hex(s.band);
    g.fillRect(4, y0 + H - 10, BW - 8, 6);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = s.big ? 44 : 26;
    g.font = `bold ${size}px ${font}`;
    const fit = BW - 28;
    const tw = g.measureText(s.sign).width;
    if (tw > fit) {
      size = Math.max(12, Math.floor((size * fit) / tw));
      g.font = `bold ${size}px ${font}`;
    }
    const cy = y0 + (s.sub === null ? H / 2 - 2 : H / 2 - 9);
    g.fillStyle = hex('outline');
    g.fillText(s.sign, BW / 2 + 1, cy + 2);
    g.fillStyle = hex('butter');
    g.fillText(s.sign, BW / 2, cy);
    if (s.sub !== null) {
      g.font = `${14}px ${font}`;
      g.fillStyle = hex('cream');
      g.fillText(s.sub, BW / 2, y0 + H / 2 + 13);
    }
    return uv(0, y0, BW, H);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  // Mip levels: from the far camera a board stays a clean picture instead of a shimmer.
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return { tex: t, word };
}

/** A plane whose UVs show one rectangle of the atlas. */
function atlasPlane(w: number, h: number, r: UvRect): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, r.u0 + uv.getX(k) * (r.u1 - r.u0), r.v0 + uv.getY(k) * (r.v1 - r.v0));
  return g;
}

/** Half the width of the box that answers for a seller's doll (cells): a thumb's width more than the doll. */
const SELLER_TAP = 0.42;

/** Stalls that nearly always share the screen are drawn as one mesh (a draw call and a shadow call less each). */
const NEIGHBOURS: readonly (readonly StallId[])[] = [['hoop_stave', 'bolt_bobbin', 'hook_kettle', 'odd_shelf'], ['plank_peg', 'chip_chisel'], ['tinker_rack', 'loose_thread']];

/** Builds every stall of the view under `parent`. */
export function buildStalls(parent: THREE.Object3D, view: SquareView): Stalls3d {
  const group = new THREE.Group();
  const hits = new THREE.Group();
  group.add(hits);
  const owned: { dispose(): void }[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  owned.push(hitMat);
  const isOpen = (s: StallDef): boolean => view.stalls.find((v) => v.id === s.id)?.open ?? false;
  const snowy = view.festival?.snow ?? false;
  const glows: THREE.BufferGeometry[] = [];
  let fire: ((t: number) => void) | null = null;
  const sellers = new Map<StallId, Character>();
  const culled: THREE.Object3D[] = [];
  const greetAt = new Map<StallId, number>();
  const at = (s: StallDef): { x: number; z: number } => ({ x: s.cell.c, z: s.cell.r });

  /** A tap box, and whose it is. `rough` = asked only when no real thing lies under the ray. */
  const near: THREE.Object3D[] = [];
  const rough: THREE.Object3D[] = [];
  const tapBox = (list: THREE.Object3D[], who: { stall?: StallId; event?: string }, x0: number, x1: number, z0: number, z1: number, h: number, y0 = 0): void => {
    const geo = new THREE.BoxGeometry(x1 - x0, h, z1 - z0);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2);
    Object.assign(m.userData, who);
    hits.add(m);
    list.push(m);
  };
  const seller = (role: string, who: { stall?: StallId; event?: string }, spot: { x: number; z: number; up: number }, face: number, seed: number): Character | null => {
    try {
      const c = new Character(sellerLook(role), { x: spot.x * BUILD_CELL, y: spot.z * BUILD_CELL }, 0, seed);
      c.setToolShapes(TOWN_TOOLS); // TOOLS 24 DEC: the light copies (before the shadow line below)
      c.face(face);
      c.root.rotation.y = face;
      c.groundY = spot.up;
      // CS2 budget: contact shadow only (no shadow-map pass for the doll).
      c.root.traverse((o) => void (o.castShadow = false));
      group.add(c.root);
      cullDolls(c.root); // TM3: a seller out of view is not drawn
      tapBox(near, who, spot.x - SELLER_TAP, spot.x + SELLER_TAP, spot.z - SELLER_TAP, spot.z + SELLER_TAP, 1.5, spot.up);
      return c;
    } catch (e) {
      console.warn('stall seller look', role, e);
      return null;
    }
  };

  const solids = new Map<string, THREE.BufferGeometry[]>();
  // Every stall: one baked mesh, its seller free in front of it (a stall that is still setting up stands there without one).
  for (const s of STALLS) {
    const b = bakeStall(s.id, snowy);
    // BOX NPCS 9 DEC: one bake, every good always (the old far bake made goods pop in and out as you walked; the camera is orthographic,
    // so a stall far from you is no smaller on screen).
    const p = at(s);
    if (b.solid) {
      b.solid.translate(p.x, 0, p.z);
      owned.push(b.solid);
      // What a tap looks for: the stall's own mesh (never drawn itself; the drawn one may hold a neighbour too).
      const m = new THREE.Mesh(b.solid, bakedSolid);
      m.userData.stall = s.id;
      near.push(m);
      const crowd = NEIGHBOURS.findIndex((n) => n.includes(s.id));
      const key = crowd < 0 ? s.id : `crowd${crowd}`;
      solids.set(key, [...(solids.get(key) ?? []), b.solid]);
    }
    if (b.glow) {
      b.glow.translate(p.x, 0, p.z);
      glows.push(b.glow);
    }
    const c = stallCells(s);
    tapBox(rough, { stall: s.id }, c.c, c.c + c.w, c.r, c.r + c.d, STALL_MODELS[s.id].tall);
    if (!isOpen(s)) continue;
    const doll = seller(s.seller.role, { stall: s.id }, sellerSpot(s), YAW[s.face ?? 'down'], 40 + STALLS.indexOf(s));
    if (doll) sellers.set(s.id, doll);
  }
  for (const parts of solids.values()) {
    // The holder: the tight box cull (squareCull.ts) shows or hides it.
    const holder = new THREE.Group();
    const geo = parts.length === 1 ? parts[0]! : mergeGeometries(parts)!;
    if (parts.length > 1) owned.push(geo);
    const m = new THREE.Mesh(geo, bakedSolid);
    m.castShadow = true;
    m.receiveShadow = true;
    holder.add(m);
    group.add(holder);
    culled.push(holder);
  }
  // BIG-ALL-6 THE EVENT STALL: its hut is baked with the festival dressing (squareFestival3d.ts); here its seller and tap boxes.
  const ev = view.festival?.stall ?? null;
  let evSeller: Character | null = null;
  if (ev) {
    const { stand, box: b } = GIFT_HUT;
    tapBox(near, { event: ev.event }, ev.col + b.x0, ev.col + b.x1, ev.row + b.z0, ev.row + b.z1, b.h);
    evSeller = seller(ev.role, { event: ev.event }, { x: ev.col + stand.x, z: ev.row + stand.z, up: 0 }, YAW.down, 40 + STALLS.length);
  }
  // SQ3: the sellers' contact shadows are ONE instanced mesh (dollShadows3d.ts).
  const shadows = mergeDollShadows(group, [...sellers.values(), ...(evSeller ? [evSeller] : [])].map((c) => c.root));
  if (glows.length > 0) {
    const merged = new THREE.Mesh(glows.length === 1 ? glows[0]! : mergeAll(glows), bakedGlow);
    group.add(merged);
    fire = forgeFire(merged.geometry);
    owned.push(merged.geometry);
  }

  const words: SignBoard[] = [];
  // SQ5 YOUR TAVERN'S FRONT: the name plaque and the OPEN / CLOSED board are two more word rows (the wooden backs are in townHouses3d.ts).
  const tavernHouse = TOWN.buildings.find((b) => b.typeId === 'town_tavern') ?? null;
  const tavernWords = tavernFrontWords(view.tavern);
  const tavernRow = words.length;
  if (tavernHouse) words.push({ sign: tavernWords.plaque, band: 'crimson', sub: null }, { sign: tavernWords.board, band: tavernWords.band, sub: null, big: true });
  const atlas = wordAtlas(words);
  // A little self-light (the same atlas): a board in the shade still reads at the far camera.
  const signLook = { map: atlas.tex, roughness: 0.7, vertexColors: false, emissive: new THREE.Color(0xffffff), emissiveMap: atlas.tex, emissiveIntensity: 0.35 };
  owned.push(atlas.tex);
  // The tavern's two word boards are a mesh of their own: its house does not open round you, the whole block fades, and they with it.
  let unfollow = (): void => {};
  if (tavernHouse) {
    const boards = (['plaque', 'board'] as const).map((which, k) => {
      const pose = tavernBoardPose(tavernHouse, which);
      const g = atlasPlane(pose.w, pose.h, atlas.word[tavernRow + k]!);
      g.rotateY(pose.yaw);
      g.translate(pose.x, pose.y, pose.z);
      return g;
    });
    const material = Object.assign(natureMaterial(), signLook);
    const mesh = new THREE.Mesh(mergeAll(boards), material);
    mesh.name = 'tavern-words';
    group.add(mesh);
    owned.push(mesh.geometry, material);
    unfollow = followTownBlock({ block: tavernHouse.block, mesh, material });
  }

  const smith = STALLS.find((s) => s.id === 'square_anvil');
  const forge = smith && FORGE_BOX.clone().translate(new THREE.Vector3(at(smith).x, 0, at(smith).z));

  /** Whose thing lies under the ray: the nearest real mesh or doll, else the low box round a place's own things. */
  const under = (ray: THREE.Raycaster): Record<string, unknown> | null => (ray.intersectObjects(near, false)[0] ?? ray.intersectObjects(rough, false)[0])?.object.userData ?? null;

  parent.add(group);
  const cull = townCull();
  for (const o of culled) cull?.add(o, true);
  return {
    group,
    meshes: () => Object.fromEntries(near.filter((m) => m.userData.stall && (m as THREE.Mesh).material === bakedSolid).map((m) => [m.userData.stall as string, m as THREE.Mesh])),
    pick: (ray) => (under(ray)?.stall as StallId | undefined) ?? null,
    pickForge: (ray) => !!forge && ray.ray.intersectsBox(forge),
    pickEvent: (ray) => (under(ray)?.event as string | undefined) ?? null,
    greet(id) {
      const c = sellers.get(id);
      if (!c) return;
      c.gesture('wave', 1200);
      greetAt.set(id, performance.now());
    },
    greetEvent() {
      evSeller?.gesture('wave', 1200);
    },
    sellers: () => [...sellers].map(([id, c]) => ({ id, at: c.pos, root: c.root })),
    update(dt, t) {
      for (const c of sellers.values()) c.update(dt, t);
      evSeller?.update(dt, t);
      if (!reducedMotion()) fire?.(t);
      shadows.sync();
    },
    dispose() {
      unfollow();
      group.removeFromParent();
      for (const o of culled) cull?.remove(o);
      for (const c of sellers.values()) c.dispose();
      evSeller?.dispose();
      shadows.dispose();
      for (const o of owned) o.dispose();
    },
  };
}

/** The smith's fire moves: the tips of its flames in the one glow mesh dance (a few dozen corners, no draw call more). */
function forgeFire(g: THREE.BufferGeometry): ((t: number) => void) | null {
  const at = getStall('square_anvil')?.cell;
  if (!at) return null;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const tips: { i: number; x: number; up: number }[] = [];
  for (let i = 0; i < p.count; i++) if (inFire(p.getX(i) - at.c, p.getY(i), p.getZ(i) - at.r)) tips.push({ i, x: p.getX(i) - at.c, up: p.getY(i) - FIRE.y });
  if (tips.length === 0) return null;
  p.setUsage(THREE.DynamicDrawUsage);
  const [a, b] = [tips[0]!.i, tips[tips.length - 1]!.i];
  return (t) => {
    for (const c of tips) p.setY(c.i, FIRE.y + flicker(c.up, c.x, t));
    p.clearUpdateRanges();
    p.addUpdateRange(a * 3, (b - a + 1) * 3);
    p.needsUpdate = true;
  };
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const g of list) g.dispose();
  for (const g of parts) g.dispose();
  return geo;
}

