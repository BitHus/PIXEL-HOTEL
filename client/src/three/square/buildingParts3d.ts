// BUILDING PARTS (24 Dec, after the castle and the town building sheets): the pieces the castle front (castleFront3d.ts) and the town's houses
// (townHouses3d.ts, townRoofs3d.ts) are put together from, laid out on the town's 1 m cells: stone and slate tones, tiled tower roofs, arch rings
// with real depth, the portcullis, corner stones and posts, round-headed windows, plank doors, merlons, a gabled door hood.
// Every piece stands PROUD of its wall (never two faces in one plane) and is finished on the sides a free camera sees. Template pieces: the bake
// (squareBake.ts) turns them into vertex colours, `painted` lays the shared stone / tile / plank pattern on them. Undersides are never drawn.
// Original code-built art, palette colours and mixes of them. No rules here.
import * as THREE from 'three';
import { hex, mat } from '../kit.ts';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { ringSnow, spire } from './snowCap3d.ts';
import { boxFaces, disc, material, openBox, plate, poly, tint, tube, type Tone } from './townPieces3d.ts';

/** A muted teal the palette has no two-colour mix for: pine and cyan with a little steel. */
const mixed = (cyan: number, steel: number): THREE.Material => new THREE.MeshStandardMaterial({ color: new THREE.Color(hex('pine')).lerp(new THREE.Color(hex('cyan')), cyan).lerp(new THREE.Color(hex('steel')), steel), roughness: 0.9 });
const TEAL = mixed(0.17, 0.2);
const TEAL_LOW = mixed(0.09, 0.15);

/** The castle's stone (body, pale trim, dark foot), its iron, its blue slates and the hotel's teal ones. */
export const CASTLE = {
  stone: (): Tone => tint('silver', 'steel', 0.62),
  trim: (): Tone => tint('silver', 'white', 0.25),
  foot: (): Tone => tint('steel', 'slate', 0.45),
  iron: (): Tone => tint('slate', 'steel', 0.8),
  slate: (): Tone => tint('navy', 'steel', 0.3),
  slateLow: (): Tone => tint('navy', 'steel', 0.18),
  teal: (): Tone => TEAL,
  tealLow: (): Tone => TEAL_LOW,
  wood: (): Tone => tint('walnut', 'oak', 0.55),
};

/** A local frame on one face of a body: +z looks out of that face, x runs left to right as seen from outside. rotY 0 = the front (south),
 * PI the back, PI/2 the east side, -PI/2 the west side. */
export function faceFrame(p: THREE.Object3D, x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  p.add(g);
  return g;
}

/** Four box sides without top and bottom (8 triangles): a post, a pier. y = its bottom. */
export const post = (p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number): THREE.Mesh => boxFaces(p, w, h, d, color, x, y, z, [0, 1, 4, 5]);

/** An open ring with flat facets, a face toward +z (2 triangles a side; 1 when it comes to a point). y = its bottom. */
export function ring(p: THREE.Object3D, rTop: number, rBottom: number, h: number, color: Tone, x: number, y: number, z: number, pat: Pattern, sides = 8): THREE.Mesh {
  const src = rTop > 0 ? new THREE.CylinderGeometry(rTop, rBottom, h, sides, 1, true, Math.PI / sides) : new THREE.ConeGeometry(rBottom, h, sides, 1, true, Math.PI / sides);
  const g = src.toNonIndexed();
  src.dispose();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return painted(m, pat);
}

/** A tiled TOWER ROOF: a flat skirt under a steep cap (a bell-cast roof), a dark eave edge (`edge`), a soft white cap of snow in winter. 24 triangles, 40 with the edge. */
export function towerRoof(p: THREE.Object3D, r: number, h: number, x: number, y: number, z: number, snow: boolean, edge = false, sides = 8): void {
  if (edge) ring(p, r, r, 0.12, CASTLE.foot(), x, y - 0.12, z, 'none', sides);
  ring(p, r * 0.66, r, h * 0.24, snow ? CASTLE.foot() : CASTLE.slateLow(), x, y, z, 'tiles', sides);
  ring(p, 0, r * 0.72, h * 0.78, CASTLE.slate(), x, y + h * 0.22, z, 'tiles', sides);
  if (snow) ringSnow(p, { sides: 4, seed: Math.round(x + z * 5) + 50, thick: Math.min(0.17, r * 0.14), tip: 0.92, notch: 0.72, at: spire(x, z, r * 0.74, y + h * 0.22, y + h, sides) });
}

