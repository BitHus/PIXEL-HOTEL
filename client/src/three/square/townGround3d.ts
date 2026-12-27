// VILLAGE IN NATURE, THE GROUND (owner 22 Dec: "not a paved square but a village inside nature": it was one flat orange tile field). One canvas
// texture (32 texels a cell) painted with the shared kit nature/groundPaint.ts: GRASS in soft patches everywhere, the data's streets as WINDING DIRT
// PATHS (stalls.json square.town.streets, smoothed), little trodden paths from every house door and stall front to the nearest street, the ROUND
// COBBLED PLAZA with a rim of big stones, loose cobbles where paths meet it, stone and plank bridge decks, a stone edge along the canal and a soft
// dark contact shadow under every house, stall, tree and prop. Midwinter: drifts on the grass, trodden earth on the paths. The ground MESH is the
// town's rectangle with the canal cut out (the water lies lower, townCanal3d.ts). 0 triangles, 0 draw calls more. Looks only, no rules.
import * as THREE from 'three';
import { fountainRect, isCanalWater, STALLS, stallCells, stallFrontCells, TOWN, type HouseFront, type PaletteName, type StallId, type TownBuilding, type TownGroundAt } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { between, COBBLE_GREY, COBBLE_WARM, cobble, paintCobbles, paintFoot, paintGrass, paintPaths, paintRingCobbles, paintSnow, paintSpot, windingLine, type G, type Line } from '../nature/groundPaint.ts';

const PX = 32;

/** What a cell of the data is painted as. Pure, for tests. */
export type GroundLook = 'grass' | 'path' | 'cobbles' | 'deck' | 'water';
export function groundLook(k: TownGroundAt): GroundLook {
  return k === 'water' ? 'water' : k === 'bridge' ? 'deck' : k === 'plaza' ? 'cobbles' : k === 'street' ? 'path' : 'grass';
}

