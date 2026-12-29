// VILLAGE IN NATURE, THE GROUND (owner 22 Dec: "not a paved square but a village inside nature": it was one flat orange tile field). One canvas
// texture (32 texels a cell) painted with the shared kit nature/groundPaint.ts: GRASS in soft patches everywhere, the data's streets as WINDING DIRT
// PATHS (stalls.json square.town.streets, smoothed; 27 DEC: the five main ways are laid with flat stones, FLAGGED), little trodden paths from every house door and stall front to the nearest street, the ROUND
// COBBLED PLAZA with a kerb that grass or snow grows over, a floor of its own under some stalls (stallFloors.ts), stone and plank bridge decks, a stone edge along the canal and a soft
// dark contact shadow under every house, stall, tree and prop. Midwinter: drifts on the grass, trodden earth on the paths. The ground MESH is the
// town's rectangle with the canal cut out (the water lies lower, townCanal3d.ts). 0 triangles, 0 draw calls more. Looks only, no rules.
import * as THREE from 'three';
import { fountainRect, isCanalWater, SQUARE_HOTEL_DOOR, STALL_D, STALL_W, STALLS, TOWN, type HouseFront, type PaletteName, type TownBuilding, type TownGroundAt } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { between, blob, COBBLE_GREY, cobble, paintCobbles, paintFlags, paintFoot, paintGrass, paintPaths, paintSnow, paintSpot, pavingStone, tuft, windingLine, type G, type Line } from '../nature/groundPaint.ts';
import { stallFloors } from './stallFloors.ts';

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
    const y = s.cell.r + STALL_D + 0.55;
    out.push({ pts: [[s.cell.c + 0.2, y], [s.cell.c + STALL_W - 0.2, y]], w: 1.1 });
    join(s.cell.c + STALL_W / 2, y - 0.6, 0, 1, 1);
  }
  return out;
}

/** The ways you walk most, laid with flat stones: from the plaza to the castle gate, the south arch, the bridge, the east road and your tavern. The other
 * streets stay trodden earth. */
export const FLAGGED: ReadonlySet<string> = new Set(['castle_walk', 'gate_street', 'bridge_street', 'fair_road', 'tap_lane']);

/** THE FORECOURT (29 Dec): one strip of flat stones along the castle, from the hotel's corner past the right gate tower, so no grass shows between the
 * paving, the door steps and the towers' feet. It follows the gate and the hotel door of the data. */
export const FORECOURT: { pts: Line; w: number } = {
  pts: [[SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2 - 2.7, 0.25], [(TOWN.exits.find((e) => e.id === 'north')?.col ?? 24) + 3.7, 0.25]],
  w: 1.9,
};

/** How far a point is from a line, in cells. */
function lineDist(line: Line, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i]!, line[i + 1]!];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
}

/** Flat stones over the earth of the main ways, thinning out to loose ones at the sides. */
function flagWays(g: G, ways: readonly { pts: Line; w: number }[], snow: boolean): void {
  const stones = [0.42, 0.58, 0.7, 0.52, 0.62].map((t, i) => flag(t - (snow ? 0.06 : 0.2), (snow ? 0.16 : 0.21) + (i % 3) * 0.04));
  const { col, row, r: R } = TOWN.plaza;
  const lines = ways.map((w) => ({ line: windingLine(w.pts), half: w.w / 2 }));
  for (const [i, { line, half }] of lines.entries()) {
    const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
    const m = half + 1;
    // One comb for all ways (the box snaps to it), so crossing ways share their stones.
    const box = [Math.floor((Math.min(...xs) - m) / 8) * 8, Math.floor((Math.min(...ys) - m) / 5.92) * 5.92, Math.max(...xs) + m, Math.max(...ys) + m] as const;
    paintFlags(g, box, PX, stones, (x, y) => {
      if (Math.hypot(x - col, y - row) < R + 0.35) return 0;
      const d = lineDist(line, x, y) - half;
      if (d >= 0.3) return 0;
      // Lay each stone once, with a solid crossing even where one lane's fringe
      // meets another lane's centre.
      for (let j = 0; j < lines.length; j++) {
        if (j === i) continue;
        const other = lines[j]!;
        const distance = lineDist(other.line, x, y) - other.half;
        if (distance < d || (distance === d && j < i)) return 0;
      }
      return d < -0.12 ? 2 : 0.45;
    }, 0.8, 5);
  }
}
/** Grey flat stone, lighter with `t`, warmer with `warm` (a little cream, so it is neither pink nor blue beside grass and snow). */
function flag(t: number, warm = 0.24): string {
  const n = (k: PaletteName): number[] => [1, 3, 5].map((i) => parseInt(hex(k).slice(i, i + 2), 16));
  const [a, b, c] = [n('steel'), n('silver'), n('cream')];
  const v = a.map((x, i) => (x + (b[i]! - x) * t) * (1 - warm) + c[i]! * warm);
  const mean = (v[0]! + v[1]! + v[2]!) / 3;
  return `rgb(${v.map((x) => Math.round(x + (mean - x) * 0.35 - 6)).join(',')})`;
}
/** The plaza's cobbles: the same grey stone as the ways, a step darker. */
const PLAZA_STONES = [-0.02, 0.14, 0.28, 0.06, 0.2].map((t, i) => flag(t, 0.22 + (i % 3) * 0.05));
const PLAZA_RING = [0, 0.08].map((t) => flag(t - 0.5, 0.26));

