// DEV-ONLY (client/three-blockicons.html; never built): BLOCK ICONS R13 (ART-ONE-WORLD-LOOK D2): every block of blocks.json (stairs too) as a
// clean baked render of the REAL block mesh (BoxGeometry BLOCK_W x BLOCK_H x BLOCK_W, a true cube, or stairGeo) wearing its own look
// (blockLooks.ts + blockTextures.ts drawPattern, bevel included). Same ortho view as the game (yaw 45, 30 degrees down), ONE studio light from the
// top-left as fixed face tints (top 1.0, left lit, right shade: matte, no specular, no outline), transparent background, the cube fills 84% of
// the frame height and stands on the bottom margin (every block the same frame, so a row lines up).
// B7 (23 Dec): no softening any more: the faces have one big feature each, the shade side steps down the palette (iconTexture `shaded`), and the
// tool snaps the 96 px render to Endesga 32 with hard edges. Wild finds and the hand toys bake from the very model the world draws.
// D16 (15 Dec): fence / slab / pane bake as their own shape (shapeGeo.ts), not as cubes. ?ids=a,b bakes only those blocks.
// window.__blockIcons = { ids, family: { id: fam }, png: { id: { 32: url, 48, 64, 128 } } }.
// e2e/tools/block-icon-bake.mjs saves them.
import * as THREE from 'three';
import { BLOCK_TYPES, getBlockType } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { BLOCK_H, BLOCK_W, roomMeshKind, toyBox } from './blockLayout.ts';
import { findModel } from './findModels3d.ts';
import { toyModel } from './toyModels3d.ts';
import { blockLook, type BlockLook } from './blockLooks.ts';
import { drawPattern } from './blockTextures.ts';
import { down } from './b7Faces.ts';
import { stairGeometry } from './stairGeo.ts';
import { shapeGeometry, type ShapeKind } from './shapeGeo.ts';
import { GEM_TOPPER_H, gemShapeCached, gemShapeOf, type GemShapeKind } from './gemShapes.ts';
import { rareFxOf } from './rareBlockFx.ts';
import { RareBlocks3d } from './rareBlocks3d.ts';

const q = new URLSearchParams(location.search);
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

