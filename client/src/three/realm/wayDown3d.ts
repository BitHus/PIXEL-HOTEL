// THE WAY DOWN ON YOUR LAND (owner 23 Dec: no little houses on your land; until then a hut stood here, W7 of docs/PLAN-WORLD-BLEND.md).
// Two openings in the ground of the shaft plot, side by side: the MINE MOUTH (a timber rim round a hole, a ladder that sticks out, ember
// light from below) and the CRYPT STEPS (a low stone kerb, steps going down into cool light, two rune stones). Between them one signpost
// with a board for each and a small lantern. Nothing is taller than the avatar.
// THE HOLES ARE REAL TO THE EYE, not to the land: no block changes. The inside is ordinary geometry below the ground whose shader draws a
// pixel only where the view ray came in through the opening, at the depth of the opening (holeShader). So it is right from every side.
// DRAW CALLS: three plus one shadow (the part above the ground, the inside, the mats). Original code-built geometry, cell units.
// Standing on a stand cell = that run's entry (level lock text as its Travel card, then the question with the lift picker; the crypt = key
// and lunch box). The question comes while you still stand on your land: only a yes leaves the realm and starts the run.
// Where it lies: shared landEntrance.ts (pure, tested). Wiring: ONE slot handed in by runs3d, synced by realm3d's frame.
import { askCryptRun } from '../crypt/dailyCryptCard.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shaftEntrance, type DungeonRun, type GameAPI, type RealmGrid, type ShaftEntrance } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { rampHex } from '../core/ramps.ts';
import { askMineEntry } from '../mine/mineLift3d.ts';
import { withCut, type CutUniforms } from './realmChunks.ts';
import { portalStep } from './realmPortal.ts';
import { matsMesh } from '../room/doorMats3d.ts';
import { shaftMats } from './realmDoorMats.ts';
import type { WayPick } from './landWays.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { mineLockText } from '../game/lockText.ts';
import { stageLockLine } from '../game/stageStore.ts';
import { needsTool } from '../game/toolTake3d.ts';

const STONE = rampHex('stone');
const WOOD = rampHex('wood');
const EMBER = rampHex('ember');
const WATER = rampHex('water');
const BRICK = rampHex('brick');

/** The openings in the plot's own frame (cells; the entrance face is +z, the plot's middle is 0, 0): x0, z0, x1, z1. */
export const MINE_HOLE = [-1.42, -1.2, -0.38, 0.12] as const;
export const CRYPT_HOLE = [0.48, -1.32, 1.36, 0.44] as const;
/** How deep the two go (the camera looks in at a slant and sees about one cell down: a deeper floor would never show), and how far over the ground the openings' plane lies (under the kerbs' tops). */
const MINE_DEEP = 1.02;
const CRYPT_DEEP = 1.16;
const HOLE_LIFT = 0.04;

// ---- The atlas: two boards on top, the swatches below (map = colour, emissive = glow). ----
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

function box(parts: Parts, w: number, h: number, d: number, cx: number, cy: number, cz: number, color: string, sw: Swatch = 'solid', turn: { x?: number; y?: number; z?: number } = {}): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (turn.z) g.rotateZ(turn.z);
  if (turn.x) g.rotateX(turn.x);
  if (turn.y) g.rotateY(turn.y);
  g.translate(cx, cy, cz);
  parts.push(paint(g, color, sw));
}

/** A board's two faces showing its atlas rectangle (white vertex colour: the texture shows as drawn), read from both sides. */
function signFaces(which: keyof typeof SIGN_RECT, w: number, h: number, t: number): THREE.BufferGeometry[] {
  return [0, Math.PI].map((ry) => {
    const g = paint(new THREE.PlaneGeometry(w, h), '#ffffff');
    const r = SIGN_RECT[which];
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    // PlaneGeometry's 4 corners in order: (0,1) (1,1) (0,0) (1,0).
    const corners = [0, 1, 1, 1, 0, 0, 1, 0];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + corners[i * 2]! * r.w) / AW, 1 - (r.y + r.h) / AH + (corners[i * 2 + 1]! * r.h) / AH);
    return g.translate(0, 0, t).rotateY(ry);
  });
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
  g.font = `bold 32px ${font}`;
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