const OUT: Record<HouseFront, readonly [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

/** The nearest point of the streets (as winding lines) to a point, and how far it is. */
function nearestStreet(x: number, y: number): { p: [number, number]; d: number } {
  let best: { p: [number, number]; d: number } = { p: [x, y], d: Infinity };
  for (const s of TOWN.streets)
    for (const q of windingLine(s.pts)) {
      const d = Math.hypot(q[0] - x, q[1] - y);
      if (d < best.d) best = { p: q, d };
    }
  return best;
}

/** The little trodden paths: from every house door and every stall front to the nearest street (none when it already stands on one). Pure. */
export function trodden(buildings: readonly TownBuilding[] = TOWN.buildings): { pts: Line; w: number }[] {
  const out: { pts: Line; w: number }[] = [];
  const join = (x: number, y: number, dx: number, dy: number, w: number): void => {
    const a: [number, number] = [x + dx * 1.1, y + dy * 1.1];
    const s = nearestStreet(a[0], a[1]);
    if (s.d > 9) return;
    const mid: [number, number] = [(a[0] + s.p[0]) / 2 + (s.p[1] - a[1]) * 0.12, (a[1] + s.p[1]) / 2 - (s.p[0] - a[0]) * 0.12];
    out.push({ pts: s.d < 0.7 ? [[x, y], a] : [[x, y], a, mid, s.p], w });
  };
  for (const b of buildings) {
    const [dx, dy] = OUT[b.front] ?? OUT.down;
    const tavern = b.typeId === 'town_tavern';
    join(b.col + b.w / 2 + (dx * b.w) / 2, b.row + b.d / 2 + (dy * b.d) / 2, dx, dy, tavern ? 2 : 1);
  }
  for (const s of STALLS) {
    const row = stallFrontCells(s);
    if (s.face === 'right' || inMarket(row[0]!.c + 0.5, row[0]!.r + 0.5) > 0.9) continue; // paved already
    const y = row[0]!.r + 0.55;
    const { c, w } = stallCells(s);
    out.push({ pts: [[c + 0.2, y], [c + w - 0.2, y]], w: 1.1 });
    join(row[0]!.c + 0.5, y - 0.6, 0, 1, 1);
  }
  return out;
}

/** TOWN MARKET 27 DEC: the heart of the market is paved in one piece from the quay to the rug of the greengrocer, so the stalls stand on ONE floor with
 * the plaza instead of each in its own patch of snow. Round patches (x, y, r in cells) that run into each other: no ring, no rectangle. */
const MARKET: readonly (readonly [number, number, number])[] = [
  [8.6, 24.8, 2.6], [11.5, 24.6, 3.6], [15, 25.2, 4.1], [18.5, 27, 4], [22.5, 27.6, 4.2], [26.5, 27, 4.1], [30, 26.4, 4], [32.4, 22.6, 3], [32, 19.4, 2.4], [16.6, 22.4, 2.6], [17.6, 23.6, 2.6],
];
/** How surely a spot is paved market (0 to 1, a loose edge about a cell wide). Pure. */
export function inMarket(x: number, y: number): number {
  let in_ = 0;
  for (const [cx, cy, r] of MARKET) in_ = Math.max(in_, r - Math.hypot(x - cx, y - cy));
  return Math.max(0, Math.min(1, in_ / 1.2));
}
function marketFloor(g: G): void {
  g.fillStyle = COBBLE_WARM.joint;
  for (const [x, y, r] of MARKET) {
    g.beginPath();
    g.arc(x * PX, y * PX, (r - 0.95) * PX, 0, Math.PI * 2);
    g.fill();
  }
  paintCobbles(g, [5, 16, 37, 33], PX, COBBLE_WARM, (x, y) => (isCanalWater(Math.floor(x), Math.floor(y)) ? 0 : inMarket(x, y) * 1.1), 0.42, 11);
}

/** The plaza: a dark bed, cobbles laid in circles, a rim of big pale stones, a ring of darker stones halfway, the fountain's apron. */
function plaza(g: G): void {
  const { col: x, row: y, r: R } = TOWN.plaza;
  const inner = 3.05;
  // Where paths come in, loose cobbles run out over the earth.
  const onPath = TOWN.streets.flatMap((s) => windingLine(s.pts).map((p) => ({ p, w: s.w })));
  paintCobbles(g, [x - R - 2.4, y - R - 2.4, x + R + 2.4, y + R + 2.4], PX, COBBLE_WARM, (cx, cy) => {
    const d = Math.hypot(cx - x, cy - y);
    if (d < R || d > R + 2.2) return 0;
    if (!onPath.some((q) => Math.hypot(q.p[0] - cx, q.p[1] - cy) < q.w / 2 + 0.1)) return 0;
    return 1 - (d - R) / 2.2;
  }, 0.4, 5);
  paintRingCobbles(g, x, y, inner, R - 0.35, PX, COBBLE_WARM, 0.42, 3);
  paintRingCobbles(g, x, y, 4.75, 5.25, PX, COBBLE_GREY, 0.5, 9);
  // The rim: one ring of big stones.
  g.fillStyle = COBBLE_WARM.joint;
  g.beginPath();
  g.arc(x * PX, y * PX, (R + 0.2) * PX, 0, Math.PI * 2);
  g.arc(x * PX, y * PX, (R - 0.4) * PX, 0, Math.PI * 2, true);
  g.fill();
  const n = Math.round((Math.PI * 2 * R) / 0.72);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    cobble(g, (x + Math.cos(a) * (R - 0.1)) * PX, (y + Math.sin(a) * (R - 0.1)) * PX, 0.35 * PX, 0.27 * PX, a + Math.PI / 2, between('silver', 'tan', 0.14 + hash2(i, 4, 4) * 0.16));
  }
  g.fillStyle = COBBLE_WARM.joint;
  g.beginPath();
  g.arc(x * PX, y * PX, inner * PX, 0, Math.PI * 2);
  g.fill();
}

/** Bridge decks: rounded stones on the stone bridge, planks across the walking way on the plank bridge. */
function decks(g: G): void {
  for (const b of TOWN.canal?.bridges ?? []) {
    if (b.kind === 'plank') {
      g.fillStyle = hex('walnut');
      g.fillRect(b.c * PX, b.r * PX, b.w * PX, b.h * PX);
      for (let i = 0; i < b.w * 4; i++) {
        g.fillStyle = between('oak', 'tan', hash2(i, 3, 81) * 0.7);
        g.fillRect((b.c + i / 4) * PX + 1, b.r * PX, PX / 4 - 2, b.h * PX);
      }
    } else {
      g.fillStyle = COBBLE_GREY.joint;
      g.fillRect(b.c * PX, b.r * PX, b.w * PX, b.h * PX);
      paintCobbles(g, [b.c + 0.2, b.r + 0.2, b.c + b.w, b.r + b.h], PX, COBBLE_GREY, () => 2, 0.42, 7);
    }
  }
}

