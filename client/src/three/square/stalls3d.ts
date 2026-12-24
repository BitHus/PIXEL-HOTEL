// CS1 THE STALLS in 3D (docs/PLAN-CASTLE-SQUARE.md 1.2, 3.2): each OPEN stall = ONE baked vertex-coloured mesh (counter, posts, striped
// awning, back shelf, crates and its goods: real furniture models at the carpenter, seed sacks and produce at the barrow) + its seller (a role
// doll behind the counter); the covered stalls share ONE baked "setting up" mesh drawn instanced; every sign is planes of ONE canvas
// atlas (one draw call); every lantern glass is one glow mesh. Invisible boxes are the tap targets. No rules here.
// MARKET M1 (22 Dec, vault 'Markt opnieuw'): the giant sign board on the awning is gone. A stall is known by its roof, its ROOF EMBLEM
// (stallFinial3d.ts, baked into the stall), a SMALL two-sided sign on an iron arm square to the counter, and the same badge on the
// awning's front and back apron: from any side at least one of them shows.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD_CELL, STALLS, STALL_D, STALL_W, TOWN, tavernFrontWords, type PaletteName, type Point, type StallDef, type StallId, type SquareView } from '@pixel-hotel/shared';
import { TOWN_TOOLS } from '../people/held3d.ts';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { box, cyl, hex, U } from '../kit.ts';
import { sellerLook } from './townDress3d.ts';
import { bake, bakeHide, bakedGlow, bakedSolid, freeTemplate } from './squareBake.ts';
import { cullDolls } from './squareQuadrants.ts';
import { townCull } from './squareCull.ts';
import { mergeDollShadows } from './dollShadows3d.ts';
import { stallFinial } from './stallFinial3d.ts';
import { festivalSignPose } from './squareFestival3d.ts';
import { stallShelf } from './stallGoods3d.ts';
import { stallWares } from './stallWares3d.ts';
import { AWNING_BACK, AWNING_EDGE, AWNING_FRONT, type AwningShape } from './stallAwning3d.ts';
import { booth, BOOTHS, COUNTER_H, PLAIN_BOOTH, SELLER_STEP, SELLER_Z, SMALL_SIGN } from './stallBooths3d.ts';
import { roofLook, type RoofKind } from './stallRoofs3d.ts';
import { stallRug, stallYardClutter } from './stallClutter3d.ts';
import { plate, tavernBoardPose } from './townHouses3d.ts';
import { BADGE_H, BADGE_W, stallBadge } from './stallEmblems.ts';

export { COUNTER_BACK, COUNTER_FRONT, SELLER_Z, SHELF_FRONT } from './stallBooths3d.ts';

