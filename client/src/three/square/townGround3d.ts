// TM6 TOWN CITY (docs/PLAN-TOWN-CITY.md 1): the town's GROUND. One canvas texture (16 texels a cell) paints what lies under every cell
// (shared townGround): grey cobbles in the market quarter, warm flagstones on the bent streets, dark square setts in the craft lane, big
// pale slabs on the canal quay, packed earth with straw in the gate yard, herringbone brick in Dyers' row, plank or stone bridge decks,
// and on top the ROUND PLAZA drawn as a true circle: a kerb ring, ring courses with radial joints, two darker bands and a sunburst round
// the fountain. The ground MESH is the town's rectangle with the canal cut out (the water lies lower, townCanal3d.ts), so the taps that
// hit it never land on water. Original code-drawn art, palette colours only. No rules here.
// SQ6 GROUND (docs/PLAN-SQUARE-POLISH.md SQ6): every district keeps its PATTERN but the stones share TWO values of one warm stone: LIGHT
// (cream / skin: streets, plaza, quay, bridges) and MID (tan with oak / clay: market cobbles, craft setts, Dyers' brick, the gate yard);
// no cool steel cobbles (the blue sparkle), joints are warm and soft (no slate / ink grout), and where two districts meet a soft 1-cell
// blend washes one into the other instead of a hard cell step. Still one texture: 0 triangles, 0 draw calls.
import * as THREE from 'three';
import { isCanalWater, TOWN, townGround, type PaletteName, type TownGroundAt } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';

const PX = 16;
type G = CanvasRenderingContext2D;

const pick = <T,>(list: readonly T[], k: number): T => list[Math.min(list.length - 1, Math.floor(k * list.length))]!;
const light = (g: G, x: number, y: number, w: number, h: number): void => {
  // SQ6: soft joints (was 0.2 cream over 0.2 ink: the high-contrast edges made the sparkle).
  g.fillStyle = 'rgba(255,246,224,0.1)';
  g.fillRect(x, y, w, 1);
  g.fillStyle = 'rgba(62,39,49,0.12)';
  g.fillRect(x, y + h - 1, w, 1);
};

/** Cobbles: four rounded stones a cell. SQ6: MID value, warm tan on oak joints, now and then an oak or a grey one (was cool steel / silver
 * on slate: the blue sparkle). */
function cobble(g: G, c: number, r: number, x0: number, y0: number): void {
  g.fillStyle = hex('oak');
  g.fillRect(x0, y0, PX, PX);
  // Tan and steel share one value (only the hue differs), so the mix reads as old mixed stone without the sparkle.
  const cool = [hex('tan'), hex('steel'), hex('tan'), hex('steel')] as const;
  const warm = [hex('oak'), hex('sand'), hex('oak')] as const;
  for (let i = 0; i < 4; i++) {
    const sx = x0 + (i % 2) * 8 + (r % 2 ? 2 : 0) * (i % 2 ? -1 : 1);
    const sy = y0 + Math.floor(i / 2) * 8;
    const k = hash2(c * 4 + i, r, 11);
    const w = 6 + Math.floor(hash2(c, r + i, 13) * 2);
    const h = 6 + Math.floor(hash2(c + i, r, 14) * 2);
    g.fillStyle = k > 0.86 ? pick(warm, hash2(c, r * 4 + i, 12)) : cool[Math.floor(k * 4) % 4]!;
    g.fillRect(sx + 1, sy + 1, w - 1, h - 1);
    g.fillRect(sx + 2, sy, w - 3, 1);
    g.fillRect(sx, sy + 2, 1, h - 3);
    light(g, sx + 2, sy + 1, w - 4, h - 1);
  }
}

