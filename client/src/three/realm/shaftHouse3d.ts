// W7 SHAFT HOUSE (docs/PLAN-WORLD-BLEND.md W7): a protected hut over the mine shaft on the shaft plot of your land, ONE WORLD mode only.
// Original code-built geometry in the W2 tavern-front style: a stone footing and base, cream plaster between timber posts and braces, a slate
// gable roof with a hoist wheel on the front gable, the lit mine-cart doorway (dark opening with a warm glow inside, heavy timber frame, rails
// out of the door, a loaded cart beside it), a hanging lantern and a 'Mine' sign; on one side a stone crypt door with an iron gate, a cool glow
// and a 'Crypt' sign. ONE mesh, ONE material (vertex colours + a small atlas: the two signs and the glow swatches as an emissive map):
// realm draw calls +2 (the mesh and its shadow). The cut-away tube dithers it like the land.
// Walking into the mine door = the mine's entry (level lock text as its Travel card, then the question with the lift picker); the side door
// = the crypt's (key and lunch box as today). The question comes while you still stand on your land: only a yes leaves the realm and starts
// the run (the Travel map leaves first, then asks). The guide's mine_found / crypt_entered follow from the run starting (progress3d poll).
// Placement maths: shaftHousePlan.ts (pure, tested). Wiring: ONE slot handed in by runs3d, synced by realm3d's frame.
import { askCryptRun } from '../crypt/dailyCryptCard.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUNGEON_KEY_COST, MINE_CAVES_ENABLED, bonusesOf, liftDepths, lunchBoxMaxOf, type DungeonRun, type FoodId, type GameAPI, type RealmGrid } from '@pixel-hotel/shared';
import { caveMineDebug } from '../../api/caveDebug.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { createLunchPicker } from '../../ui/lunchPicker.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { MINE_FINDS_LINE } from '../crypt/entryLines.ts';
import { tripEntryLine } from '../core/tripCard3d.ts';
import type { Toast } from '../../ui/toast.ts';
import { rampHex } from '../core/ramps.ts';
import { liftPicker } from '../mine/mineLift3d.ts';
import { withCut, type CutUniforms } from './realmChunks.ts';
import { applyRoofFade, easeRoof } from './roofFade3d.ts';
import { roofOpacity } from './tavernFrontPlan.ts';
import { portalStep } from './realmPortal.ts';
import { FACES, mineLockText, shaftPlan, type ShaftPlan } from './shaftHousePlan.ts';
import { matsMesh } from '../room/doorMats3d.ts';
import { RING_OUT, RING_STONE_R, RING_STONES, shaftMats } from './realmDoorMats.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { stageOpen } from '../game/stageStore.ts';
import { needsTool } from '../game/toolTake3d.ts';

const STONE = rampHex('stone');
const WOOD = rampHex('wood');
const EMBER = rampHex('ember');
const WATER = rampHex('water');

/** Heights (cells) above the hut's floor. */
const PLINTH = 0.25;
const STONE_TOP = 1.0;
const WALL_TOP = 2.5;
const RIDGE = 3.7;
const DOOR_W = 1.1;
const DOOR_H = 1.8;
const GATE_W = 0.86;
const GATE_H = 1.55;

// ---- The atlas: two signs on top, the swatches below (map = colour, emissive = glow). ----
const AW = 256;
const AH = 128;
type Swatch = 'solid' | 'warm' | 'dim' | 'cool';
const SWATCH_X: Record<Swatch, number> = { solid: 16, warm: 48, dim: 80, cool: 112 };
const SWATCH_GLOW: Record<Swatch, string> = { solid: '#000000', warm: EMBER[3]!, dim: EMBER[1]!, cool: WATER[2]! };
const SIGN_RECT = { mine: { x: 0, y: 0, w: 128, h: 48 }, crypt: { x: 128, y: 0, w: 128, h: 48 } } as const;

type Parts = THREE.BufferGeometry[];

/** Every vertex gets this colour and the swatch's uv (a texel centre: no bleed). */
function paint(geo: THREE.BufferGeometry, color: string, sw: Swatch = 'solid'): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geo.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const u = SWATCH_X[sw] / AW;
  const v = 1 - 96 / AH;
  for (let i = 0; i < n; i++) {
    col.set([c.r, c.g, c.b], i * 3);
    uv.set([u, v], i * 2);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function box(parts: Parts, w: number, h: number, d: number, cx: number, cy: number, cz: number, color: string, sw: Swatch = 'solid', rz = 0, rx = 0): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  g.translate(cx, cy, cz);
  parts.push(paint(g, color, sw));
}