export interface Stalls3d {
  readonly group: THREE.Group;
  /** The stall under a ray (its counter, awning, sign or seller), or null. */
  pick(ray: THREE.Raycaster): StallId | null;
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

/** Midwinter: a narrow rim of snow on a stall's own roof (its underside is never seen). */
function roofSnow(t: THREE.Object3D, roof: RoofKind, shape: AwningShape): void {
  const g = new THREE.Group();
  roofLook(roof, shape).snow(g);
  t.add(bakeHide(g, 'down'));
}

/** A "setting up" stall: the frame, a cloth over the counter, crates stacked in front of the shelf, a rolled-up awning. */
function coveredTemplate(snow: boolean): THREE.Group {
  const t = new THREE.Group();
  booth(t, PLAIN_BOOTH, 'tan', true);
  if (snow) roofSnow(t, 'awning', 'lean');
  box(t, STALL_W - 0.06, 0.06, 0.82, 'sand', STALL_W / 2, COUNTER_H, STALL_D - 0.5, 0.02);
  box(t, STALL_W - 0.02, 0.5, 0.04, 'sand', STALL_W / 2, COUNTER_H - 0.44, STALL_D - 0.1, 0);
  for (const [x, y] of [[0.7, 0], [1.25, 0], [0.98, 0.48]] as const) {
    box(t, 0.5, 0.46, 0.46, 'oak', x, y, 0.75, 0.02);
    box(t, 0.52, 0.05, 0.48, 'walnut', x, y + 0.2, 0.75, 0);
  }
  cyl(t, 0.25, 0.22, 0.6, 'oak', 2.2, 0, 0.75, 10);
  return t;
}

/** One WORD board of the sign atlas (CS7's festival board): its words, the colour band under them, and a small second line. */
interface SignBoard {
  sign: string;
  band: PaletteName;
  sub: string | null;
  /** SQ5: big letters (the tavern's OPEN / CLOSED board: one short word that must read from the far camera). */
  big?: boolean;
}

/** A stall's small sign (stallEmblems.ts stallBadge) is drawn PX_PER texels per art pixel in a CELL_W x CELL_H slot (a padding ring keeps mip levels apart). */
const PX_PER = 4;
const CELL_W = BADGE_W * PX_PER + 16;
const CELL_H = BADGE_H * PX_PER + 16;
const EMBLEM_COLS = 4;
/** The apron badge (the same picture as the small sign) and the event stall's word board height. */
const APRON_BADGE = { w: 0.36, h: 0.4 } as const;
const PLAQUE_Y = AWNING_FRONT + 0.5;
/** A UV rectangle of the atlas (three's v: 0 = the canvas bottom). */
interface UvRect {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/**
 * The sign atlas (ONE texture, ONE material, the signs merged into ONE mesh): first a grid of stall PLAQUES (stallEmblems.ts: a trade
 * emblem instead of the name, it reads from the far camera; a covered stall gets the greyed plaque), then the word boards under it (the
 * festival board: the page font, warm wood and gold letters, 256 x 64). Returns the texture and the UV rectangle of each plaque and board.
 */
function signAtlas(plaques: readonly { id: StallId; ring: PaletteName; closed: boolean }[], words: readonly SignBoard[]): { tex: THREE.CanvasTexture; plaque: UvRect[]; word: UvRect[] } {
  const rows = Math.ceil(plaques.length / EMBLEM_COLS);
  const W = Math.max(256, EMBLEM_COLS * CELL_W);
  const H = 64;
  const top = rows * CELL_H;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = top + H * words.length;
  const g = c.getContext('2d')!;
  const uv = (x0: number, y0: number, w: number, h: number): UvRect => ({ u0: x0 / W, u1: (x0 + w) / W, v0: 1 - (y0 + h) / c.height, v1: 1 - y0 / c.height });
  const plaque = plaques.map((p, i) => {
    const x0 = (i % EMBLEM_COLS) * CELL_W + 8;
    const y0 = Math.floor(i / EMBLEM_COLS) * CELL_H + 8;
    stallBadge(p.id, p.ring, p.closed).forEach((row, y) =>
      row.forEach((col, x) => {
        if (!col) return;
        g.fillStyle = hex(col);
        g.fillRect(x0 + x * PX_PER, y0 + y * PX_PER, PX_PER, PX_PER);
      }),
    );
    return uv(x0, y0, BADGE_W * PX_PER, BADGE_H * PX_PER);
  });
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  const word = words.map((s, i) => {
    const y0 = top + i * H;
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
  // Mip levels: a 128 px plaque seen at 20-30 px from the far camera stays a clean picture instead of a shimmer.
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return { tex: t, plaque, word };
}

/** A plane whose UVs show one rectangle of the atlas. */
function atlasPlane(w: number, h: number, r: UvRect): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, r.u0 + uv.getX(k) * (r.u1 - r.u0), r.v0 + uv.getY(k) * (r.v1 - r.v0));
  return g;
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
  const snowy = view.festival?.snow ?? false;
  const glows: THREE.BufferGeometry[] = [];
  const sellers = new Map<StallId, Character>();
  const culled: THREE.Object3D[] = [];
  const greetAt = new Map<StallId, number>();
  const at = (s: StallDef): { x: number; z: number } => ({ x: (s.cell.c * BUILD_CELL) / U, z: (s.cell.r * BUILD_CELL) / U });

  // Covered stalls: one baked template, instanced.
  const closed = STALLS.filter((s) => !isOpen(s));
  if (closed.length > 0) {
    const tpl = coveredTemplate(snowy);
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
    booth(tpl, BOOTHS[s.id] ?? PLAIN_BOOTH, s.awning as PaletteName, false, s.dress?.awning ?? 'lean', s.dress?.cloth ?? 'stripe');
    // TM8: the rug under the stall and the clutter in its side yard (stallClutter3d.ts).
    if (s.dress?.rug) stallRug(tpl, s.dress.rug as PaletteName);
    stallYardClutter(tpl, s);
    // 22 Dec: ONE counter layout for every stall (stallWares3d.ts): the range on the left cloth with a drop in the awning
    // colour; the stall's own stock side at the back (stallGoods3d.ts). MARKET M1: the hero ware is the ROOF EMBLEM (stallFinial3d.ts).
    // Goods under the roof: the camera is always above them, their undersides are never seen (dropped by the bake).
    const goods = new THREE.Group();
    stallShelf(goods, s.id);
    stallWares(goods, s.id, s.awning as PaletteName);
    tpl.add(bakeHide(goods, 'down'));
    stallFinial(tpl, s.id);
    bakeHide(tpl, 'down'); // 24 DEC: no underside of a stall is ever seen (bakedSolid casts its shadow from the tops)
    if (snowy) roofSnow(tpl, (BOOTHS[s.id] ?? PLAIN_BOOTH).roof, s.dress?.awning ?? 'lean');
    const b = bake(tpl);
    // BOX NPCS 9 DEC: one bake, every good always (the old far bake made goods pop in and out as you walked; the camera is orthographic,
    // so a stall far from you is no smaller on screen).
    freeTemplate(tpl);
    const p = at(s);
    if (b.solid) {
      // The stall's holder: the tight box cull (squareCull.ts) shows or hides it.
      const holder = new THREE.Group();
      holder.position.set(p.x, 0, p.z);
      const m = new THREE.Mesh(b.solid, bakedSolid);
      m.castShadow = true;
      m.receiveShadow = true;
      holder.add(m);
      owned.push(b.solid);
      group.add(holder);
      culled.push(holder);
    }
    if (b.glow) {
      b.glow.translate(p.x, 0, p.z);
      glows.push(b.glow);
    }
    try {
      const c = new Character(sellerLook(s.seller.role), { x: (s.cell.c + STALL_W / 2) * BUILD_CELL, y: (s.cell.r + SELLER_Z) * BUILD_CELL }, 0, 40 + STALLS.indexOf(s));
      c.setToolShapes(TOWN_TOOLS); // TOOLS 24 DEC: the light copies (before the shadow line below)
      c.face(YAW.down);
      c.root.rotation.y = YAW.down;
      c.groundY = SELLER_STEP; // MARKET M1: on the step, chest and hands over the counter
      // CS2 budget: sellers stand under their canopy; contact shadow only (no shadow-map pass for the doll).
      c.root.traverse((o) => void (o.castShadow = false));
      group.add(c.root);
      cullDolls(c.root); // TM3: a seller out of view is not drawn
      sellers.set(s.id, c);
    } catch (e) {
      console.warn('stall seller look', s.seller.role, e);
    }
  }
  // BIG-ALL-6 THE EVENT STALL: its booth is baked with the festival dressing (squareFestival3d.ts); here its seller, sign and tap box.
  const fest = view.festival;
  const ev = fest?.stall ?? null;
  let evSeller: Character | null = null;
  if (ev) {
    try {
      evSeller = new Character(sellerLook(ev.role), { x: (ev.col + STALL_W / 2) * BUILD_CELL, y: (ev.row + SELLER_Z) * BUILD_CELL }, 0, 40 + STALLS.length);
      evSeller.setToolShapes(TOWN_TOOLS);
      evSeller.face(YAW.down);
      evSeller.root.rotation.y = YAW.down;
      evSeller.groundY = SELLER_STEP;
      evSeller.root.traverse((o) => void (o.castShadow = false));
      group.add(evSeller.root);
      cullDolls(evSeller.root);
    } catch (e) {
      console.warn('event stall seller look', ev.role, e);
    }
  }
  // SQ3: the sellers' contact shadows are ONE instanced mesh (dollShadows3d.ts).
  const shadows = mergeDollShadows(group, [...sellers.values(), ...(evSeller ? [evSeller] : [])].map((c) => c.root));
  if (glows.length > 0) {
    const merged = new THREE.Mesh(glows.length === 1 ? glows[0]! : mergeAll(glows), bakedGlow);
    group.add(merged);
    owned.push(merged.geometry);
  }

  // Signs: one atlas, one plane per stall standing on the awning's front edge, merged into one mesh.
  // CS STALL EMBLEMS (owner 4 Dec): a stall's sign is its trade EMBLEM plaque (stallEmblems.ts), not its name: the name stays in the stall
  // panel title, the town map label and the seller's nameplate. Same count of planes as the old word boards: 0 new triangles or calls.
  // CS7: a festival adds its word board as one more atlas row (no extra draw call).
  const words: SignBoard[] = fest ? [{ sign: fest.sign.text, band: fest.bulbs[1] ?? fest.bulbs[0] ?? 'crimson', sub: null }] : [];
  // SQ5 YOUR TAVERN'S FRONT: the name plaque and the OPEN / CLOSED board are two more word rows (the wooden backs are in townHouses3d.ts).
  const tavernHouse = TOWN.buildings.find((b) => b.typeId === 'town_tavern') ?? null;
  const tavernWords = tavernFrontWords(view.tavern);
  const tavernRow = words.length;
  if (tavernHouse) words.push({ sign: tavernWords.plaque, band: 'crimson', sub: null }, { sign: tavernWords.board, band: tavernWords.band, sub: null, big: true });
  const atlas = signAtlas(STALLS.map((s) => ({ id: s.id, ring: s.awning as PaletteName, closed: !isOpen(s) })), words);
  // alphaTest: the plaque's rounded corners are cut away (no blending, so no sort cost).
  // A little self-light (the same atlas): a tilted dark plaque under the awning's shade still reads at the far camera.
  const signMat = new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.7, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: atlas.tex, emissiveIntensity: 0.35 });
  owned.push(atlas.tex, signMat);
  const planes: THREE.BufferGeometry[] = [];
  // MARKET M1 SMALL SIGNS: per stall the sign under its iron arm, square to the counter (two faces: you read it walking along the row from
  // either end), and the badge on the roof's front and back edge (stallRoofs3d.ts says where; two more planes). Four planes a stall, one draw call.
  STALLS.forEach((s, i) => {
    const r = atlas.plaque[i]!;
    const p = at(s);
    const open = isOpen(s);
    const b = open ? (BOOTHS[s.id] ?? PLAIN_BOOTH) : PLAIN_BOOTH;
    const { front, back } = roofLook(b.roof, open ? (s.dress?.awning ?? 'lean') : 'lean');
    const add = (w: number, h: number, yaw: number, x: number, y: number, z: number): void => {
      const g = atlasPlane(w, h, r);
      g.rotateY(yaw);
      g.translate(p.x + x, y, p.z + z);
      planes.push(g);
    };
    for (const side of [1, -1]) add(SMALL_SIGN.w, SMALL_SIGN.h, (side * Math.PI) / 2, 0.14 + side * 0.012, SMALL_SIGN.y + SMALL_SIGN.h / 2, SMALL_SIGN.z);
    add(APRON_BADGE.w, APRON_BADGE.h, 0, STALL_W / 2, front.y, front.z);
    add(APRON_BADGE.w, APRON_BADGE.h, Math.PI, STALL_W / 2, back.y, back.z);
  });
  if (fest && !fest.stallOnly) {
    const pose = festivalSignPose(fest);
    const g = atlasPlane(pose.w, pose.h, atlas.word[0]!);
    g.translate(pose.x, pose.y, pose.z);
    planes.push(g);
  }
  // BIG-ALL-6: the event stall wears the festival's word board on its canopy's front edge (the same atlas row: 0 new texture).
  if (ev) {
    const g = atlasPlane(1.6, 0.4, atlas.word[0]!);
    g.rotateX(-0.25);
    g.translate(ev.col + STALL_W / 2, PLAQUE_Y - 0.1, ev.row + AWNING_EDGE + 0.06);
    planes.push(g);
  }
  if (tavernHouse)
    (['plaque', 'board'] as const).forEach((which, k) => {
      const pose = tavernBoardPose(tavernHouse, which);
      const g = atlasPlane(pose.w, pose.h, atlas.word[tavernRow + k]!);
      g.rotateY(pose.yaw);
      g.translate(pose.x, pose.y, pose.z);
      planes.push(g);
    });
  const signs = new THREE.Mesh(mergeAll(planes), signMat);
  group.add(signs);
  owned.push(signs.geometry);

  // Tap targets: the whole stall box, up to the roof (MARKET M1: it reached the giant sign's top, about 4.8).
  const hitH = AWNING_BACK + 0.4;
  for (const s of STALLS) {
    const p = at(s);
    const geo = new THREE.BoxGeometry(STALL_W, hitH, STALL_D + 0.1);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set(p.x + STALL_W / 2, hitH / 2, p.z + (STALL_D + 0.1) / 2);
    m.userData.stall = s.id;
    hits.add(m);
  }
  if (ev) {
    const geo = new THREE.BoxGeometry(STALL_W, hitH, STALL_D + 0.1);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set(ev.col + STALL_W / 2, hitH / 2, ev.row + (STALL_D + 0.1) / 2);
    m.userData.event = ev.event;
    hits.add(m);
  }

  parent.add(group);
  const cull = townCull();
  for (const o of culled) cull?.add(o, true);
  return {
    group,
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.stall as StallId | undefined) ?? null;
    },
    pickEvent(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.event as string | undefined) ?? null;
    },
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
      shadows.sync();
    },
    dispose() {
      group.removeFromParent();
      for (const o of culled) cull?.remove(o);
      for (const c of sellers.values()) c.dispose();
      evSeller?.dispose();
      shadows.dispose();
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