/** Street flagstones: two big warm slabs a cell, offset each row. */
function flags(g: G, c: number, r: number, x0: number, y0: number): void {
  g.fillStyle = hex('tan');
  g.fillRect(x0, y0, PX, PX);
  const off = r % 2 ? 4 : 0;
  for (const sx of [0, 8]) {
    const x = x0 + ((sx + off) % 16);
    const w = Math.min(7, x0 + 16 - x - 1);
    g.fillStyle = pick([hex('skin'), hex('cream'), hex('skin')], hash2(c * 2 + sx, r, 31));
    g.fillRect(x + 1, y0 + 1, w, 14);
    light(g, x + 1, y0 + 1, w, 14);
  }
  if (off) {
    g.fillStyle = hex('skin');
    g.fillRect(x0, y0 + 1, 3, 14);
  }
}

/** Craft lane setts: sixteen small dark squares a cell with a few wood chips. */
function setts(g: G, c: number, r: number, x0: number, y0: number): void {
  // SQ6: MID value on warm walnut joints (was slate setts on ink).
  g.fillStyle = hex('walnut');
  g.fillRect(x0, y0, PX, PX);
  for (let i = 0; i < 16; i++) {
    const k = hash2(c * 4 + (i % 4), r * 4 + Math.floor(i / 4), 41);
    g.fillStyle = k > 0.93 ? hex('sand') : pick([hex('tan'), hex('tan'), hex('steel'), hex('oak')], k);
    g.fillRect(x0 + (i % 4) * 4, y0 + Math.floor(i / 4) * 4, 3, 3);
  }
  if (hash2(c, r, 42) > 0.7) {
    g.fillStyle = hex('sand');
    g.fillRect(x0 + 2 + Math.floor(hash2(c, r, 43) * 10), y0 + 3 + Math.floor(hash2(r, c, 44) * 9), 3, 1);
  }
}

/** Quay slabs: one big pale slab a cell, now and then split in two, a dark joint. */
function quay(g: G, c: number, r: number, x0: number, y0: number): void {
  // SQ6: LIGHT value (cream / skin slabs on tan joints; was silver / white on slate).
  g.fillStyle = hex('tan');
  g.fillRect(x0, y0, PX, PX);
  const k = hash2(c, r, 51);
  const tone = pick([hex('cream'), hex('cream'), hex('skin'), hex('cream')], hash2(r, c, 52));
  g.fillStyle = tone;
  if (k > 0.7) {
    g.fillRect(x0 + 1, y0 + 1, 15, 6);
    g.fillRect(x0 + 1, y0 + 9, 15, 6);
    light(g, x0 + 1, y0 + 1, 15, 6);
    light(g, x0 + 1, y0 + 9, 15, 6);
  } else {
    g.fillRect(x0 + 1, y0 + 1, 15, 14);
    light(g, x0 + 1, y0 + 1, 15, 14);
  }
}

/** Gate yard: packed earth, straw flecks, a pebble. */
function straw(g: G, c: number, r: number, x0: number, y0: number): void {
  g.fillStyle = pick([hex('tan'), hex('tan'), hex('sand')], hash2(c >> 1, r >> 1, 61));
  g.fillRect(x0, y0, PX, PX);
  for (let i = 0; i < 5; i++) {
    const x = x0 + Math.floor(hash2(c * 5 + i, r, 62) * 13);
    const y = y0 + Math.floor(hash2(c, r * 5 + i, 63) * 14);
    g.fillStyle = i % 3 === 0 ? hex('gold') : hex('butter');
    if (hash2(i, c + r, 64) > 0.5) g.fillRect(x, y, 3, 1);
    else g.fillRect(x, y, 1, 2);
  }
  if (hash2(c, r, 65) > 0.8) {
    g.fillStyle = hex('clay');
    g.fillRect(x0 + 5, y0 + 9, 2, 2);
  }
}