/** An ARCH RING of `n` wedge stones round (x, y) with inner radius r and outer radius R, standing `deep` out of the plane z: faces and their tops. */
export function archRing(p: THREE.Object3D, x: number, y: number, z: number, r: number, R: number, deep: number, n: number, squash = 1): void {
  const zf = z + deep;
  for (let k = 0; k < n; k++) {
    const [a, b] = [(Math.PI * k) / n, (Math.PI * (k + 1)) / n];
    const key = k === (n - 1) / 2;
    const out = R + (key ? 0.1 : k % 2 ? 0 : 0.04);
    const at = (q: number, rr: number, zz: number): [number, number, number] => [x + Math.cos(q) * rr, y + Math.sin(q) * rr * squash, zz];
    const mid = (a + b) / 2;
    const dz = key ? 0.05 : 0;
    poly(p, k % 2 ? CASTLE.stone() : CASTLE.trim(), [at(a, r, zf + dz), at(b, r, zf + dz), at(b, out, zf + dz), at(a, out, zf + dz)], [0, 0, 1]);
    poly(p, CASTLE.stone(), [at(a, out, zf + dz), at(b, out, zf + dz), at(b, out, z), at(a, out, z)], [Math.cos(mid), Math.sin(mid), 0]);
  }
}

/** A half disc standing on (x, y) at z. */
export function head(p: THREE.Object3D, r: number, color: Tone, x: number, y: number, z: number, sides = 6): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, sides, 0, Math.PI), material(color));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}

/** The PORTCULLIS in an opening w wide with its round head springing at `spring`: light iron bars with spiked feet, its foot at `foot`. */
export function portcullis(p: THREE.Object3D, x: number, z: number, w: number, spring: number, foot: number): void {
  const iron = CASTLE.iron();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const dx = -w / 2 + ((i + 0.5) * w) / n;
    const top = spring + Math.sqrt(Math.max(0, (w / 2) ** 2 - dx * dx));
    plate(p, 0.11, top - foot - 0.14, iron, x + dx, foot + 0.14, z + 0.03);
    poly(p, iron, [[x + dx - 0.055, foot + 0.14, z + 0.03], [x + dx + 0.055, foot + 0.14, z + 0.03], [x + dx, foot, z + 0.03]], [0, 0, 1]);
  }
  for (let y = 0.4; y < spring + 0.4; y += 0.52) if (y > foot) plate(p, y > spring ? w * 0.86 : w, 0.09, tint('slate', 'steel', 0.3), x, y, z + 0.015);
}

/** A ROUND-HEADED WINDOW on a face: a pale stone surround, glass, one bar, a sill that stands out; wooden shutters when `shutter` is given. */
export function archWindow(p: THREE.Object3D, x: number, y: number, z: number, lit: boolean, shutter: Tone | null = null, w = 0.4, h = 0.56): void {
  const glass: Tone = lit ? mat('orange', 1.2) : 'night';
  plate(p, w + 0.2, h, CASTLE.trim(), x, y, z + 0.02);
  head(p, w / 2 + 0.1, CASTLE.trim(), x, y + h, z + 0.02, 5);
  plate(p, w, h, glass, x, y, z + 0.04);
  head(p, w / 2, glass, x, y + h, z + 0.04, 5);
  plate(p, 0.05, h + w / 2, 'walnut', x, y, z + 0.055);
  openBox(p, w + 0.34, 0.1, 0.14, CASTLE.trim(), x, y - 0.1, z + 0.07);
  if (shutter)
    for (const s of [-1, 1]) {
      const m = painted(plate(p, w * 0.62, h + 0.12, shutter, x + s * (w * 0.8 + 0.06), y, z + 0.1), 'planks');
      m.rotation.y = -s * 0.5;
    }
}

/** A round-headed PLANK DOOR with iron straps in a stone surround and a doorstep. */
export function plankDoor(p: THREE.Object3D, x: number, z: number, w: number, h: number): void {
  plate(p, w + 0.26, h, CASTLE.trim(), x, 0, z + 0.015);
  head(p, w / 2 + 0.13, CASTLE.trim(), x, h, z + 0.015);
  painted(plate(p, w, h, 'oak', x, 0, z + 0.03), 'planks');
  head(p, w / 2, 'oak', x, h, z + 0.03);
  for (const y of [0.4, h - 0.3]) plate(p, w, 0.09, 'night', x, y, z + 0.045);
  openBox(p, w + 0.5, 0.12, 0.4, CASTLE.trim(), x, 0, z + 0.2);
}