/** The canal's edge: a row of flat stones on the land side, grass hanging over them. */
function quay(g: G, cols: number, rows: number, snow: boolean): void {
  const land = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && !isCanalWater(c, r);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!isCanalWater(c, r)) continue;
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (!land(c + dc, r + dr)) continue;
        for (let k = 0; k < 2; k++) {
          const u = k * 0.5 + 0.25;
          const x = dc ? c + (dc > 0 ? 1.17 : -0.17) : c + u;
          const y = dr ? r + (dr > 0 ? 1.17 : -0.17) : r + u;
          const tone = snow ? between('silver', 'steel', 0.15) : between('silver', 'tan', 0.15 + hash2(c * 2 + k, r + dc, 6) * 0.3);
          g.fillStyle = between('slate', 'walnut', 0.5, 0.8);
          g.fillRect((x - (dc ? 0.2 : 0.26)) * PX, (y - (dr ? 0.2 : 0.26)) * PX, (dc ? 0.4 : 0.52) * PX, (dr ? 0.4 : 0.52) * PX);
          cobble(g, x * PX, y * PX, (dc ? 0.17 : 0.24) * PX, (dr ? 0.17 : 0.24) * PX, 0, tone);
        }
      }
    }
}

/** A scatter of fallen leaves over the land cells (autumn). */
function scatter(g: G, cols: number, rows: number, colours: readonly PaletteName[]): void {
  for (let i = 0; i < cols * rows * 2; i++) {
    const [x, y] = [hash2(i, 3, 91) * cols, hash2(3, i, 92) * rows];
    if (isCanalWater(Math.floor(x), Math.floor(y))) continue;
    g.fillStyle = hex(colours[i % colours.length]!);
    g.fillRect(Math.floor(x * PX), Math.floor(y * PX), 4, i % 3 === 0 ? 2 : 4);
  }
}

export interface GroundDress {
  /** Midwinter: drifts over the grass. */
  snow?: boolean;
  /** Autumn: leaf colours scattered over the ground. */
  leaves?: readonly PaletteName[];
  /** W1b BIG WORLD (?world=big): more paths (the Tapstraat past your door and under the Tappoort). */
  paths?: readonly { pts: Line; w: number }[];
}

/** How deep the house of a stall is (cells). */
const STALL_HOUSES: Readonly<Partial<Record<StallId, number>>> = { square_anvil: 2.4, loose_thread: 2.6, plank_peg: 1.7 };
const NO_FOOT = new Set(['castle']);
const ROUND_FOOT: Readonly<Record<string, number>> = { oak: 1.05, birch: 0.8, apple: 0.85, pine: 0.9, bush: 0.6, rock: 0.6, stump: 0.45, barrels: 0.6, pots: 0.5, signpost: 0.35, shrub: 0.5, table: 0.55 };

/** The town's ground texture (cols x rows cells). */
export function townGroundTexture(cols: number, rows: number, dress: GroundDress = {}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cols * PX;
  canvas.height = rows * PX;
  const g = canvas.getContext('2d')!;
  const snow = dress.snow === true;
  paintGrass(g, cols, rows, PX, { snow });
  if (snow) paintSnow(g, cols, rows, PX, 0.95);
  paintPaths(g, [...TOWN.streets.map((s) => ({ pts: s.pts, w: s.w + 0.25 })), ...trodden(), ...(dress.paths ?? [])], PX, { snow });
  marketFloor(g);
  plaza(g);
  decks(g);
  quay(g, cols, rows, snow);
  if (dress.leaves && dress.leaves.length > 0) scatter(g, cols, rows, dress.leaves);
  // CONTACT SHADOWS: everything stands on the ground, not over it.
  for (const b of TOWN.buildings) paintFoot(g, b.col + 0.08, b.row + 0.08, b.w - 0.16, b.d - 0.16, PX, 0.6, 0.36);
  // The three houses among the stalls; open places are seen through, their things throw their own shadow.
  for (const s of STALLS) if (STALL_HOUSES[s.id]) paintFoot(g, s.cell.c + 0.12, s.cell.r + 0.12, stallCells(s).w - 0.24, STALL_HOUSES[s.id]!, PX, 0.5, 0.32);
  for (const p of TOWN.props) {
    if (NO_FOOT.has(p.kind) || p.kind === 'garden') continue;
    const [w, d] = [p.w ?? 1, p.d ?? 1];
    const round = ROUND_FOOT[p.kind];
    if (round) paintSpot(g, p.col + w / 2, p.row + d / 2, round, PX, 0.34);
    else paintFoot(g, p.col + 0.15, p.row + 0.15, w - 0.3, d - 0.3, PX, 0.3, 0.34);
  }
  const f = fountainRect();
  if (f) paintSpot(g, f.c + f.w / 2, f.r + f.h / 2, 3.7, PX, 0.4);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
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