/** Dyers' row: herringbone brick. */
function brick(g: G, c: number, r: number, x0: number, y0: number): void {
  // SQ6: MID value (clay and tan on oak joints; rust and walnut were a value step darker).
  g.fillStyle = hex('oak');
  g.fillRect(x0, y0, PX, PX);
  const tones = [hex('clay'), hex('tan'), hex('clay'), hex('tan')] as const;
  for (let by = 0; by < 2; by++)
    for (let bx = 0; bx < 2; bx++) {
      const x = x0 + bx * 8;
      const y = y0 + by * 8;
      const across = (bx + by) % 2 === 0;
      for (let i = 0; i < 2; i++) {
        g.fillStyle = pick(tones, hash2(c * 4 + bx * 2 + i, r * 4 + by, 71));
        if (across) g.fillRect(x, y + i * 4, 7, 3);
        else g.fillRect(x + i * 4, y, 3, 7);
      }
    }
}

/** A bridge deck: stone slabs, or planks across the walking direction. */
function deck(g: G, c: number, r: number, x0: number, y0: number): void {
  const b = TOWN.canal?.bridges.find((x) => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h);
  if (b?.kind === 'plank') {
    g.fillStyle = hex('outline');
    g.fillRect(x0, y0, PX, PX);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = pick([hex('oak'), hex('tan'), hex('oak')], hash2(c * 4 + i, r, 81));
      g.fillRect(x0 + i * 4, y0, 3, PX);
    }
    return;
  }
  g.fillStyle = hex('tan');
  g.fillRect(x0, y0, PX, PX);
  for (let i = 0; i < 2; i++) {
    g.fillStyle = pick([hex('cream'), hex('skin'), hex('cream')], hash2(c, r * 2 + i, 82));
    g.fillRect(x0 + 1, y0 + i * 8 + 1, 15, 7);
    light(g, x0 + 1, y0 + i * 8 + 1, 15, 7);
  }
}

/** SQ6: the base tone of each district (what its neighbour's soft edge washes toward). */
const BASE: Partial<Record<TownGroundAt, PaletteName>> = { cobble: 'tan', setts: 'oak', quay: 'cream', straw: 'sand', brick: 'clay' };
/** SQ6: how far (texels of 16) and how strongly a district's tone washes over its neighbour's edge. */
export const BLEND_TEXELS = 8;
export const BLEND_ALPHA = 0.5;

/** SQ6 SOFT DISTRICT EDGES: where two districts meet (streets, plaza, bridges and water keep their clean edges), each side gets a short
 * gradient of the other's tone, so the seam is a soft blend instead of a hard cell step. */
function blendDistricts(g: G, cols: number, rows: number, kinds: readonly (readonly TownGroundAt[])[]): void {
  const at = (c: number, r: number): TownGroundAt | null => (c < 0 || r < 0 || c >= cols || r >= rows ? null : kinds[r]![c]!);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = kinds[r]![c]!;
      if (!BASE[k]) continue;
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        const n = at(c + dc, r + dr);
        const tone = n && n !== k ? BASE[n] : undefined;
        if (!tone) continue;
        const x0 = c * PX;
        const y0 = r * PX;
        // The gradient runs from the shared edge into this cell.
        const ex = dc > 0 ? x0 + PX : x0;
        const ey = dr > 0 ? y0 + PX : y0;
        const gr = g.createLinearGradient(ex, ey, ex - dc * BLEND_TEXELS, ey - dr * BLEND_TEXELS);
        const rgb = hex(tone);
        const n16 = Number.parseInt(rgb.slice(1), 16);
        const rgba = (a: number): string => `rgba(${(n16 >> 16) & 255},${(n16 >> 8) & 255},${n16 & 255},${a})`;
        gr.addColorStop(0, rgba(BLEND_ALPHA));
        gr.addColorStop(1, rgba(0));
        g.fillStyle = gr;
        if (dc !== 0) g.fillRect(dc > 0 ? x0 + PX - BLEND_TEXELS : x0, y0, BLEND_TEXELS, PX);
        else g.fillRect(x0, dr > 0 ? y0 + PX - BLEND_TEXELS : y0, PX, BLEND_TEXELS);
      }
    }
}

const PAINT: Record<Exclude<TownGroundAt, 'water' | 'plaza'>, (g: G, c: number, r: number, x0: number, y0: number) => void> = {
  cobble, street: flags, setts, quay, straw, brick, bridge: deck,
};

