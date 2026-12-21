// DEV-ONLY (client/three-blockicons.html; never built): BLOCK ICONS R13 (ART-ONE-WORLD-LOOK D2): every block of blocks.json (stairs too) as a
// clean baked render of the REAL block mesh (BoxGeometry BLOCK_W x BLOCK_H x BLOCK_W, a true cube, or stairGeo) wearing its own look
// (blockLooks.ts + blockTextures.ts drawPattern, bevel included). Same ortho view as the game (yaw 45, 30 degrees down), ONE studio light from the
// top-left as fixed face tints (top 1.0, left lit, right shade: matte, no specular, no outline), transparent background, the cube fills 84% of
// the frame height and stands on the bottom margin (every block the same frame, so a row lines up).
// Icon-only softening: the 32 texel face texture is calmed toward its base colour (SOFT) and sampled smooth with mipmaps, then the 4x render
// is halved twice, so detail reads as soft shapes (planks, courses, panes), never salt-and-pepper at 32 px.
// D16 (15 Dec): fence / slab / pane bake as their own shape (shapeGeo.ts), not as cubes. ?ids=a,b bakes only those blocks (never the hand-made toys).
// URL: ?soft=0.35 (0 = the game texture as is). window.__blockIcons = { ids, family: { id: fam }, png: { id: { 32: url, 48, 64, 128 } } }.
// e2e/tools/block-icon-bake.mjs saves them.
import * as THREE from 'three';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { BLOCK_H, BLOCK_W, roomMeshKind } from './blockLayout.ts';
import { blockLook, type BlockLook } from './blockLooks.ts';
import { drawPattern, shade } from './blockTextures.ts';
import { stairGeometry } from './stairGeo.ts';
import { shapeGeometry, type ShapeKind } from './shapeGeo.ts';
import { GEM_TOPPER_H, gemShapeCached, gemShapeOf, type GemShapeKind } from './gemShapes.ts';
import { rareFxOf } from './rareBlockFx.ts';
import { RareBlocks3d } from './rareBlocks3d.ts';

const q = new URLSearchParams(location.search);
const SOFT = Math.min(0.9, Math.max(0, Number(q.get('soft') ?? 0.35)));
const SIZES = [32, 48, 64, 96, 128] as const;
/** Face tints of the one studio light (top-left key): BoxGeometry groups +x (screen right), -x, +y (top), -y, +z (screen left), -z. */
const TINT = [0.6, 0.6, 1.06, 0.5, 0.82, 0.82];
const FILL = 0.84;
/** B0 (21 Dec): every non-cube shape (fence, pane, post, slab, trellis, stairs) fills at least this share of the frame (its larger side), standing on the cube's foot line. */
const SHAPE_FILL = 0.74;
/** B1: a legendary / ultra topper may reach this share of the frame (the guide: up to 94%). */
const TOPPER_FILL = 0.94;
/** B0: the lit rim on the two front top edges of a cube, drawn in final device px (alpha of white). */
const RIM = 0.5;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
camera.position.set(off.x, off.y, off.z);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld(true);

// One frame for every block: the cube's projected box (its foot at y 0), height = FILL of the frame, foot on the bottom margin, centred across.
{
  const v = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) {
    v.set((sx * BLOCK_W) / 2, sy * BLOCK_H, (sz * BLOCK_W) / 2).applyMatrix4(camera.matrixWorldInverse);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  const span = (y1 - y0) / FILL;
  const margin = (span - (y1 - y0)) / 2;
  const cx = (x0 + x1) / 2;
  Object.assign(camera, { left: cx - span / 2, right: cx + span / 2, bottom: y0 - margin, top: y0 - margin + span });
  camera.updateProjectionMatrix();
}

/** Relative luminance (0..1) of a #rrggbb colour. */
function luma(c: string): number {
  const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
}
/** Below this luminance a face is lifted for the icon. */
const DARK = 0.02;

/** ICON HINTS: patterns whose game detail is 1 texel wide (straw, crystal facets) vanish when a face is 14 px; the icon gets the same idea
 * drawn bolder (2-3 texel strokes, big facets), so thatch is not a plain yellow cube and amber not a yellow glass block. */