/**
 * The inside of a hole: every vertex carries its opening's world rectangle (aHole: x0, z0, x1, z1). The view ray through a pixel is
 * followed up to the opening's plane; outside the rectangle the pixel is not drawn, inside it takes the opening's depth (its own depth
 * squeezed behind it, so the inside still sorts itself). The ground above then never hides it, and everything in front of the hole does.
 */
function holeShader(m: THREE.Material, planeY: number): void {
  m.customProgramCacheKey = () => 'landHole';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHoleY = { value: planeY };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aHole;\nvarying vec4 vHole;\nvarying vec3 vHolePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHole = aHole;\nvHolePos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vHole;\nvarying vec3 vHolePos;\nuniform float uHoleY;\nuniform highp mat4 projectionMatrix;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  {
    vec3 toCam = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - vHolePos);
    if (toCam.y < 0.02) discard;
    vec3 q = vHolePos + toCam * max(0.0, (uHoleY - vHolePos.y) / toCam.y);
    if (q.x < vHole.x || q.z < vHole.y || q.x > vHole.z || q.z > vHole.w) discard;
    vec4 c = projectionMatrix * viewMatrix * vec4(q, 1.0);
    float dq = c.z / c.w * 0.5 + 0.5;
    float unit = abs(projectionMatrix[2][2]) * 0.5; // the depth of one cell (orthographic)
    gl_FragDepth = dq - 0.08 * unit + max(0.0, gl_FragCoord.z - dq) * 0.03;
  }`,
      );
  };
}

export interface WayDownMesh {
  group: THREE.Group;
  picks: WayPick[];
  dispose(): void;
}

/** Builds both openings of this land, in world cell coordinates. */
export function createWayDown(e: ShaftEntrance, cut: CutUniforms | null): WayDownMesh {
  const over: Parts = []; // over the ground
  const mine: Parts = []; // inside the holes (heights below 0)
  const crypt: Parts = [];
  const quad = (list: Parts, w: number, h: number, x: number, y: number, z: number, ry: number, color: string, sw: Swatch = 'solid', rx = 0): void => {
    list.push(paint(new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z), color, sw));
  };
  /** The four walls of a pit in courses, each darker than the one above, and its floor. */
  const pit = (list: Parts, r: readonly [number, number, number, number], deep: number, tones: readonly string[], floor: string, sw: Swatch): void => {
    const [x0, z0, x1, z1] = r;
    const h = deep / tones.length;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    tones.forEach((c, k) => {
      const y = HOLE_LIFT - h * (k + 0.5);
      quad(list, x1 - x0, h, mx, y, z0, 0, c);
      quad(list, x1 - x0, h, mx, y, z1, Math.PI, c);
      quad(list, z1 - z0, h, x0, y, mz, Math.PI / 2, c);
      quad(list, z1 - z0, h, x1, y, mz, -Math.PI / 2, c);
    });
    quad(list, x1 - x0, z1 - z0, mx, HOLE_LIFT - deep, mz, 0, floor, sw, -Math.PI / 2);
  };

  // ---- The mine mouth. ----
  const [mx0, mz0, mx1, mz1] = MINE_HOLE;
  const mw = mx1 - mx0;
  const mx = (mx0 + mx1) / 2;
  const mz = (mz0 + mz1) / 2;
  pit(mine, MINE_HOLE, MINE_DEEP, [BRICK[1]!, WOOD[1]!, WOOD[0]!, WOOD[0]!], EMBER[2]!, 'warm');
  // Ember light from below on the foot of the walls.
  for (const [w, x, z, ry] of [[mw, mx, mz0 + 0.01, 0], [mw, mx, mz1 - 0.01, Math.PI], [mz1 - mz0, mx0 + 0.01, mz, Math.PI / 2], [mz1 - mz0, mx1 - 0.01, mz, -Math.PI / 2]] as const) quad(mine, w, 0.3, x, HOLE_LIFT - MINE_DEEP + 0.15, z, ry, EMBER[1]!, 'dim');
  // Shoring posts in the corners, a cross beam half way and a lamp on the wall.
  for (const x of [mx0 + 0.06, mx1 - 0.06]) for (const z of [mz0 + 0.06, mz1 - 0.06]) box(mine, 0.12, MINE_DEEP, 0.12, x, HOLE_LIFT - MINE_DEEP / 2, z, WOOD[2]!);
  box(mine, mw, 0.12, 0.1, mx, -0.42, mz0 + 0.05, WOOD[2]!);
  box(mine, 0.14, 0.2, 0.1, mx0 + 0.17, -0.3, mz0 + 0.14, EMBER[4]!, 'warm');
  // The ladder against the far wall: the same line below and above the ground.
  const lean = -0.1;
  const lz = mz0 + 0.17;
  const rail = (list: Parts, y0: number, y1: number): void => {
    const my = (y0 + y1) / 2;
    for (const s of [-1, 1]) box(list, 0.08, (y1 - y0) / Math.cos(lean), 0.08, mx + s * 0.22, my, lz + my * Math.tan(lean), WOOD[3]!, 'solid', { x: lean });
    for (let y = Math.ceil((y0 + 0.05) / 0.26) * 0.26; y < y1 - 0.08; y += 0.26) box(list, 0.4, 0.06, 0.07, mx, y, lz + y * Math.tan(lean), WOOD[2]!);
  };
  rail(mine, -MINE_DEEP + 0.05, HOLE_LIFT);
  rail(over, HOLE_LIFT, 0.86);
  // The low timber rim, lowest where you climb in, its corners pinned; field stones lean against it.
  box(over, mw + 0.32, 0.18, 0.16, mx, 0.09, mz0 - 0.08, WOOD[1]!);
  for (const x of [mx0 - 0.08, mx1 + 0.08]) box(over, 0.16, 0.16, mz1 - mz0, x, 0.08, mz, WOOD[2]!);
  box(over, mw + 0.32, 0.09, 0.16, mx, 0.045, mz1 + 0.08, WOOD[2]!);
  for (const x of [mx0 - 0.08, mx1 + 0.08]) for (const z of [mz0 - 0.08, mz1 + 0.08]) box(over, 0.22, 0.24, 0.22, x, 0.12, z, WOOD[1]!, 'solid', { y: 0.12 });
  for (const [x, z, r, c, sw] of [
    [-1.38, -1.4, 0.2, STONE[3]!, 'solid'],
    [-1.12, -1.43, 0.15, STONE[2]!, 'solid'],
    [-0.62, -1.42, 0.17, STONE[3]!, 'solid'],
    [-0.44, -1.4, 0.11, EMBER[3]!, 'dim'],
  ] as const)
    box(over, r * 1.2, r, r, x, r * 0.45, z, c, sw, { y: x * 5 });

  // ---- The crypt steps: each a solid block down to the bottom, away from you and into the dark. ----
  const [cx0, cz0, cx1, cz1] = CRYPT_HOLE;
  const cw = cx1 - cx0;
  const cx = (cx0 + cx1) / 2;
  pit(crypt, CRYPT_HOLE, CRYPT_DEEP, [STONE[2]!, STONE[2]!, STONE[1]!, STONE[0]!], STONE[0]!, 'solid');
  const tread = [STONE[4]!, STONE[4]!, STONE[3]!, STONE[3]!, STONE[2]!, STONE[2]!];
  const run = 0.235;
  const rise = 0.165;
  tread.forEach((c, k) => {
    const top = HOLE_LIFT - 0.08 - k * rise;
    const h = CRYPT_DEEP + top;
    const z = cz1 - (k + 0.5) * run;
    box(crypt, cw, h, run, cx, top - h / 2, z, STONE[Math.max(0, 2 - (k >> 1))]!); // the riser
    box(crypt, cw - 0.02, 0.08, run + 0.05, cx, top, z + 0.02, c);
  });
  // The doorway at the bottom: a stone frame round cool light.
  box(crypt, 0.5, 0.82, 0.05, cx, HOLE_LIFT - CRYPT_DEEP + 0.41, cz0 + 0.03, WATER[2]!, 'cool');
  for (const s of [-1, 1]) box(crypt, 0.12, 0.86, 0.12, cx + s * 0.31, HOLE_LIFT - CRYPT_DEEP + 0.43, cz0 + 0.06, STONE[3]!);
  box(crypt, 0.8, 0.14, 0.14, cx, HOLE_LIFT - CRYPT_DEEP + 0.9, cz0 + 0.07, STONE[3]!);
  // The low stone kerb on three sides (uneven stones), and a rune stone on each side of the first step.
  const kerb = (x: number, z: number, w: number, d: number, k: number): void => {
    const h = 0.2 + ((k * 7) % 3) * 0.035;
    box(over, w, h, d, x, h / 2, z, [STONE[3]!, STONE[2]!, STONE[4]!][k % 3]!);
  };
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) kerb(s < 0 ? cx0 - 0.09 : cx1 + 0.09, cz0 + 0.2 + k * 0.4, 0.18, 0.38, k + (s > 0 ? 1 : 0));
  for (let k = 0; k < 3; k++) kerb(cx0 + 0.1 + k * 0.36, cz0 - 0.09, 0.35, 0.18, k + 2);
  for (const s of [-1, 1]) {
    const x = s < 0 ? cx0 - 0.09 : cx1 + 0.09;
    const z = cz1 - 0.02;
    box(over, 0.22, 0.56, 0.2, x, 0.28, z, STONE[3]!, 'solid', { z: s * -0.05 });
    box(over, 0.18, 0.1, 0.16, x, 0.59, z, STONE[4]!, 'solid', { z: s * -0.05 });
    // The rune glows to the front and to the back.
    for (const f of [-1, 1]) box(over, 0.08, 0.16, 0.02, x, 0.36, z + f * 0.105, WATER[3]!, 'cool');
  }

  // ---- One signpost between the two, a board to each side, a small lantern on top. ----
  const px = (mx1 + cx0) / 2;
  const pz = -0.1;
  box(over, 0.13, 1.42, 0.13, px, 0.71, pz, WOOD[2]!);
  for (const [which, s, y] of [['mine', -1, 1.14], ['crypt', 1, 0.8]] as const) {
    const w = 0.84;
    const h = 0.315;
    const parts = [paint(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.06), WOOD[1]!).toNonIndexed(), ...signFaces(which, w, h, 0.032).map((q) => q.toNonIndexed())];
    // Both boards turn to the start camera (south-east of a south face), where a new player reads them first.
    for (const q of parts) over.push(q.translate(s * (w / 2 - 0.04), 0, 0.09).rotateY(0.45).translate(px, y, pz));
  }
  box(over, 0.2, 0.05, 0.2, px, 1.44, pz, STONE[0]!);
  box(over, 0.15, 0.2, 0.15, px, 1.56, pz, EMBER[4]!, 'warm');
  box(over, 0.22, 0.07, 0.22, px, 1.69, pz, STONE[0]!);

  // Uneven ground (older lands): a stone bed carries the openings at one level.
  if (e.low < e.level) {
    const drop = e.level - e.low;
    const bed = (x0: number, z0: number, x1: number, z1: number): void => box(over, x1 - x0, drop + 0.02, z1 - z0, (x0 + x1) / 2, 0.02 - (drop + 0.02) / 2, (z0 + z1) / 2, STONE[2]!);
    bed(-1.5, -1.5, mx0, 0.5);
    bed(mx1, -1.5, cx0, 0.5);
    bed(cx1, -1.5, 1.5, 0.5);
    bed(mx0, -1.5, mx1, mz0);
    bed(mx0, mz1, mx1, 0.5);
    bed(cx0, -1.5, cx1, cz0);
    bed(cx0, cz1, cx1, 0.5);
  }

  // Turn the plot's frame so +z looks out through the entrance face, and move it there.
  const place = new THREE.Matrix4().makeRotationY(Math.atan2(e.face.dx, e.face.dz)).setPosition(e.plot.x0 + e.plot.w / 2, e.level, e.plot.z0 + e.plot.d / 2);
  const area = (r: readonly number[], y1: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(r[0], 0, r[1]), new THREE.Vector3(r[2], y1, r[3])).applyMatrix4(place);
  const bake = (list: Parts): THREE.BufferGeometry => {
    const flat = list.map((p) => (p.index ? p.toNonIndexed() : p));
    const g = mergeGeometries(flat, false)!.applyMatrix4(place);
    for (const p of [...list, ...flat]) p.dispose();
    return g;
  };
  const inside = (list: Parts, r: readonly [number, number, number, number]): THREE.BufferGeometry => {
    const g = bake(list);
    const b = area(r, 0);
    const n = g.getAttribute('position').count;
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([b.min.x, b.min.z, b.max.x, b.max.z], i * 4);
    g.setAttribute('aHole', new THREE.BufferAttribute(a, 4));
    return g;
  };
  const pits = [inside(mine, MINE_HOLE), inside(crypt, CRYPT_HOLE)];
  const { map, glow } = atlasTextures();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map, emissiveMap: glow, emissive: '#ffffff', roughness: 0.85 });
  const holeMat = mat.clone();
  holeShader(holeMat, e.level + HOLE_LIFT);
  if (cut) withCut(mat, cut);
  const group = new THREE.Group();
  group.name = 'realm-way-down';
  const body = new THREE.Mesh(bake(over), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  const holes = new THREE.Mesh(mergeGeometries(pits, false)!, holeMat);
  for (const p of pits) p.dispose();
  group.add(body, holes);
  const mats = matsMesh(shaftMats(e)); // the shared mat material: only its geometry is ours
  if (mats) group.add(mats);
  return {
    group,
    picks: [
      { box: area(MINE_HOLE, 0.35), cell: e.mine },
      { box: area([mx - 0.3, mz0 - 0.1, mx + 0.3, mz0 + 0.25], 0.86), cell: e.mine },
      { box: area([px - 0.85, pz - 0.3, px - 0.06, pz + 0.3], 1.32), cell: e.mine },
      { box: area(CRYPT_HOLE, 0.35), cell: e.crypt },
      { box: area([px + 0.06, pz - 0.3, px + 0.85, pz + 0.3], 0.98), cell: e.crypt },
    ],
    dispose(): void {
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      map.dispose();
      glow.dispose();
      mat.dispose();
      holeMat.dispose();
    },
  };
}

// ---------------------------------------------------------------- the slot (wiring) ----------------------------------------------------------------

/** What realm3d hands the slot every frame while the way down shows (null = none: realm left, a plate, or not open yet). */
export interface WayDownFrame {
  scene: THREE.Scene;
  grid: RealmGrid;
  cut: CutUniforms;
  feet: { x: number; y: number; z: number };
  /** DOOR INTENT: the avatar is on a tap-walk now (a walk passing a door never uses it). */
  walking?: boolean;
}

export interface WayDownHooks {
  api: GameAPI;
  ui: HTMLElement;
  toast: Toast;
  /** Leaves the realm (after a yes, before the run starts). */
  leaveRealm(): Promise<void>;
  /** Gets the place's code early and quietly, while the question is up. */
  warm(place: 'mine' | 'crypt'): void;
  /** The place's code is in, else false (said to the player): asked BEFORE the run starts, so a dropped line costs nothing. */
  ready(place: 'mine' | 'crypt'): Promise<boolean>;
  /** The one way in (game/savedRun.ts): a run still in the save opens first. */
  door(leave: () => Promise<void>, go: () => Promise<void>): Promise<void>;
  mine: { readonly active: boolean; enter(r: DungeonRun, paused: boolean): Promise<void> };
  crypt: { readonly active: boolean; enter(r: DungeonRun, paused: boolean): Promise<void> };
}

export interface WayDownSlot {
  /** True = the openings came, went or moved: the walk's solid cells must be set again. */
  sync(at: WayDownFrame | null): boolean;
  /** What a tap can hit (empty = nothing stands here). */
  readonly picks: readonly WayPick[];
  /** A tap chose this stand cell: it asks on arrival, also for someone who already stands there after a 'Not now'. */
  aim(cell: { x: number; z: number }): void;
  readonly group: THREE.Group | null;
  readonly plan: ShaftEntrance | null;
}

/** The land is looked at again this often (frames): a new land's player may build over the openings. */
const LOOK_EVERY = 12;

export function createWayDownSlot(h: WayDownHooks): WayDownSlot {
  let here: { grid: RealmGrid; scene: THREE.Scene; sig: string; plan: ShaftEntrance; built: WayDownMesh; mineArmed: boolean; cryptArmed: boolean } | null = null;
  let frame = 0;
  let asking = false;

  function clear(): boolean {
    if (!here) return false;
    here.built.group.removeFromParent();
    here.built.dispose();
    here = null;
    return true;
  }

  /** The mine mouth: the lock text of the Travel card, else the mine's question with the lift picker; a yes leaves the realm and starts the visit. */
  async function goMine(): Promise<void> {
    // BIG-MINE-1: the way down shows once the crypt is open; the mine stays shut until the mine's staged step opens.
    const shut = stageLockLine('mine');
    if (shut) return h.toast(shut);
    const p = await h.api.getPlayer();
    const lock = mineLockText(p.level);
    if (lock) return h.toast(`The mine: ${lock}`);
    if (await needsTool({ api: h.api, toast: h.toast, afterTake: () => void goMine() }, 'pickaxe')) return; // the pickaxe in the hand first
    h.warm('mine');
    const depth = await askMineEntry(h.ui, p);
    if (depth === null || !(await h.ready('mine'))) return;
    await h.leaveRealm();
    const r = await h.api.mineStart(depth);
    if (!r) return h.toast('The mine cannot be entered now.');
    await h.mine.enter(r, false);
  }

  /** The crypt steps: the key (free under its cost) and the lunch box, as crypt3d askEnter; a yes leaves the realm and starts the run. */
  async function goCrypt(): Promise<void> {
    if (await needsTool({ api: h.api, toast: h.toast, afterTake: () => void goCrypt() }, 'weapon')) return;
    h.warm('crypt');
    const asked = await askCryptRun(h.api, h.ui, h.toast, async () => (await h.ready('crypt')) && (await h.leaveRealm(), true));
    if (!asked) return;
    if (!asked.run) return h.toast('The crypt cannot be entered now.');
    await h.crypt.enter(asked.run, false);
  }

  function ask(go: () => Promise<void>): void {
    if (asking || h.mine.active || h.crypt.active) return;
    asking = true;
    void h.door(h.leaveRealm, go).finally(() => {
      asking = false;
    });
  }

  /** Builds, rebuilds or removes what stands on the land; true = something changed. */
  function refresh(at: WayDownFrame): boolean {
    const same = here?.grid === at.grid && here.scene === at.scene;
    if ((same || !here) && frame++ % LOOK_EVERY !== 0) return false;
    const plan = shaftEntrance(at.grid);
    if (!plan) return clear();
    const sig = JSON.stringify(plan);
    if (same && here!.sig === sig) return false;
    clear();
    const built = createWayDown(plan, at.cut);
    at.scene.add(built.group);
    // Armed only once the avatar is away from a stand cell (an arrival never fires one).
    here = { grid: at.grid, scene: at.scene, sig, plan, built, mineArmed: false, cryptArmed: false };
    return true;
  }

  const slot: WayDownSlot = {
    sync(at): boolean {
      if (!at) {
        frame = 0;
        return clear();
      }
      const changed = refresh(at);
      if (!here) return changed;
      // DOOR INTENT (owner 14 Dec, PLAN-DOORS R1): a tap-walk passing a door never asks; the walk must END at it (or the stick push into it).
      const meant = !at.walking;
      const m = portalStep(here.mineArmed, at.feet, here.plan.mine, meant);
      here.mineArmed = m.armed;
      const c = portalStep(here.cryptArmed, at.feet, here.plan.crypt, meant);
      here.cryptArmed = c.armed;
      if (m.fire) ask(goMine);
      else if (c.fire) ask(goCrypt);
      return changed;
    },
    get picks() {
      return here?.built.picks ?? [];
    },
    aim(cell): void {
      if (!here || asking) return;
      const is = (c: { x: number; z: number }): boolean => c.x === cell.x && c.z === cell.z;
      if (is(here.plan.mine)) here.mineArmed = true;
      else if (is(here.plan.crypt)) here.cryptArmed = true;
    },
    get group() {
      return here?.built.group ?? null;
    },
    get plan() {
      return here?.plan ?? null;
    },
  };
  // The end-to-end hook (?e2e): window.__shaft (group, plan).
  if (new URLSearchParams(pageSearch()).has('e2e')) Object.assign(window, { __shaft: slot });
  return slot;
}
