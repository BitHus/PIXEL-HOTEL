// TM6 TOWN CITY (docs/PLAN-TOWN-CITY.md 1): the town's GROUND. One canvas texture (16 texels a cell) paints what lies under every cell
// (shared townGround), and on top the ROUND PLAZA drawn as a true circle. The ground MESH is the town's rectangle with the canal cut out
// (the water lies lower, townCanal3d.ts), so the taps that hit it never land on water. Original code-drawn art, palette colours only.
// No rules here.
// OP-12 ONE CALM GROUND (owner 17 Dec: "different random stone patterns, it is not one whole"): ONE paving family for the whole town.
// Every cell is laid in the same running-bond stone (8 x 8 texels, half a stone offset each course), on ONE stone grid that runs on
// across cell and district edges, so the town reads as one floor. Two values only: the FIELD (every district: warm tan stones on oak
// joints) and the WALKS (streets, plaza rings, stone bridges: pale skin stones on tan joints), so the paths that lead to the doors,
// stalls and exits stand out by value alone, edged by one soft kerb (a pale kerbstone line and a soft shadow). No district patterns,
// no puddles, worn patches or pebbles; a tidy moss strip at the foot of every house and of the town wall (snow-white in midwinter).
// The district data (shared townGround) still exists for the town map; the 3D ground no longer paints it. Still one texture:
// 0 triangles, 0 draw calls.
import * as THREE from 'three';
import { isCanalWater, TOWN, townGround, type PaletteName, type TownGroundAt } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';

const PX = 16;
/** OP-12: one stone of the town paving, in texels (a cell holds 2 x 2), and the course offset of every other row. */
export const STONE = 8;
type G = CanvasRenderingContext2D;

/** OP-12: the two tones of the one paving: stones (most, then a rare second), the joint, the lit top edge. */
interface Tone {
  stone: PaletteName;
  alt: PaletteName;
  joint: PaletteName;
}
export const FIELD: Tone = { stone: 'tan', alt: 'oak', joint: 'oak' };
export const WALK: Tone = { stone: 'skin', alt: 'sand', joint: 'tan' };
/** OP-12: share of stones that take the second tone (low = calm). */
export const ALT_SHARE = 0.16;

/** OP-12 THE ONE PAVING: the cell's part of the town-wide running bond. A stone's joint is its left column and top row; its tone comes
 * from a hash of the stone's GLOBAL index, so a stone cut by a cell edge keeps one tone on both sides. */
function paving(g: G, c: number, r: number, t: Tone): void {
  const x0 = c * PX;
  const y0 = r * PX;
  g.fillStyle = hex(t.joint);
  g.fillRect(x0, y0, PX, PX);
  for (let row = 0; row < PX / STONE; row++) {
    const gy = y0 + row * STONE; // the course's top texel (global)
    const course = gy / STONE;
    const off = course % 2 ? STONE / 2 : 0;
    // Stones whose span touches this cell: global left edges off + k * STONE.
    const k0 = Math.floor((x0 - off) / STONE);
    const k1 = Math.floor((x0 + PX - 1 - off) / STONE);
    for (let k = k0; k <= k1; k++) {
      const sx = off + k * STONE;
      const tone = hash2(k, course, 17) < ALT_SHARE ? t.alt : t.stone;
      // The stone face: [sx + 1, sx + STONE) x [gy + 1, gy + STONE), clipped to the cell.
      const a = Math.max(x0, sx + 1);
      const b = Math.min(x0 + PX, sx + STONE);
      if (b <= a) continue;
      g.fillStyle = hex(tone);
      g.fillRect(a, gy + 1, b - a, STONE - 1);
      // Light from the top-left: a soft lit top row, a soft shade on the bottom row.
      g.fillStyle = 'rgba(255,246,224,0.16)';
      g.fillRect(a, gy + 1, b - a, 1);
      g.fillStyle = 'rgba(62,39,49,0.1)';
      g.fillRect(a, gy + STONE - 1, b - a, 1);
    }
  }
}

/** A bridge deck: stone bridges are walks (the same paving); plank bridges keep their planks across the walking direction. */
function deck(g: G, c: number, r: number): void {
  const b = TOWN.canal?.bridges.find((x) => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h);
  if (b?.kind !== 'plank') {
    paving(g, c, r, WALK);
    return;
  }
  const x0 = c * PX;
  const y0 = r * PX;
  g.fillStyle = hex('walnut');
  g.fillRect(x0, y0, PX, PX);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = hex(hash2(c * 4 + i, r, 81) < 0.3 ? 'tan' : 'oak');
    g.fillRect(x0 + i * 4, y0, 3, PX);
  }
}

/** OP-12: which tone a ground kind is laid in (walks = streets, plaza, bridges; field = every district). */
export const isWalk = (k: TownGroundAt): boolean => k === 'street' || k === 'plaza' || k === 'bridge';