function iconHint(g: CanvasRenderingContext2D, look: BlockLook, top: boolean, S: number): void {
  const base = hex(top ? look.top : look.base);
  if (look.pattern === 'straw') {
    g.fillStyle = hex(look.overlay === 'bands' ? 'orange' : 'gold');
    if (top) for (let i = -S; i < S; i += 6) for (let k = 0; k < S; k++) g.fillRect(i + k, k, 2, 1);
    else for (let x = 2; x < S; x += 6) g.fillRect(x, 0, 2, S);
    g.fillStyle = shade(base, 0.2);
    if (!top) for (let x = 5; x < S; x += 6) g.fillRect(x, 0, 1, S);
  } else if (look.pattern === 'crystal') {
    // one big facet split: the upper-left half catches the light, a lower-right wedge is shaded, a bright table in the top
    g.fillStyle = shade(base, 0.3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); g.lineTo(0, S); g.closePath(); g.fill();
    g.fillStyle = shade(base, -0.25);
    g.beginPath(); g.moveTo(S, S * 0.45); g.lineTo(S, S); g.lineTo(S * 0.45, S); g.closePath(); g.fill();
    if (top) { g.fillStyle = shade(base, 0.5); g.fillRect(S * 0.3, S * 0.3, S * 0.4, S * 0.4); }
  }
  if (look.pattern === 'straw' && look.overlay === 'bands' && !top) {
    // hay bale: two dark twine bands round the sides (thatch has none), so the two straw blocks differ at a glance
    g.fillStyle = hex('rust');
    g.fillRect(0, 8, S, 4);
    g.fillRect(0, 21, S, 4);
  }
  if (look.pattern === 'planks') {
    // board seams 2 texels, so planks read as boards (not dirt) at 32 px; R11: softer seams on a calmer face (3 boards, not 4)
    g.fillStyle = shade(base, -0.3);
    for (let y = 10; y < S; y += 11) g.fillRect(0, y, S, 2);
  } else if (look.pattern === 'brick' && !top && look.glow === 0) {
    // R11: brick = 4 clean courses with staggered joints in a light tone of the brick on the calmed face (the game's mottled bricks were noise at 14 px)
    g.fillStyle = shade(base, 0.22); // a lighter tone of the brick itself, not a cream grid
    for (let y = 7; y < S; y += 8) g.fillRect(0, y, S, 2);
    for (let row = 0; row < 4; row++) for (let x = row % 2 ? 7 : 15; x < S; x += 16) g.fillRect(x, row * 8, 2, 7);
  } else if (look.pattern === 'metal') {
    // a bright sheen band across the upper-left: metal, not clay
    g.fillStyle = shade(base, 0.45);
    g.beginPath(); g.moveTo(0, 10); g.lineTo(10, 0); g.lineTo(17, 0); g.lineTo(0, 17); g.closePath(); g.fill();
  } else if (look.pattern === 'glass') {
    // one bright diagonal highlight on every face: clear glass
    g.fillStyle = look.mortar ? hex(look.top) : hex('white'); // stained glass: a light tint of its own colour, not grey
    g.beginPath(); g.moveTo(3, 15); g.lineTo(15, 3); g.lineTo(20, 3); g.lineTo(3, 20); g.closePath(); g.fill();
  } else if (look.pattern === 'rune') {
    g.fillStyle = shade(hex('orchid'), 0.3);
    g.fillRect(13, 5, 5, 22);
    g.fillRect(8, 10, 15, 4);
  } else if (look.pattern === 'soil' && luma(hex(look.base)) < 0.06) {
    // rich soil (a dark pine look): earth-brown sides and dark tilled rows on the green top, so it reads as soil, not a teal cube
    if (top) { g.fillStyle = hex('forest'); g.fillRect(0, 0, S, S); g.fillStyle = hex(look.detail); for (let y = 4; y < S; y += 8) g.fillRect(0, y, S, 3); }
    else { g.fillStyle = hex(look.detail); g.fillRect(0, 0, S, S); g.fillStyle = shade(hex(look.detail), 0.3); for (const [x, y] of [[5, 6], [20, 10], [10, 20], [24, 24]] as const) g.fillRect(x, y, 4, 3); }
  }
  if (look.overlay === 'moss') {
    // the moss top back: a green crown and a green lip down the sides
    g.fillStyle = hex('green');
    if (top) { g.globalAlpha = 0.75; g.fillRect(0, 0, S, S); g.globalAlpha = 1; }
    else g.fillRect(0, 0, S, 6);
  }
  if (look.pattern === 'crystal' && look.glow > 0 && look.opacity >= 0.85) {
    // amber: honey orange, not yellow-green
    g.globalAlpha = 0.45; g.fillStyle = hex('orange'); g.fillRect(0, 0, S, S); g.globalAlpha = 1;
  }
  if (look.overlay === 'speckle' && look.glow > 0) {
    // cinder block: its embers (1-2 texel speckle in the game) as four bold glowing chips
    g.fillStyle = shade(hex(look.detail), 0.35);
    for (const [x, y] of [[6, 7], [21, 11], [11, 21], [24, 25]] as const) g.fillRect(x, y, 3, 3);
  }
}