function disc(parts: Parts, r: number, t: number, seg: number, cx: number, cy: number, cz: number, color: string): void {
  const g = new THREE.CylinderGeometry(r, r, t, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, cz);
  parts.push(paint(g, color));
}

/** A gable triangle (both faces) in the xy plane at depth z. */
function gable(hw: number, y0: number, y1: number, z: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, y0, z, hw, y0, z, 0, y1, z, -hw, y0, z, 0, y1, z, hw, y0, z], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  return paint(g, color);
}

/** A sign plane facing +z showing its atlas rectangle (white vertex colour: the texture shows as drawn). */
function signPlane(parts: Parts, which: keyof typeof SIGN_RECT, w: number, h: number, cx: number, cy: number, cz: number): void {
  const g = new THREE.PlaneGeometry(w, h);
  paint(g, '#ffffff');
  const r = SIGN_RECT[which];
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // PlaneGeometry's 4 corners in order: (0,1) (1,1) (0,0) (1,0).
  const corners = [0, 1, 1, 1, 0, 0, 1, 0];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + corners[i * 2]! * r.w) / AW, 1 - (r.y + r.h) / AH + (corners[i * 2 + 1]! * r.h) / AH);
  g.translate(cx, cy, cz);
  parts.push(g);
}

function drawSign(g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, text: string, ink: string): void {
  g.fillStyle = WOOD[2]!;
  g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle = WOOD[1]!;
  g.fillRect(r.x, r.y, r.w, 3);
  g.fillRect(r.x, r.y + r.h - 3, r.w, 3);
  g.fillRect(r.x, r.y, 3, r.h);
  g.fillRect(r.x + r.w - 3, r.y, 3, r.h);
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 28px ${font}`;
  g.fillStyle = WOOD[0]!;
  g.fillText(text, r.x + r.w / 2 + 1, r.y + r.h / 2 + 2);
  g.fillStyle = ink;
  g.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + 1);
}

function atlasTextures(): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const mk = (draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = AW;
    c.height = AH;
    const g = c.getContext('2d')!;
    draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  };
  const map = mk((g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, AW, AH);
    drawSign(g, SIGN_RECT.mine, 'Mine', EMBER[4]!);
    drawSign(g, SIGN_RECT.crypt, 'Crypt', WATER[4]!);
  });
  const glow = mk((g) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, AW, AH);
    for (const sw of Object.keys(SWATCH_X) as Swatch[]) {
      g.fillStyle = SWATCH_GLOW[sw];
      g.fillRect(SWATCH_X[sw] - 16, 64, 32, 64);
    }
  });
  return { map, glow };
}

export interface ShaftHouseMesh {
  mesh: THREE.Mesh;
  /** Roof, ridge, gables and hoist wheel: their own mesh so it can fade away near the hut (TESTER 3 DEC #4). */
  roof: THREE.Mesh;
  /** DOORS D5: the light mat + rune ring (null never in practice: both doors always have one). */
  mats: THREE.Mesh | null;
  /** Every frame: eases the roof opacity from the avatar's distance to the plot. */
  fade(feet: { x: number; z: number }, dtS: number): void;
  dispose(): void;
}

/** Builds the hut for this plan, in world cell coordinates: one mesh, one material. */
export function createShaftHouse(plan: ShaftPlan, cut: CutUniforms | null): ShaftHouseMesh {
  const parts: Parts = [];
  const side: Parts = [];
  const roof: Parts = [];
  const W = plan.plot.w;
  const D = plan.plot.d;
  const hw = W / 2;
  const hd = D / 2;
  const y0 = plan.baseY;
  const fz = hd - 0.15;
  const foot = Math.max(0, plan.baseY - plan.minY);
  const wallH = WALL_TOP - STONE_TOP;

  // ---- The hut, built with the mine door facing +z around the plot centre. ----
  box(parts, W + 0.1, foot + PLINTH, D + 0.1, 0, y0 - foot + (foot + PLINTH) / 2, 0, STONE[1]!);
  box(parts, W - 0.2, STONE_TOP - PLINTH, D - 0.2, 0, y0 + PLINTH + (STONE_TOP - PLINTH) / 2, 0, STONE[2]!);
  box(parts, W - 0.3, wallH, D - 0.3, 0, y0 + STONE_TOP + wallH / 2, 0, WOOD[4]!);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(parts, 0.26, WALL_TOP - PLINTH, 0.26, sx * (hw - 0.15), y0 + PLINTH + (WALL_TOP - PLINTH) / 2, sz * (hd - 0.15), WOOD[1]!);
  // Sill and top beams all round; a diagonal brace on the back wall and on the side without the crypt door.
  for (const sz of [-1, 1]) {
    box(parts, W - 0.2, 0.16, 0.1, 0, y0 + STONE_TOP, sz * (fz + 0.02), WOOD[1]!);
    box(parts, W - 0.2, 0.18, 0.1, 0, y0 + WALL_TOP - 0.09, sz * (fz + 0.02), WOOD[1]!);
  }
  for (const sx of [-1, 1]) {
    box(parts, 0.1, 0.16, D - 0.2, sx * (hw - 0.17), y0 + STONE_TOP, 0, WOOD[1]!);
    box(parts, 0.1, 0.18, D - 0.2, sx * (hw - 0.17), y0 + WALL_TOP - 0.09, 0, WOOD[1]!);
  }
  const braceLen = Math.hypot(W - 0.6, wallH - 0.2);
  const braceAng = Math.atan2(wallH - 0.2, W - 0.6);
  box(parts, braceLen, 0.13, 0.08, 0, y0 + STONE_TOP + wallH / 2, -(fz + 0.03), WOOD[1]!, 'solid', braceAng);
  box(parts, 0.08, 0.13, braceLen, -plan.cryptSide * (hw - 0.12), y0 + STONE_TOP + wallH / 2, 0, WOOD[1]!, 'solid', 0, braceAng);
  // Slate gable roof, ridge front to back, with an overhang; plaster gables with a king post.
  const half = hw + 0.4;
  const rise = RIDGE - WALL_TOP;
  const run = Math.hypot(half, rise);
  const ang = Math.atan2(rise, half);
  for (const s of [-1, 1]) box(roof, run, 0.16, D + 0.7, s * (half / 2), y0 + WALL_TOP + rise / 2 + 0.05, 0, s > 0 ? STONE[2]! : STONE[1]!, 'solid', -s * ang);
  box(roof, 0.24, 0.16, D + 0.8, 0, y0 + RIDGE + 0.08, 0, WOOD[1]!);
  for (const sz of [-1, 1]) {
    roof.push(gable(hw - 0.15, y0 + WALL_TOP, y0 + RIDGE - 0.08, sz * (fz + 0.01), WOOD[4]!));
    box(roof, 0.12, rise - 0.1, 0.08, 0, y0 + WALL_TOP + (rise - 0.1) / 2, sz * (fz + 0.05), WOOD[1]!);
  }
  // The hoist wheel on the front gable (iron rim, wooden spokes, hub): the hut reads as a mine head.
  const wy = y0 + WALL_TOP + 0.55;
  disc(roof, 0.36, 0.08, 12, 0, wy, fz + 0.12, STONE[1]!);
  disc(roof, 0.27, 0.1, 12, 0, wy, fz + 0.13, WOOD[2]!);
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) box(roof, 0.56, 0.05, 0.05, 0, wy, fz + 0.19, WOOD[1]!, 'solid', a);
  disc(roof, 0.07, 0.14, 6, 0, wy, fz + 0.2, STONE[3]!);

  // ---- The mine-cart doorway (front): a dark opening glowing warm inside, heavy timbers, rails out of the door, a warm spill. ----
  box(parts, DOOR_W, DOOR_H, 0.06, 0, y0 + DOOR_H / 2, fz + 0.01, STONE[0]!, 'dim');
  box(parts, DOOR_W * 0.6, DOOR_H * 0.45, 0.04, 0, y0 + DOOR_H * 0.32, fz + 0.03, EMBER[2]!, 'warm');
  for (const s of [-1, 1]) box(parts, 0.22, DOOR_H + 0.12, 0.24, s * (DOOR_W / 2 + 0.11), y0 + (DOOR_H + 0.12) / 2, fz + 0.06, WOOD[1]!);
  box(parts, DOOR_W + 0.62, 0.26, 0.28, 0, y0 + DOOR_H + 0.12, fz + 0.06, WOOD[1]!);
  for (const s of [-1, 1]) box(parts, 0.05, 0.05, 1.7, s * 0.28, y0 + 0.06, hd + 0.55, STONE[3]!);
  for (let k = 0; k < 5; k++) box(parts, 0.8, 0.05, 0.12, 0, y0 + 0.025, fz + 0.1 + k * 0.36, WOOD[1]!);
  // DOORS D5: the warm spill on the ground is the light mat now (realmDoorMats.ts shaftMats, its chevrons over the rails).
  // The loaded cart beside the door: an oak tub with iron bands, ore lumps on top, four small wheels.
  const cx = -(hw - 0.42);
  const cz = hd + 0.42;
  box(parts, 0.62, 0.42, 0.5, cx, y0 + 0.14 + 0.21, cz, WOOD[2]!);
  for (const s of [-1, 1]) box(parts, 0.66, 0.06, 0.54, cx, y0 + 0.14 + 0.21 + s * 0.14, cz, STONE[1]!);
  box(parts, 0.18, 0.12, 0.16, cx - 0.12, y0 + 0.6, cz - 0.05, STONE[3]!);
  box(parts, 0.16, 0.12, 0.14, cx + 0.12, y0 + 0.61, cz + 0.06, EMBER[3]!);
  box(parts, 0.12, 0.1, 0.12, cx + 0.02, y0 + 0.64, cz + 0.1, STONE[2]!);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 6);
    g.rotateZ(Math.PI / 2);
    g.translate(cx + sx * 0.33, y0 + 0.1, cz + sz * 0.16);
    parts.push(paint(g, STONE[0]!));
  }
  // The lantern on a bracket right of the door, and the 'Mine' sign on its plank over the door.
  const lx = DOOR_W / 2 + 0.5;
  box(parts, 0.06, 0.06, 0.42, lx, y0 + 1.95, fz + 0.2, WOOD[1]!);
  box(parts, 0.03, 0.14, 0.03, lx, y0 + 1.85, fz + 0.38, STONE[0]!);
  box(parts, 0.24, 0.06, 0.24, lx, y0 + 1.76, fz + 0.38, STONE[0]!);
  box(parts, 0.18, 0.26, 0.18, lx, y0 + 1.6, fz + 0.38, EMBER[4]!, 'warm');
  box(parts, 0.22, 0.04, 0.22, lx, y0 + 1.45, fz + 0.38, STONE[0]!);
  box(parts, 1.5, 0.48, 0.08, 0, y0 + DOOR_H + 0.52, fz + 0.12, WOOD[1]!);
  signPlane(parts, 'mine', 1.4, 0.42, 0, y0 + DOOR_H + 0.52, fz + 0.165);

  // ---- The crypt door, built facing +z, then turned onto its side: a stone arch, an iron gate, a cool glow, the 'Crypt' sign. ----
  box(side, GATE_W, GATE_H, 0.06, 0, y0 + GATE_H / 2, fz + 0.01, STONE[0]!, 'cool');
  for (const s of [-1, 1]) box(side, 0.24, GATE_H + 0.1, 0.22, s * (GATE_W / 2 + 0.12), y0 + (GATE_H + 0.1) / 2, fz + 0.05, STONE[3]!);
  box(side, GATE_W + 0.6, 0.24, 0.24, 0, y0 + GATE_H + 0.12, fz + 0.05, STONE[3]!);
  box(side, 0.2, 0.26, 0.26, 0, y0 + GATE_H + 0.14, fz + 0.07, STONE[4]!);
  for (let k = -2; k <= 2; k++) box(side, 0.04, GATE_H - 0.05, 0.04, k * 0.16, y0 + (GATE_H - 0.05) / 2, fz + 0.09, STONE[0]!);
  for (const yy of [0.35, GATE_H - 0.3]) box(side, GATE_W, 0.05, 0.04, 0, y0 + yy, fz + 0.1, STONE[0]!);
  // DOORS D5 RUNE RING (PLAN-DOORS-14DEC 3 nr 5): seven standing stones round the ice-blue plate (the plate and its runes are the mat mesh),
  // open toward the gate; each carries a glowing rune chip on its inner face.
  const rz = hd + RING_OUT;
  for (let k = 0; k < RING_STONES; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / RING_STONES) * Math.PI * 2;
    const sx = Math.cos(a) * RING_STONE_R;
    const sz = rz + Math.sin(a) * RING_STONE_R;
    const tall = 0.4 + ((k * 37) % 5) * 0.035;
    const face = Math.atan2(-Math.cos(a), -Math.sin(a)); // the chip faces the ring's middle
    for (const [w, h, d, yy, fwd, color, sw] of [
      [0.18, tall, 0.14, tall / 2, 0, STONE[3]!, 'solid'],
      [0.15, 0.08, 0.12, tall + 0.03, 0, STONE[4]!, 'solid'],
      [0.07, 0.11, 0.02, tall * 0.6, 0.075, WATER[3]!, 'cool'],
    ] as const) {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, 0, fwd);
      g.rotateZ(((k % 3) - 1) * 0.06); // standing stones lean a little, not a row of posts
      g.rotateY(face);
      g.translate(sx, y0 + yy, sz);
      side.push(paint(g, color, sw));
    }
  }
  box(side, 1.3, 0.42, 0.08, 0, y0 + GATE_H + 0.6, fz + 0.12, WOOD[1]!);
  signPlane(side, 'crypt', 1.2, 0.37, 0, y0 + GATE_H + 0.6, fz + 0.165);
  const turnSide = new THREE.Matrix4().makeRotationY((plan.cryptSide * Math.PI) / 2);
  for (const p of side) parts.push(p.applyMatrix4(turnSide));

  // Turn the hut so the mine door faces its face and move it onto the plot.
  const place = new THREE.Matrix4().makeRotationY(FACES[plan.mineFace].yaw).setPosition(plan.plot.x0 + hw, 0, plan.plot.z0 + hd);
  const bake = (list: Parts): THREE.BufferGeometry => {
    const flat = list.map((p) => {
      const q = p.index ? p.toNonIndexed() : p;
      if (q !== p) p.dispose();
      return q.applyMatrix4(place);
    });
    const g = mergeGeometries(flat, false)!;
    for (const p of flat) p.dispose();
    return g;
  };
  const geo = bake(parts);
  const roofGeo = bake(roof);
  // DOORS D5: the mine door's light mat and the crypt's rune ring plate (one mesh on the shared mat material, never a pick target).
  const mats = matsMesh(shaftMats(plan));
  const { map, glow } = atlasTextures();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map, emissiveMap: glow, emissive: '#ffffff', roughness: 0.85 });
  const roofMat = mat.clone();
  if (cut) {
    withCut(mat, cut);
    withCut(roofMat, cut, 'roof'); // MED-3: the roof takes the full Midwinter cover
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'realm-shaft-house';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.name = 'realm-shaft-house-roof';
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  let roofNow = 1;
  return {
    mesh,
    roof: roofMesh,
    mats,
    fade(feet, dtS): void {
      roofNow = easeRoof(roofNow, roofOpacity(plan.plot, feet), dtS);
      applyRoofFade(roofMesh, roofMat, roofNow);
    },
    dispose(): void {
      geo.dispose();
      roofGeo.dispose();
      mats?.geometry.dispose();
      roofMat.dispose();
      map.dispose();
      glow.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------- the slot (wiring) ----------------------------------------------------------------

/** What realm3d hands the slot every frame while the one-world door is up (null = no hut: realm left or the trial off). */
export interface ShaftFrame {
  scene: THREE.Scene;
  grid: RealmGrid;
  cut: CutUniforms;
  feet: { x: number; y: number; z: number };
  /** Seconds since the last frame (the roof fade). */
  dt?: number;
  /** DOOR INTENT: the avatar is on a tap-walk now (a walk passing a door never uses it). */
  walking?: boolean;
}

export interface ShaftHouseHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  /** Leaves the realm (after a yes, before the run starts). */
  leaveRealm(): Promise<void>;
  mine: { readonly active: boolean; enter(r: DungeonRun, paused: boolean): Promise<void> };
  crypt: { readonly active: boolean; enter(r: DungeonRun, paused: boolean): Promise<void> };
}

export interface ShaftHouseSlot {
  sync(at: ShaftFrame | null): void;
  /** For the e2e hook and the draw-call check. */
  readonly mesh: THREE.Mesh | null;
  readonly plan: ShaftPlan | null;
}

export function createShaftHouseSlot(h: ShaftHouseHooks): ShaftHouseSlot {
  let house: { grid: RealmGrid; scene: THREE.Scene; plan: ShaftPlan; built: ShaftHouseMesh; mineArmed: boolean; cryptArmed: boolean } | null = null;
  let asking = false;

  function clear(): void {
    if (!house) return;
    house.scene.remove(house.built.mesh, house.built.roof);
    house.built.mats?.removeFromParent();
    house.built.dispose();
    house = null;
  }

  /** The mine door: the lock text of the Travel card, else the mine's question with the lift picker; a yes leaves the realm and starts the visit. */
  async function goMine(): Promise<void> {
    // BIG-MINE-1: the hut stands once the crypt is open; the mine door stays boarded until the mine's staged step opens.
    if (!stageOpen('mine')) return h.toast('The mine shaft is boarded up for now. It opens as your tavern grows famous.');
    const p = await h.api.getPlayer();
    const lock = mineLockText(p.level);
    if (lock) return h.toast(lock);
    // The same words as mine3d askEnter.
    const detail = MINE_CAVES_ENABLED || caveMineDebug()
      ? 'Free. Break rocks for ore. The ladder down hides under one of them: look for the glint, and follow the arrow if you are lost. Mind the cracking floor, and tap Climb out any time to leave with everything.'
      : 'Free. Dig through the rock with your pickaxe: tap a block, or hold to keep digging. Find the glowing portal to go deeper, mind the cracking floor, and tap Climb out any time to leave with everything.';
    const lift = liftPicker(liftDepths(p), p.mineDeepest ?? 1);
    const aim = tripEntryLine(p, 'mine');
    if (await needsTool({ api: h.api, toast: h.toast, afterTake: () => void goMine() }, 'pickaxe')) return; // TOOLS 21 DEC: the free pickaxe first ('Take it')
    if (!(await confirmBuy(h.ui, { name: 'The mine', detail: `${detail} ${MINE_FINDS_LINE}${aim ? ` ${aim}` : ''}`, price: null, yes: 'Enter', extra: lift.el }))) return;
    await h.leaveRealm();
    const r = await h.api.mineStart(lift.depth());
    if (!r) return h.toast('The mine cannot be entered now.');
    await h.mine.enter(r, false);
  }

  /** The crypt door: the key (free under its cost) and the lunch box, as crypt3d askEnter; a yes leaves the realm and starts the run. */
  async function goCrypt(): Promise<void> {
    const asked = await askCryptRun(h.api, h.ui, h.leaveRealm);
    if (!asked) return;
    if (!asked.run) return h.toast('The crypt cannot be entered now.');
    await h.crypt.enter(asked.run, false);
  }

  function ask(go: () => Promise<void>): void {
    if (asking || h.mine.active || h.crypt.active) return;
    asking = true;
    void go().finally(() => {
      asking = false;
    });
  }

  const slot: ShaftHouseSlot = {
    sync(at: ShaftFrame | null): void {
      if (!at) return clear();
      if (!house || house.grid !== at.grid || house.scene !== at.scene) {
        clear();
        const plan = shaftPlan(at.grid);
        const built = createShaftHouse(plan, at.cut);
        at.scene.add(built.mesh, built.roof);
        if (built.mats) at.scene.add(built.mats);
        // Armed only once the avatar is away from a door (an arrival never fires one).
        house = { grid: at.grid, scene: at.scene, plan, built, mineArmed: false, cryptArmed: false };
      }
      house.built.fade(at.feet, at.dt ?? 0.016);
      // DOOR INTENT (owner 14 Dec, PLAN-DOORS R1): a tap-walk passing a door never asks; the walk must END at it (or the stick push into it).
      const meant = !at.walking;
      const m = portalStep(house.mineArmed, at.feet, house.plan.mineDoor, meant);
      house.mineArmed = m.armed;
      const c = portalStep(house.cryptArmed, at.feet, house.plan.cryptDoor, meant);
      house.cryptArmed = c.armed;
      if (m.fire) ask(goMine);
      else if (c.fire) ask(goCrypt);
    },
    get mesh() {
      return house?.built.mesh ?? null;
    },
    get plan() {
      return house?.plan ?? null;
    },
  };
  // The end-to-end hook (?e2e): window.__shaft (mesh, plan).
  if (new URLSearchParams(pageSearch()).has('e2e')) Object.assign(window, { __shaft: slot });
  return slot;
}