/** The round plaza, drawn as a true circle over the cells: kerb, ring courses with radial joints, the fountain's apron. OP-12: the rings
 * use the walk tones (skin, sand) on tan joints, the same stones as the streets that lead into it. */
function plaza(g: G): void {
  const p = TOWN.plaza;
  const cx = p.col * PX;
  const cy = p.row * PX;
  const R = p.r * PX + 3;
  const disc = (r: number, fill: string): void => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  };
  disc(R + 2, 'rgba(62,39,49,0.22)'); // the same soft kerb shadow as the streets
  disc(R + 1, hex('cream')); // the kerbstone ring
  disc(R - 1, hex(WALK.joint));
  const course = STONE + 1;
  const tones: PaletteName[] = [WALK.stone, WALK.stone, WALK.alt];
  let ring = 0;
  // The paving stops at the fountain's apron (its plinth is 2.95 cells; the apron ring shows 0.4 round it).
  const inner = 3.35 * PX;
  for (let r = R - 2; r > inner; r -= course, ring++) {
    disc(r, hex(tones[ring % tones.length]!));
    // The joint ring below the course.
    g.beginPath();
    g.arc(cx, cy, r - course + 1, 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = hex(WALK.joint);
    g.stroke();
    // Radial joints: about one stone length apart, offset per ring (the same rhythm as the street stones).
    const n = Math.max(10, Math.round((2 * Math.PI * r) / (STONE + 2)));
    g.strokeStyle = 'rgba(194,133,105,0.85)';
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2) * 0.5) / n) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r - course + 1), cy + Math.sin(a) * (r - course + 1));
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.stroke();
    }
  }
  // The fountain's apron: one plain ring of pale sand with a thin gold edge (under the wide basin).
  disc(inner, hex('sand'));
  g.beginPath();
  g.arc(cx, cy, inner, 0, Math.PI * 2);
  g.lineWidth = 1;
  g.strokeStyle = hex('gold');
  g.stroke();
}

/** OP-12 KERBS: one soft edge where a walk meets the field (a pale kerbstone texel on the walk, a soft shadow on the field side), and a
 * pale coping with a dark lip where land meets the canal. */
function kerbs(g: G, cols: number, rows: number, kinds: readonly (readonly TownGroundAt[])[]): void {
  const at = (c: number, r: number): TownGroundAt | null => (c < 0 || r < 0 || c >= cols || r >= rows ? null : kinds[r]![c]!);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = kinds[r]![c]!;
      if (k === 'water') continue;
      const x0 = c * PX;
      const y0 = r * PX;
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        const n = at(c + dc, r + dr);
        if (n === null) continue;
        // The edge texel row / column of this cell on that side, and the one inside it.
        const edge = (d: number, fill: string): void => {
          g.fillStyle = fill;
          if (dc !== 0) g.fillRect(dc > 0 ? x0 + PX - 1 - d : x0 + d, y0, 1, PX);
          else g.fillRect(x0, dr > 0 ? y0 + PX - 1 - d : y0 + d, PX, 1);
        };
        if (n === 'water') {
          edge(3, hex('skin'));
          edge(2, hex('cream'));
          edge(1, hex('cream'));
          edge(0, hex('walnut'));
        } else if (isWalk(k) && k !== 'plaza' && !isWalk(n)) {
          edge(0, hex('cream')); // the kerbstone
        } else if (!isWalk(k) && isWalk(n) && n !== 'plaza') {
          edge(0, 'rgba(62,39,49,0.22)'); // its soft shadow on the field
        }
      }
    }
}

/** OP-12 MOSS: a tidy strip of moss at the foot of every house and of the town wall (snow in midwinter): 2 texels, a few 1-texel tufts
 * stepping out of it. Walks stay clean (they are the walk lanes). */
function moss(g: G, cols: number, rows: number, kinds: readonly (readonly TownGroundAt[])[], snow: boolean): void {
  const house = new Set<string>();
  for (const b of TOWN.buildings) for (let r = b.row; r < b.row + b.d; r++) for (let c = b.col; c < b.col + b.w; c++) house.add(`${c},${r}`);
  const wall = (c: number, r: number): boolean => c < 0 || r < 0 || c >= cols || r >= rows || house.has(`${c},${r}`);
  const [base, tuft] = snow ? (['rgba(255,255,255,0.5)', hex('white')] as const) : ([hex('forest'), hex('green')] as const);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = kinds[r]![c]!;
      if (k === 'water' || isWalk(k) || house.has(`${c},${r}`)) continue;
      const x0 = c * PX;
      const y0 = r * PX;
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (!wall(c + dc, r + dr)) continue;
        g.fillStyle = base;
        if (dr !== 0) g.fillRect(x0, dr < 0 ? y0 : y0 + PX - 2, PX, 2);
        else g.fillRect(dc < 0 ? x0 : x0 + PX - 2, y0, 2, PX);
        g.fillStyle = tuft;
        for (let i = 0; i < 3; i++) {
          const u = Math.floor(hash2(c * 3 + i, r * 5 + dc + dr * 2, 61) * (PX - 1));
          if (dr !== 0) g.fillRect(x0 + u, dr < 0 ? y0 + 2 : y0 + PX - 3, 2, 1);
          else g.fillRect(dc < 0 ? x0 + 2 : x0 + PX - 3, y0 + u, 1, 2);
        }
      }
    }
}