/** The round plaza, drawn as a true circle over the cells: kerb, ring courses with radial joints, two dark bands, a sunburst. */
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
  disc(R + 2, hex('oak')); // SQ6: a warm kerb (was slate + silver: a white ring at night)
  disc(R, hex('skin')); // the kerb ring
  disc(R - 4, hex('tan'));
  // Ring courses from the kerb in; joints are short radial strokes, offset per ring. SQ1 PLAZA DRESS (calmer ground): TWO close stone
  // values (cream and skin) instead of five with dark bands, and soft joints: the plaza reads as one calm place round the fountain.
  const course = 9;
  const tones: PaletteName[] = ['skin', 'cream'];
  let ring = 0;
  // The paving stops at the fountain's apron (its plinth is 2.95 cells; the apron ring shows 0.4 round it).
  const inner = 3.35 * PX;
  for (let r = R - 5; r > inner; r -= course, ring++) {
    disc(r, hex(tones[ring % tones.length]!));
    // The lit upper-left edge and the mortar ring.
    g.beginPath();
    g.arc(cx, cy, r - course + 1, 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(62,39,49,0.3)';
    g.stroke();
    const n = Math.max(10, Math.round((2 * Math.PI * r) / 13));
    g.strokeStyle = 'rgba(62,39,49,0.2)';
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2) * 0.5) / n) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r - course + 1), cy + Math.sin(a) * (r - course + 1));
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.stroke();
    }
  }
  // SQ1: the fountain's APRON (was a 16-wedge sunburst, now under the wide basin): one plain ring of pale sand with a thin gold edge.
  disc(inner, hex('sand'));
  g.beginPath();
  g.arc(cx, cy, inner, 0, Math.PI * 2);
  g.lineWidth = 1;
  g.strokeStyle = hex('gold');
  g.stroke();
}

/** Owner 4 Dec (bare ground): life in the paving itself, drawn into the one ground texture (no triangles): grass and moss at the foot
 * of every house and of the town wall, a few puddles of wet stone, pebbles and straw flecks, worn dark patches. Streets and the plaza
 * stay clean (they are the walk lanes). */
function groundLife(g: G, cols: number, rows: number, kinds: readonly (readonly TownGroundAt[])[], snow: boolean): void {
  const house = new Set<string>();
  for (const b of TOWN.buildings) for (let r = b.row; r < b.row + b.d; r++) for (let c = b.col; c < b.col + b.w; c++) house.add(`${c},${r}`);
  const wall = (c: number, r: number): boolean => c < 0 || r < 0 || c >= cols || r >= rows || house.has(`${c},${r}`);
  const greens: PaletteName[] = snow ? ['white', 'silver', 'white'] : ['forest', 'green', 'lime', 'forest'];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = kinds[r]![c]!;
      if (k === 'water' || k === 'street' || k === 'plaza' || k === 'bridge' || house.has(`${c},${r}`)) continue;
      const x0 = c * PX;
      const y0 = r * PX;
      // Tufts along an edge that touches a house or the town wall.
      const edges: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      edges.forEach(([dc, dr], e) => {
        if (!wall(c + dc, r + dr)) return;
        for (let i = 0; i < 7; i++) {
          const u = Math.floor(hash2(c * 7 + i, r * 5 + e, 61) * PX);
          const deep = 1 + Math.floor(hash2(r * 3 + i, c + e, 62) * 3);
          g.fillStyle = hex(greens[(c + r + i) % greens.length]!);
          if (dr !== 0) g.fillRect(x0 + u, dr < 0 ? y0 : y0 + PX - deep, 1 + (i % 2), deep);
          else g.fillRect(dc < 0 ? x0 : x0 + PX - deep, y0 + u, deep, 1 + (i % 2));
        }
      });
      const h = hash2(c, r, 63);
      if (h < 0.07) {
        // A puddle: wet dark stone with a pale glint (ice in the snow).
        const px = x0 + 3 + Math.floor(hash2(r, c, 64) * 5);
        const py = y0 + 4 + Math.floor(hash2(c, r, 65) * 5);
        g.fillStyle = hex(snow ? 'silver' : 'dusk');
        g.fillRect(px, py + 1, 8, 3);
        g.fillRect(px + 1, py, 6, 5);
        g.fillStyle = hex(snow ? 'white' : 'steel');
        g.fillRect(px + 2, py + 1, 3, 1);
      } else if (h < 0.2) {
        // A worn patch: a few darker setts.
        g.fillStyle = 'rgba(62,39,49,0.14)';
        g.fillRect(x0 + 2 + Math.floor(h * 40), y0 + 3, 7, 6);
      } else if (h < 0.5) {
        // Pebbles and flecks of straw.
        for (let i = 0; i < 3; i++) {
          g.fillStyle = hex(i === 0 ? 'silver' : k === 'straw' ? 'butter' : i === 1 ? 'tan' : 'slate');
          g.fillRect(x0 + Math.floor(hash2(c + i, r, 66) * (PX - 2)), y0 + Math.floor(hash2(r + i, c, 67) * (PX - 2)), 2, 1);
        }
      }
    }
}