/** A row of n MERLONS along a face's top, from x0 to x1 at height y, their front `inset` behind the face (8 triangles each: no back). */
export function merlons(p: THREE.Object3D, x0: number, x1: number, y: number, inset: number, n: number, w = 0.62, snow = false): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    painted(boxFaces(p, w, 0.5, 0.5, CASTLE.stone(), x, y, -inset - 0.25, [0, 1, 4]), 'stone');
    plate(p, w + 0.06, 0.56, snow ? 'white' : tint('silver', 'steel', 0.35), x, y + 0.5, -inset - 0.25, 'y');
  }
}

/** CORNER STONES up an edge: `n` long and short blocks standing out of both walls. (x, z) = the edge, sx / sz the side it looks to. */
export function quoins(p: THREE.Object3D, x: number, z: number, sx: 1 | -1, y0: number, y1: number, n: number, color: Tone = CASTLE.trim()): void {
  const h = (y1 - y0) / n;
  for (let k = 0; k < n; k++) {
    const [a, b] = k % 2 ? [0.3, 0.46] : [0.46, 0.3];
    boxFaces(p, a, h - 0.03, b, color, x + sx * (0.05 - a / 2), y0 + k * h, z + 0.05 - b / 2, [sx > 0 ? 0 : 1, sx > 0 ? 1 : 0, 2, 4]);
  }
}

/** A forked CLOTH on a wooden rod, one broad mended patch (no crest: a mark that comes back everywhere is no mark). Front at z, top at y. */
export function forkedBanner(p: THREE.Object3D, x: number, top: number, z: number, w: number, len: number, cloth: Tone): void {
  openBox(p, w + 0.26, 0.09, 0.1, CASTLE.wood(), x, top, z + 0.05);
  plate(p, w, len, cloth, x, top - len, z + 0.05);
  const b = top - len;
  for (const s of [-1, 1]) poly(p, cloth, [[x + (s * w) / 2, b, z + 0.05], [x, b, z + 0.05], [x + (s * w) / 2, b - w * 0.55, z + 0.05]], [0, 0, 1]);
}

/** A small GABLED HOOD over a door on two struts: tiles, a plaster front, barge boards. (x, y) = the middle of its eaves on the wall plane z. */
export function gabledHood(p: THREE.Object3D, x: number, y: number, z: number, half: number, out: number, tiles: Tone, wood: Tone, front: Tone): void {
  const peak = y + half * 0.72;
  const zf = z + out;
  for (const s of [-1, 1] as const) {
    painted(poly(p, tiles, [[x, peak, zf], [x, peak, z], [x + s * half, y, z], [x + s * half, y, zf]], [s, 1, 0]), 'tiles');
    poly(p, wood, [[x, peak + 0.04, zf + 0.01], [x + s * half, y + 0.04, zf + 0.01], [x + s * half, y - 0.09, zf + 0.01], [x, peak - 0.11, zf + 0.01]], [0, 0, 1]);
    for (const side of [-1, 1]) poly(p, wood, [[x + s * (half - 0.08), y, z], [x + s * (half - 0.08), y - 0.3, z], [x + s * (half - 0.08), y, zf - 0.06]], [side, 0, 0]);
  }
  poly(p, front, [[x - half + 0.06, y - 0.02, zf - 0.03], [x + half - 0.06, y - 0.02, zf - 0.03], [x, peak - 0.06, zf - 0.03]], [0, 0, 1]);
}

/** A flag on a pole: two plain faces, a swallow tail. */
export function flag(p: THREE.Object3D, x: number, y0: number, z: number, pole: number, cloth: Tone, big = 1): void {
  tube(p, 0.035, 0.05, pole, 'walnut', x, y0, z, 4);
  const top = y0 + pole - 0.06;
  const [w, h] = [0.95 * big, 0.52 * big];
  for (const s of [-1, 1]) {
    poly(p, cloth, [[x, top, z], [x + w, top - h * 0.1, z], [x + w * 0.72, top - h * 0.5, z], [x, top - h * 0.5, z]], [0, 0, s]);
    poly(p, cloth, [[x, top - h * 0.5, z], [x + w * 0.72, top - h * 0.5, z], [x + w, top - h * 0.95, z], [x, top - h, z]], [0, 0, s]);
  }
}

/** A round lit window with a pale rim on a face. */
export function roundWindow(p: THREE.Object3D, x: number, y: number, z: number, r: number): void {
  disc(p, r + 0.11, CASTLE.trim(), x, y, z + 0.02, 8);
  disc(p, r, mat('orange', 1.2), x, y, z + 0.035, 8);
  plate(p, 0.05, r * 2, 'walnut', x, y - r, z + 0.05);
  plate(p, r * 2, 0.05, 'walnut', x, y - 0.025, z + 0.05);
}