/** Flat stepping stones along the little path to a house door. */
function stepStones(g: G, line: Line, snow: boolean, seed: number): void {
  let run = 0.35;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i]!, line[i + 1]!];
    const len = Math.hypot(bx - ax, by - ay);
    for (; run < len; run += 0.62) {
      const [x, y] = [ax + ((bx - ax) * run) / len, ay + ((by - ay) * run) / len];
      const side = (hash2(Math.round(x * 9), Math.round(y * 9), seed) - 0.5) * 0.34;
      cobble(g, (x - ((by - ay) / len) * side) * PX, (y + ((bx - ax) / len) * side) * PX, 0.27 * PX, 0.21 * PX, side * 3, flag(0.5, snow ? 0.14 : 0.24));
    }
    run -= len;
  }
}

/** The plaza: cobbles laid in circles round the fountain, a ring of darker stones halfway, a kerb of flat stones that grass or snow grows over. */
function plaza(g: G, snow: boolean): void {
  const { col: x, row: y, r: R } = TOWN.plaza;
  const inner = 3.05;
  const ways = TOWN.streets.map((s) => ({ line: windingLine(s.pts), half: s.w / 2 }));
  const onWay = (px: number, py: number, m: number): boolean => ways.some((w) => lineDist(w.line, px, py) < w.half + m);
  const bed = flag(snow ? -0.55 : -0.75, 0.24);
  g.fillStyle = bed;
  g.beginPath();
  g.arc(x * PX, y * PX, (R + 0.14) * PX, 0, Math.PI * 2);
  g.fill();
  // Taper the ends to the fountain. Neighbours share the same slightly uneven joint,
  // and the dark band fits its own course instead of covering two cut rows.
  const kerb = [0.45, 0.58, 0.65].map((t) => flag(t, snow ? 0.14 : 0.22));
  const radii = [inner, 3.6, 4.2, 4.75, 5.25, 5.72, 6.18, R - 0.35, R + 0.14];
  for (let row = 0; row + 1 < radii.length; row++) {
    const lo = radii[row]!;
    const hi = radii[row + 1]!;
    const r = (lo + hi) / 2;
    const stones = row === 3 ? PLAZA_RING : row === radii.length - 2 ? kerb : PLAZA_STONES;
    const n = Math.round((Math.PI * 2 * r) / (stones === kerb ? 0.82 : 0.68));
    const angle = (i: number): number => ((i + (row % 2) * 0.5 + (hash2(i % n, row, 12) - 0.5) * 0.24) / n) * Math.PI * 2;
    const at = (a: number, d: number): [number, number] => [x + Math.cos(a) * d, y + Math.sin(a) * d];
    for (let i = 0; i < n; i++) {
      const a = angle(i);
      const b = angle(i + 1);
      const [cx, cy] = at((a + b) / 2, r);
      const tone = stones[Math.floor(hash2(i, row, 13) * stones.length)]!;
      pavingStone(g, [at(a, lo), at(a, hi), at(b, hi), at(b, lo)], cx, cy, PX, tone, hash2(i, row, 14));
    }
  }
  // The soft edge: uneven lobes of grass or snow over the kerb, a stone that rolled out, a tuft; never where a way comes in.
  for (let i = 0; i < 64; i++) {
    const a = ((i + hash2(i, 1, 61) * 0.8) / 64) * Math.PI * 2;
    const k = hash2(i, 2, 62);
    const r = R + 0.42 - k * 0.22;
    const [cx, cy] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    if (onWay(cx, cy, 0.55)) continue;
    if (k > 0.3) blob(g, cx * PX, cy * PX, (0.3 + k * 0.28) * PX, (0.26 + k * 0.2) * PX, i, snow ? between('white', 'silver', 0.5) : between('green', 'lime', 0.34));
    if (i % 7 === 3) cobble(g, (x + Math.cos(a) * (R + 0.75)) * PX, (y + Math.sin(a) * (R + 0.75)) * PX, 0.16 * PX, 0.13 * PX, a, PLAZA_STONES[i % 5]!);
    if (i % 5 === 1) tuft(g, Math.round(cx * PX), Math.round(cy * PX), 2, true, snow ? between('green', 'steel', 0.45) : between('green', 'forest', 0.35), snow ? between('green', 'silver', 0.45) : between('green', 'lime', 0.7));
  }
  drain(g, x + 4.35, y + 4.35);
}