/** A scatter of small marks over the land cells (autumn leaves; docs/PLAN-TOWN-CITY.md 8). */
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
  /** Midwinter: a thin dusting of snow in the joints and along the kerbs. */
  snow?: boolean;
  /** Autumn: leaf colours scattered over the ground. */
  leaves?: readonly PaletteName[];
}

/** The town's ground texture (cols x rows cells). */
export function townGroundTexture(cols: number, rows: number, dress: GroundDress = {}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cols * PX;
  canvas.height = rows * PX;
  const g = canvas.getContext('2d')!;
  g.fillStyle = hex('tan');
  g.fillRect(0, 0, canvas.width, canvas.height);
  const kinds: TownGroundAt[][] = [];
  for (let r = 0; r < rows; r++) {
    kinds.push([]);
    for (let c = 0; c < cols; c++) {
      const k = townGround(c, r);
      kinds[r]!.push(k);
      if (k === 'water') {
        g.fillStyle = hex('navy');
        g.fillRect(c * PX, r * PX, PX, PX);
      } else if (k !== 'plaza') PAINT[k](g, c, r, c * PX, r * PX);
      else cobble(g, c, r, c * PX, r * PX);
    }
  }
  blendDistricts(g, cols, rows, kinds);
  // Kerbs: a street's edge against unpaved ground gets a dark line; land beside the water a pale coping with a dark lip.
  const at = (c: number, r: number): TownGroundAt | null => (c < 0 || r < 0 || c >= cols || r >= rows ? null : kinds[r]![c]!);
  const paved = (k: TownGroundAt | null): boolean => k === 'street' || k === 'plaza' || k === 'bridge';
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = kinds[r]![c]!;
      if (k === 'water') continue;
      const x0 = c * PX;
      const y0 = r * PX;
      const sides: [number, number, number, number, number, number][] = [[0, -1, x0, y0, PX, 1], [0, 1, x0, y0 + PX - 1, PX, 1], [-1, 0, x0, y0, 1, PX], [1, 0, x0 + PX - 1, y0, 1, PX]];
      for (const [dc, dr, x, y, w, h] of sides) {
        const n = at(c + dc, r + dr);
        if (n === 'water') {
          g.fillStyle = hex('white');
          g.fillRect(dc > 0 ? x - 3 : x, dr > 0 ? y - 3 : y, w === 1 ? 4 : w, h === 1 ? 4 : h);
          g.fillStyle = hex('slate');
          g.fillRect(x, y, w, h);
        } else if (k === 'street' && n !== null && !paved(n)) {
          g.fillStyle = 'rgba(62,39,49,0.32)'; // SQ6: a soft warm kerb (was 0.55 ink)
          g.fillRect(x, y, w, h);
        }
      }
    }
  plaza(g);
  groundLife(g, cols, rows, kinds, dress.snow === true);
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