/** ICONS R11 (critic R10: brick, plank and frost-brick cubes were busier than the family): those patterns are calmed harder, then
 *  iconHint redraws their structure as a few clean, regular lines (brick courses, board seams). Other looks keep SOFT. */
function calmOf(look: BlockLook): number {
  if (SOFT === 0) return 0;
  if (look.gem) return Math.min(SOFT, 0.12);
  if (look.pattern === 'brick' || look.overlay === 'frost') return Math.max(SOFT, 0.72);
  if (look.pattern === 'planks') return Math.max(SOFT, 0.62);
  return SOFT;
}

/** The look's face texture for the icon: the game pattern, calmed toward its base colour, smooth with mipmaps. */
function iconTexture(look: BlockLook, top: boolean): THREE.CanvasTexture {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  drawPattern(g, rnd, look, top);
  const face = hex(top ? look.top : look.base);
  // B1: a gem-cut look keeps its own dark (the cut's lit top-left bevel already separates it from the slot) and is calmed less: the emblem is the point
  const dark = luma(face) < DARK && look.gem === null;
  if (SOFT > 0 || dark) {
    // a dark look (ink: obsidian, cinder, black glass) is lifted a little toward steel and gets a lit 2-texel edge on the top and left of
    // every face: it stays a DARK block but its cube edges read on the dark bag wells (D6 value test)
    g.globalAlpha = dark ? (top ? 0.6 : 0.42) : look.pattern === 'glass' && look.mortar ? 0.6 : calmOf(look); // stained glass: the lead grid calmed (it read as tiles)
    g.fillStyle = dark ? hex(look.pattern === 'stone' ? 'dusk' : 'steel') : face; // obsidian: a violet lift (glassy black stone)
    g.fillRect(0, 0, S, S);
    g.globalAlpha = 1;
    if (dark) {
      g.fillStyle = hex(top ? 'silver' : 'steel');
      g.fillRect(0, 0, S, 2);
      g.fillRect(0, 0, 2, S);
    }
  }
  iconHint(g, look, top, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

const cube = new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_W).translate(0, BLOCK_H / 2, 0);
const stairs = stairGeometry().translate(0, BLOCK_H / 2, 0);
/** The icon geometry of a block shape: stairs, the D16 shapes (block-centred like the cube, lifted onto y 0) or the cube. */
function geoOf(shape: string | undefined): THREE.BufferGeometry {
  if (shape === 'stairs') return stairs;
  if (shape === 'trellis' || shape === 'fence' || shape === 'slab' || shape === 'pane' || shape === 'post') return shapeGeometry(shape as ShapeKind).clone().translate(0, BLOCK_H / 2, 0);
  return cube;
}

/** B1 (21 Dec): the chamfered cut and the toppers of the ultra rare and legendary blocks (gemShapes.ts), lifted onto y 0 and shaded per
 *  vertex by the same studio light as the cube's face tints (top 1.06, screen-left 0.82, screen-right 0.6): a flame or a crystal point
 *  gets its own lit and shaded sides. */
const gemGeos = new Map<GemShapeKind, THREE.BufferGeometry>();
function gemIconGeo(kind: GemShapeKind): THREE.BufferGeometry {
  let g = gemGeos.get(kind);
  if (!g) {
    g = gemShapeCached(kind).clone().translate(0, BLOCK_H / 2, 0);
    const n = g.getAttribute('normal');
    const cols: number[] = [];
    for (let i = 0; i < n.count; i++) {
      const t = 0.6 + 0.46 * Math.max(0, n.getY(i)) + 0.22 * Math.max(0, n.getZ(i)) - 0.1 * Math.max(0, -n.getY(i));
      cols.push(t, t, t);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    gemGeos.set(kind, g);
  }
  return g;
}
/** The gem shape of a block's icon (null = not a gem shape: a stair, a slab, a common or rare block). */
function gemOf(id: string, shape: string | undefined): GemShapeKind | null {
  return shape ? null : gemShapeOf(id);
}

function blockMesh(id: string, shape: string | undefined): THREE.Group {
  const look = blockLook(id);
  const side = iconTexture(look, false);
  const top = iconTexture(look, true);
  const glass = look.opacity < 1;
  // glow blocks light themselves: the shade faces stay brighter
  const lift = look.glow > 0 ? Math.min(0.25, look.glow * 0.18) : 0;
  const gem = gemOf(id, shape);
  const mats = TINT.map((t, i) => {
    // a gem shape is shaded per vertex (gemIconGeo); the glow lift stays per material
    const k = gem ? Math.min(1.08, 1 + lift * 0.4) : Math.min(1.08, t + lift * (1 - t) * 2);
    return new THREE.MeshBasicMaterial({ map: i === 2 ? top : side, color: new THREE.Color(k, k, k), vertexColors: gem !== null, transparent: glass, opacity: glass ? Math.max(0.64, look.opacity) : 1, depthWrite: !glass });
  });
  const geo = gem ? gemIconGeo(gem) : geoOf(roomMeshKind(id, shape));
  const g = new THREE.Group();
  if (glass) {
    // the far inner walls of the glass, darker: the pane reads as a clear box, not a flat tile
    const back = TINT.map((t, i) => new THREE.MeshBasicMaterial({ map: i === 2 ? top : side, color: new THREE.Color(t * 0.62, t * 0.62, t * 0.62), side: THREE.BackSide, transparent: true, opacity: 0.8, depthWrite: false }));
    const b = new THREE.Mesh(geo, back);
    b.renderOrder = 0;
    g.add(b);
  }
  const m = new THREE.Mesh(geo, mats);
  m.renderOrder = 1;
  g.add(m);
  return g;
}

function halve(src: CanvasImageSource, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, size, size);
  return c;
}

/** RARE BLOCKS (7 Dec): the icon of a rare+ block wears the same emblems as the block in the world (blocks/rareBlocks3d.ts, steady). */
const rares = new RareBlocks3d(scene, BLOCK_W);
rares.showAura = false;

const CUBE_FRAME = { left: camera.left, right: camera.right, top: camera.top, bottom: camera.bottom };
const proj = new THREE.Vector3();
/** Screen position (-1..1 in the ortho frame, y up) of a world point. */
function toFrame(x: number, y: number, z: number): [number, number] {
  proj.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  return [proj.x, proj.y];
}
/** B0: the frame of one block: the cube frame, or for a smaller shape the same foot line with the shape scaled up until its larger side is SHAPE_FILL. */
function frameFor(geo: THREE.BufferGeometry, isCube: boolean, topper = 0): void {
  Object.assign(camera, CUBE_FRAME);
  if (topper > 0) {
    // B1: a topper (flame crown, crystal points) rises out of the frame: the whole block shrinks until it fills TOPPER_FILL, the foot
    // keeps the cube's bottom margin
    const [, top] = toFrame(0, BLOCK_H + topper, 0);
    const span0 = CUBE_FRAME.right - CUBE_FRAME.left;
    const foot = CUBE_FRAME.bottom + ((1 - FILL) / 2) * span0;
    const need = (top - foot) / TOPPER_FILL;
    if (need > span0) {
      const cx = (CUBE_FRAME.left + CUBE_FRAME.right) / 2;
      const bottom = foot - ((1 - TOPPER_FILL) / 2) * need;
      Object.assign(camera, { left: cx - need / 2, right: cx + need / 2, bottom, top: bottom + need });
    }
  }
  if (!isCube) {
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
      const [px, py] = toFrame(x, y, z);
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const span = CUBE_FRAME.right - CUBE_FRAME.left;
    const big = Math.max(x1 - x0, y1 - y0);
    const k = Math.min(2.6, Math.max(1, (SHAPE_FILL * span) / big));
    const cx = (x0 + x1) / 2;
    const foot = CUBE_FRAME.bottom + ((1 - FILL) / 2) * span; // the cube's foot line (frame y)
    const ns = span / k;
    // the shape's own lowest point sits on the foot line
    Object.assign(camera, { left: cx - ns / 2, right: cx + ns / 2, bottom: y0 - ((1 - FILL) / 2) * ns, top: y0 - ((1 - FILL) / 2) * ns + ns });
    void foot;
  }
  camera.updateProjectionMatrix();
}
/** B0 rim: one pale device-px line on the two front top edges (from the front top corner to the left and right corner), 1 px inside the edge. */
function rimLines(g2: CanvasRenderingContext2D, size2: number): void {
  const half = BLOCK_W / 2;
  const corners = ([[-half, -half], [half, -half], [half, half], [-half, half]] as const).map(([x, z]) => ({ x, z, s: toFrame(x, BLOCK_H, z) }));
  const front = corners.reduce((a, b) => (b.s[1] < a.s[1] ? b : a));
  const w = camera.right - camera.left;
  const px = (s: [number, number]): [number, number] => [((s[0] - camera.left) / w) * size2, ((camera.top - s[1]) / w) * size2];
  const f = px(front.s);
  const others = corners.filter((c) => c !== front && (Math.abs(c.x - front.x) < 0.01 || Math.abs(c.z - front.z) < 0.01));
  g2.save();
  g2.strokeStyle = `rgba(255,255,255,${RIM})`;
  g2.lineWidth = 2; // 2 px at the half-size stage = 1 device px in the final icon
  g2.lineCap = 'butt';
  for (const o of others) {
    const e = px(o.s);
    g2.beginPath();
    g2.moveTo(f[0], f[1] + 1.5);
    g2.lineTo(e[0] + (e[0] < f[0] ? 1.5 : -1.5), e[1] + 1.5);
    g2.stroke();
  }
  g2.restore();
}

function bake(id: string, shape: string | undefined): Record<number, string> {
  const g = blockMesh(id, shape);
  scene.add(g);
  const mk = roomMeshKind(id, shape);
  const isCube = !mk || mk === 'cube';
  const gem = gemOf(id, shape);
  frameFor(geoOf(mk), isCube, gem ? GEM_TOPPER_H[gem] : 0);
  // B1: a gem-cut block shows its own emblem in the face; the small world emblems (under 6 px at 32) stay out of its icon
  rares.set(!shape && !gem && rareFxOf(id) ? [{ id, x: 0, y: 0, z: 0 }] : []);
  rares.update(0, 0, null, false, true);
  const out: Record<number, string> = {};
  for (const size of SIZES) {
    renderer.setSize(size * 4, size * 4, false);
    renderer.render(scene, camera);
    const half = halve(renderer.domElement, size * 2);
    if (isCube && !gem) rimLines(half.getContext('2d')!, size * 2); // B1: the chamfer is the gem shape's lit edge
    out[size] = halve(half, size).toDataURL('image/png');
  }
  scene.remove(g);
  return out;
}

const only = (q.get('ids') ?? '').split(',').filter(Boolean);
const picked = BLOCK_TYPES.filter((b) => !only.length || only.includes(b.id));
const ids = picked.map((b) => b.id as string);
const family: Record<string, string> = {};
const png: Record<string, Record<number, string>> = {};
for (const b of picked) {
  family[b.id] = (b as { family?: string }).family ?? '';
  png[b.id] = bake(b.id, (b as { shape?: string }).shape);
}
const show = document.getElementById('show')!;
for (const id of ids) {
  const img = document.createElement('img');
  img.src = png[id]![64]!;
  img.title = id;
  show.append(img);
}
(globalThis as unknown as { __blockIcons: unknown }).__blockIcons = { ids, family, png, soft: SOFT };