/** An iron drain in the paving: a dark square with bars. */
function drain(g: G, x: number, y: number): void {
  const q = (dx: number, dy: number, w: number, h: number, f: string): void => {
    g.fillStyle = f;
    g.fillRect(Math.round((x + dx) * PX), Math.round((y + dy) * PX), Math.round(w * PX), Math.round(h * PX));
  };
  q(-0.36, -0.36, 0.72, 0.72, between('steel', 'silver', 0.3));
  q(-0.28, -0.28, 0.56, 0.56, between('ink', 'slate', 0.4));
  for (let i = 0; i < 3; i++) q(-0.2 + i * 0.16, -0.28, 0.07, 0.56, between('slate', 'steel', 0.6));
}

/** Thin trodden snow left lying on the earth lanes. */
function paintTroddenSnow(g: G, lines: readonly Line[]): void {
  lines.forEach((line, li) => {
    for (let i = 0; i < line.length; i += 2) {
      const h = hash2(i, li, 71);
      if (h < 0.35) continue;
      const [x, y] = line[i]!;
      blob(g, (x + (hash2(i, li, 72) - 0.5) * 1.3) * PX, (y + (hash2(li, i, 73) - 0.5) * 1.3) * PX, (0.25 + h * 0.4) * PX, (0.16 + h * 0.22) * PX, i, between('white', 'silver', 0.7, 0.5));
    }
  });
}

/** Bridge decks: rounded stones on the stone bridge, planks across the walking way on the plank bridge. */
function decks(g: G): void {
  for (const b of TOWN.canal?.bridges ?? []) {
    if (b.kind === 'plank') {
      g.fillStyle = hex('walnut');
      g.fillRect(b.c * PX, b.r * PX, b.w * PX, b.h * PX);
      for (let i = 0; i < b.w * 4; i++) {
        g.fillStyle = between('tan', 'forest', 0.22 + hash2(i, 3, 81) * 0.12);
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
  if (snow) paintSnow(g, cols, rows, PX, 1); // no thawed spots: they read as dark holes in the square (27 DEC)
  const little = trodden();
  paintPaths(g, [...TOWN.streets.map((s) => ({ pts: s.pts, w: s.w + 0.25 })), ...little, FORECOURT, ...(dress.paths ?? [])], PX, { snow, taupe: true });
  if (snow) paintTroddenSnow(g, TOWN.streets.filter((s) => !FLAGGED.has(s.id)).map((s) => windingLine(s.pts)));
  for (const [i, t] of little.slice(0, TOWN.buildings.length).entries()) stepStones(g, t.pts, snow, i);
  flagWays(g, [...TOWN.streets.filter((s) => FLAGGED.has(s.id)), FORECOURT, ...(dress.paths ?? [])], snow);
  stallFloors(g, PX, snow);
  plaza(g, snow);
  decks(g);
  quay(g, cols, rows, snow);
  if (dress.leaves && dress.leaves.length > 0) scatter(g, cols, rows, dress.leaves);
  // CONTACT SHADOWS: everything stands on the ground, not over it.
  for (const b of TOWN.buildings) paintFoot(g, b.col + 0.08, b.row + 0.08, b.w - 0.16, b.d - 0.16, PX, 0.6, 0.36);
  for (const s of STALLS) paintFoot(g, s.cell.c + 0.1, s.cell.r + 0.1, STALL_W - 0.2, STALL_D - 0.2, PX, 0.45, 0.32);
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