/** The look's face texture for the icon: the game pattern, calmed toward its base colour, smooth with mipmaps. */
function iconTexture(look: BlockLook, top: boolean, shaded = false): THREE.CanvasTexture {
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
  if (dark) {
    // a dark look (ink: obsidian, cinder, black glass) is lifted a little toward steel and gets a lit 2-texel edge on the top and left of
    // every face: it stays a DARK block but its cube edges read on the dark bag wells (D6 value test)
    g.globalAlpha = top ? 0.6 : 0.42;
    g.fillStyle = hex('steel'); // obsidian: a violet lift (glassy black stone)
    g.fillRect(0, 0, S, S);
    g.globalAlpha = 1;
    g.fillStyle = hex(top ? 'silver' : 'steel');
    g.fillRect(0, 0, S, 2);
    g.fillRect(0, 0, 2, S);
  }
  if (shaded) {
    // B7 (23 Dec): the face turned from the light steps every colour ONE palette step down (b2Faces down), so a rose stone has a red shade
    // side and never an orange one (a multiplied grey snapped to the wrong ramp)
    const img = g.getImageData(0, 0, S, S);
    const d = img.data;
    const one = new Map<number, [number, number, number]>();
    for (let i = 0; i < d.length; i += 4) {
      const k = (d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!;
      let c = one.get(k);
      if (!c) {
        const h = '#' + k.toString(16).padStart(6, '0');
        const glows = look.glowOnly.some((n) => hex(n).toLowerCase() === h);
        // the bag slot itself is night: a dusk face stays dusk (the rim line parts it from the lit side), never night on night
        // cream steps down twice (and what is drawn on it once more): one step (sand) is lost on the cream catalog card (fx/iconLuminance.test.ts)
        const pale = [look.base, look.detail, look.mortar].includes('cream') || look.pattern === 'dyecake';
        const h2 = pale && !glows && (h === hex('cream').toLowerCase() || h === hex('sand').toLowerCase()) ? down(h) : h;
        const v = parseInt((glows || h === hex('dusk').toLowerCase() ? h : down(h2)).slice(1), 16);
        one.set(k, (c = [v >> 16, (v >> 8) & 255, v & 255]));
      }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    }
    g.putImageData(img, 0, 0);
  }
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
  const shadeSide = iconTexture(look, false, true);
  const glass = look.opacity < 1;
  // glow blocks light themselves: the shade faces stay brighter
  const lift = look.glow > 0 ? Math.min(0.25, look.glow * 0.18) : 0;
  const gem = gemOf(id, shape);
  const mats = TINT.map((t, i) => {
    // a gem shape is shaded per vertex (gemIconGeo); the glow lift stays per material
    const right = i < 2 && !glass;
    const k = gem ? Math.min(1.08, 1 + lift * 0.4) : right ? 1 : i === 2 ? 1 : Math.min(1.08, (glass ? t : 0.96) + lift * (1 - t) * 2);
    return new THREE.MeshBasicMaterial({ map: i === 2 ? top : right && !gem ? shadeSide : side, color: new THREE.Color(k, k, k), vertexColors: gem !== null, transparent: glass, opacity: glass ? Math.max(look.mortar === 'ink' ? 0.92 : 0.64, look.opacity) : 1, depthWrite: !glass });
  });
  const geo = gem ? gemIconGeo(gem) : geoOf(roomMeshKind(id, shape));
  const g = new THREE.Group();
  if (glass && look.mortar !== 'ink') { // stained glass: the far lead lines behind the near ones read as mud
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

/** The campfire's loose sparks (triangles under 0.07 across) stay out of the icon: they were stray dots that shrank the fire. */
function withoutSparks(flame: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = flame.index ? flame.toNonIndexed() : flame.clone();
  const p = g.getAttribute('position');
  const top = Math.max(...Array.from({ length: p.count }, (_, i) => (Math.abs(p.getY(i) - p.getY(i - (i % 3))) > 0.07 ? p.getY(i) : -9)));
  const keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) if (Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) <= top - 0.02) keep.push(i, i + 1, i + 2);
  g.setIndex(keep);
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/** B7: the MODEL of a wild find or a hand toy (door, ball, campfire): vertex colours under the studio light. Null = a block. */
function modelMesh(id: string): { group: THREE.Group; geo: THREE.BufferGeometry } | null {
  const use = getBlockType(id).use;
  const toy = use === 'door' || use === 'ball' || use === 'campfire' ? use : null;
  const parts: THREE.BufferGeometry[] = [];
  if (toy) {
    const b = toyBox({ toy });
    const m = toyModel(toy);
    for (const g of [m.body, m.flame && withoutSparks(m.flame)]) if (g) parts.push(g.clone().scale(b.sx, b.sy, b.sz).translate(0, (BLOCK_H * b.sy) / 2, 0));
  } else {
    const g = findModel(id, false);
    if (g) parts.push(g.clone().translate(0, BLOCK_H / 2, 0));
  }
  if (!parts.length) return null;
  const group = new THREE.Group();
  const points: number[] = [];
  parts.forEach((g, i) => {
    const n = g.getAttribute('normal');
    const c = g.getAttribute('color');
    if (!(toy && i === 1)) for (let v = 0; v < n.count; v++) {
      const t = 0.62 + 0.42 * Math.max(0, n.getY(v)) + 0.26 * Math.max(0, n.getZ(v));
      c.setXYZ(v, c.getX(v) * t, c.getY(v) * t, c.getZ(v) * t);
    }
    group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    points.push(...(g.getAttribute('position').array as Float32Array));
  });
  return { group, geo: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)) };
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
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    // the points themselves, not the corners of the bounding box: a ball or a fire would stand far too small in its frame
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [px, py] = toFrame(p.getX(i), p.getY(i), p.getZ(i));
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const span = CUBE_FRAME.right - CUBE_FRAME.left;
    const big = Math.max(x1 - x0, y1 - y0);
    const k = Math.min(3.4, Math.max(1, (SHAPE_FILL * span) / big));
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
function rimLines(g2: CanvasRenderingContext2D, size2: number, upright: boolean): void {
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
  // the front upright edge of a dark block: without it both sides are one dark patch
  if (upright) {
    const foot = px(toFrame(front.x, 0, front.z));
    g2.beginPath();
    g2.moveTo(f[0], f[1] + 1.5);
    g2.lineTo(foot[0], foot[1] - 1);
    g2.stroke();
  }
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
  const model = modelMesh(id);
  const g = model?.group ?? blockMesh(id, shape);
  scene.add(g);
  const mk = roomMeshKind(id, shape);
  const isCube = !model && (!mk || mk === 'cube');
  const gem = model ? null : gemOf(id, shape);
  frameFor(model?.geo ?? geoOf(mk), isCube, gem ? GEM_TOPPER_H[gem] : 0);
  // B1: a gem-cut block shows its own emblem in the face; the small world emblems (under 6 px at 32) stay out of its icon
  rares.set(!shape && !gem && !model && rareFxOf(id) && rareFxOf(id)!.emblem !== 'glint' ? [{ id, x: 0, y: 0, z: 0 }] : []);
  rares.update(0, 0, null, false, true);
  const out: Record<number, string> = {};
  for (const size of SIZES) {
    renderer.setSize(size * 4, size * 4, false);
    renderer.render(scene, camera);
    const half = halve(renderer.domElement, size * 2);
    if (isCube && !gem) rimLines(half.getContext('2d')!, size * 2, luma(hex(blockLook(id).base)) < 0.07); // B1: the chamfer is the gem shape's lit edge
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
(globalThis as unknown as { __blockIcons: unknown }).__blockIcons = { ids, family, png };