/** A scatter of small marks over the land cells (autumn leaves; docs/PLAN-TOWN-CITY.md 8; the midwinter snow flecks). */
function scatter(g: G, cols: number, rows: number, colours: readonly PaletteName[]): void {
  for (let i = 0; i < cols * rows * 2; i++) {
    const x = Math.floor(hash2(i, 3, 91) * cols * PX);
    const y = Math.floor(hash2(3, i, 92) * rows * PX);
    if (isCanalWater(Math.floor(x / PX), Math.floor(y / PX))) continue;
    g.fillStyle = hex(colours[i % colours.length]!);
    g.fillRect(x, y, 2, i % 3 === 0 ? 1 : 2);
  }
}

export interface GroundDress {
  /** Midwinter: a thin dusting of snow over the stones, snow on the moss strips. */
  snow?: boolean;
  /** Autumn: leaf colours scattered over the ground. */
  leaves?: readonly PaletteName[];
  /** W1b BIG WORLD (?world=big): extra street cells ('c,r', the Tapstraat past your door and under the Tappoort). */
  streets?: ReadonlySet<string>;
}

/** OP-12: the tone a cell is laid in, or null (water, plank bridge: their own look). Pure, for tests. */
export function groundTone(k: TownGroundAt): Tone | null {
  if (k === 'water') return null;
  return isWalk(k) ? WALK : FIELD;
}

/** The town's ground texture (cols x rows cells). */
export function townGroundTexture(cols: number, rows: number, dress: GroundDress = {}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cols * PX;
  canvas.height = rows * PX;
  const g = canvas.getContext('2d')!;
  g.fillStyle = hex(FIELD.stone);
  g.fillRect(0, 0, canvas.width, canvas.height);
  const kinds: TownGroundAt[][] = [];
  for (let r = 0; r < rows; r++) {
    kinds.push([]);
    for (let c = 0; c < cols; c++) {
      const k: TownGroundAt = dress.streets?.has(`${c},${r}`) ? 'street' : townGround(c, r);
      kinds[r]!.push(k);
      if (k === 'water') {
        g.fillStyle = hex('navy');
        g.fillRect(c * PX, r * PX, PX, PX);
      } else if (k === 'bridge') deck(g, c, r);
      else paving(g, c, r, groundTone(k)!);
    }
  }
  kerbs(g, cols, rows, kinds);
  plaza(g);
  moss(g, cols, rows, kinds, dress.snow === true);
  if (dress.leaves && dress.leaves.length > 0) scatter(g, cols, rows, dress.leaves);
  if (dress.snow) {
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(0, 0, canvas.width, canvas.height);
    scatter(g, cols, rows, ['white', 'white', 'silver']);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** The ground's geometry: the town's rectangle as flat quads with the cells of `hole` left out (the canal). UV = the texture above. */
export function townGroundGeometry(cols: number, rows: number, hole: (c: number, r: number) => boolean): THREE.BufferGeometry {
  // Runs along each row, then equal runs of neighbouring rows merge into one quad.
  const quads: { c: number; r: number; w: number; h: number }[] = [];
  const open = new Map<string, { c: number; r: number; w: number; h: number }>();
  for (let r = 0; r < rows; r++) {
    const now = new Map<string, { c: number; r: number; w: number; h: number }>();
    let start = -1;
    for (let c = 0; c <= cols; c++) {
      const solid = c < cols && !hole(c, r);
      if (solid && start < 0) start = c;
      else if (!solid && start >= 0) {
        const key = `${start}:${c - start}`;
        const up = open.get(key);
        if (up) {
          up.h++;
          now.set(key, up);
        } else {
          const q = { c: start, r, w: c - start, h: 1 };
          quads.push(q);
          now.set(key, q);
        }
        start = -1;
      }
    }
    open.clear();
    for (const [k, q] of now) open.set(k, q);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const v = (x: number, z: number): void => {
    pos.push(x, 0, z);
    nor.push(0, 1, 0);
    uv.push(x / cols, 1 - z / rows);
  };
  for (const q of quads) {
    const [x0, x1, z0, z1] = [q.c, q.c + q.w, q.r, q.r + q.h];
    v(x0, z0); v(x0, z1); v(x1, z1);
    v(x0, z0); v(x1, z1); v(x1, z0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}
