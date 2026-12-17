// KITCHEN APART STEP 2 (artist 15 Dec; docs/PLAN-KITCHEN-15DEC.md, research docs/RESEARCH-KITCHEN-POLISH-15DEC.md items 1, 2, 3, 4, 8, 10):
// the real look of the apart tavern's back (shared room.ts roomApart). Built from the ApartRooms rectangles alone, look only:
// - THREE FLOORS (item 1): the brewhouse a dark cool cobble, the kitchen pale checker tiles, the staff strip behind the bar a worn red runner
//   (only where the shared rule says kitchen_tiles; painted hall cells keep their paint).
// - THE SUBTLE DIVISION (owner 15 Dec live: 'the walls and the gates look odd; a subtle division instead'): NO wall and no gate pieces in
//   the wall row any more. The (still not walkable, rule-driven) wall-row cells are a raised plank THRESHOLD strip with dark edge lines,
//   knee-high turned posts with a sagging rope between them; OVERHEAD a timber beam on the side walls' tops with a hanging lantern over
//   each rope run; each gate is an open gap marked only by a short cloth valance under the beam and two tied-back curtain halves
//   (brewhouse green, kitchen red like the pass awning) and its rush mat. The wall row's ends in the outer side walls stay closed (world.ts).
// - THE PASS AS HERO (item 4): two posts, a red scalloped awning, a lit strip under it (the windows' lit glass: no new draw call), a bell.
// - THE BREWHOUSE FACE (item 3): ONE big copper vat in an alcove of the brewhouse's east wall (it stands OUTSIDE the room, in the yard
//   between the back rooms, so it never takes a cell), a pipe over the wall into the room.
// - ONE LIGHT TINT PER ZONE (item 2): no new real lights, only floor pools (world.ts adds them to its one additive pool mesh).
// - WORN LANES (item 10): flat scuffed patches from each gate / the pass into its back room.
// Every part is a plain palette box or cylinder in the static batch (the palette batch: no new draw call); none takes a floor cell.
import * as THREE from 'three';
import type { ApartRooms, PaletteName, Rect } from '@pixel-hotel/shared';
import { cyl, hex, mat } from '../../kit.ts';
import type { StyleLook } from '../styleLooks.ts';
import { slab, type PoolDisc } from './shellKit.ts';

const U = 32;

/** The apart rooms in units (cells). x0 / z0 inclusive, x1 / z1 exclusive. */
export interface UnitRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface ApartUnits {
  brew: UnitRect;
  kitchen: UnitRect;
  gates: UnitRect[];
  pass: UnitRect;
  /** The wall row (z of the cells between the back rooms and the hall). */
  wallRow: number;
  /** The staff strip rows (z0..z1) behind the bar, the hall's full width. */
  staff: UnitRect;
}

const units = (r: Rect): UnitRect => ({ x0: r.x / U, z0: r.y / U, x1: (r.x + r.w) / U, z1: (r.y + r.h) / U });

/** The apart rooms in cells (pure). */
export function apartUnits(back: ApartRooms): ApartUnits {
  const wallRow = back.shift / U - 1;
  const z = units(back.zone);
  return { brew: units(back.brewhouse), kitchen: units(back.kitchen), gates: back.gates.map(units), pass: units(back.pass), wallRow, staff: { x0: z.x0, z0: wallRow + 1, x1: z.x1, z1: z.z1 } };
}

const inside = (q: UnitRect, c: number, r: number): boolean => c >= q.x0 && c < q.x1 && r >= q.z0 && r < q.z1;

/** Item 1: the brewhouse's dark cool cobble, the kitchen's pale checker tile, the staff strip's worn red runner. */
export const BREW_FLOOR: StyleLook = { pattern: 'flagstones', colors: ['slate', 'steel', 'dusk'] };
export const KITCHEN_FLOOR: StyleLook = { pattern: 'checker', colors: ['cream', 'sand', 'tan'] };
export const RUNNER_FLOOR: StyleLook = { pattern: 'carpet', colors: ['crimson', 'rust', 'oak'] };

/**
 * The floor look of a staff-zone cell of an apart tavern (pure): the brewhouse and its gate column = cobble, the kitchen and its gate and
 * the pass = tile, the staff strip = runner. null = not a back cell (keep the room's look).
 */
export function apartFloorLook(u: ApartUnits, c: number, r: number): StyleLook | null {
  const col = (q: UnitRect): boolean => c >= q.x0 && c < q.x1;
  if (r <= u.wallRow) {
    if (col(u.brew)) return BREW_FLOOR;
    if (col(u.kitchen)) return KITCHEN_FLOOR;
    return null;
  }
  return inside(u.staff, c, r) ? RUNNER_FLOOR : null;
}

/** Height of the vat alcove's lintel in the brewhouse east wall (the wall pieces there start at it). */
export const VAT_LINTEL_Y = 1.75;

/**
 * Item 3: the first row of the 2-row vat alcove in the brewhouse's EAST wall (pure), or null. Prefers rows 2-3 (clear of the kitchen's oven
 * dome that stands behind the kitchen's west wall at its north end), then 1-2, then 3-4; a row pair a player's wall item hangs over is skipped
 * (eastSpans = z spans of the wall items on that wall, shellKit wallSpans), so a fixed shell part never covers a player's piece. Needs a yard
 * of at least 2 cells between the back rooms.
 */
export function vatAlcove(u: ApartUnits, eastSpans: readonly (readonly [number, number])[] = []): number | null {
  if (u.kitchen.x0 - u.brew.x1 < 2) return null;
  for (const d of [2, 1, 3]) {
    const z0 = u.brew.z0 + d;
    if (z0 + 2 > u.brew.z1) continue;
    if (eastSpans.some(([a, b]) => a < z0 + 2 && b > z0)) continue;
    return z0;
  }
  return null;
}

/** A light pool of the apart look (world.ts colours it into its one pool mesh). */
export type ApartPool = Omit<PoolDisc, 'color'> & { color: THREE.Color };

export interface ApartShellParts {
  /** The static group (merged into the palette batch). */
  stat: THREE.Group;
  /** The east wall group (normal 1,0): the vat and its alcove frame lower with it. */
  east: THREE.Group;
  /** Lit glass (the windows' material): the pass's light strip. */
  glass: THREE.Material;
  /** True when the cell is a low wall-row cell (shared apartWallCell). */
  wallCell(c: number, r: number): boolean;
}

export interface ApartShell {
  pools: ApartPool[];
}

/** Builds the apart look into the given groups. vat = the alcove's first row (vatAlcove) or null. */
export function buildApartShell(u: ApartUnits, vat: number | null, p: ApartShellParts): ApartShell {
  const pools: ApartPool[] = [];
  const lamps = division(u, p);
  for (const g of u.gates) {
    const brew = g.x0 >= u.brew.x0 && g.x1 <= u.brew.x1;
    gate(p.stat, g, u.wallRow, brew ? 'forest' : 'crimson', brew ? 'butter' : 'cream');
  }
  pass(p.stat, u.pass, p.glass);
  lanes(p.stat, u);
  if (vat !== null) brewVat(p.east, u, vat);
  const color = (a: PaletteName, b: PaletteName, k: number): THREE.Color => new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), k);
  // Item 2: the pass = the brightest pool in the back (both sides of it); the brewhouse cool green-gold at the vat, a pale lantern pool by the
  // cellar door; the kitchen keeps its hearth's hot orange pool (world.ts), plus a softer one over the prep side.
  const pc = (u.pass.x0 + u.pass.x1) / 2;
  pools.push({ x: pc, z: u.wallRow + 1.2, r: 1.5, s: 0.34, color: color('gold', 'butter', 0.3) });
  pools.push({ x: pc, z: u.wallRow - 0.4, r: 1.2, s: 0.22, color: color('gold', 'orange', 0.3) });
  const vz = vat !== null ? vat + 1 : (u.brew.z0 + u.brew.z1) / 2;
  pools.push({ x: u.brew.x1 - 1.0, z: vz, r: 1.7, s: 0.16, color: color('lime', 'gold', 0.55) });
  pools.push({ x: u.brew.x0 + 1.1, z: u.brew.z0 + 2.5, r: 1.5, s: 0.1, color: color('butter', 'sky', 0.35) });
  pools.push({ x: (u.kitchen.x0 + u.kitchen.x1) / 2, z: u.kitchen.z1 - 1.2, r: 2.0, s: 0.12, color: color('orange', 'red', 0.25) });
  for (const l of lamps) pools.push({ ...l, color: color('butter', 'orange', 0.35) });
  return { pools };
}

/** The wall row's cells grouped into runs [x0, x1) (consecutive wall cells; gates and the pass split them). Pure. */
export function wallRuns(u: ApartUnits, wallCell: (c: number, r: number) => boolean): [number, number][] {
  const runs: [number, number][] = [];
  for (let c = Math.min(u.brew.x0, u.staff.x0); c < Math.max(u.kitchen.x1, u.staff.x1); c++) {
    if (!wallCell(c, u.wallRow)) continue;
    const last = runs[runs.length - 1];
    if (last && last[1] === c) last[1] = c + 1;
    else runs.push([c, c + 1]);
  }
  return runs;
}

/** Height of the overhead beam's underside (it rests on the side walls' tops, world.ts WALL_H 2.3). */
export const BEAM_Y = 2.1;
/** The lowest point of anything hanging over a gate (the valance's scallops): over every head. */
export const VALANCE_LOW = 1.86;
/** Knee-high rope posts: the only thing standing on the wall row below head height (besides the tied-back curtains at the gate sides). */
export const POST_H = 0.52;

/**
 * The subtle division (owner 15 Dec): on each wall-row cell a raised plank threshold with dark edge lines; per run knee-high posts with a
 * sagging rope; overhead a timber beam per back room (the pass keeps its own beam) and a hanging lantern over each run (a butter pane: no
 * extra draw call; its glow is the pool). Returns a soft pool under each lantern.
 */
function division(u: ApartUnits, p: ApartShellParts): Omit<ApartPool, 'color'>[] {
  const r = u.wallRow;
  const z = r + 0.5;
  const runs = wallRuns(u, (c, rr) => p.wallCell(c, rr));
  for (const [a, b] of runs) {
    for (let c = a; c < b; c++) {
      // The threshold: fills the cell from the foundation depth to just above the floor (a low step, not a wall), boards along the row.
      slab(p.stat, 1, 0.69, 1, 'oak', c + 0.5, -0.65, z);
      for (const sz of [-0.17, 0.17]) slab(p.stat, 1, 0.006, 0.025, 'walnut', c + 0.5, 0.04, z + sz).castShadow = false;
      if ((c * 7) % 3 === 0) slab(p.stat, 0.025, 0.006, 0.34, 'walnut', c + 0.5 + ((c % 2) - 0.5) * 0.5, 0.04, z).castShadow = false;
      // Dark edge lines on both long edges: the line between the hall and the back room.
      for (const sz of [-0.49, 0.49]) slab(p.stat, 1, 0.012, 0.03, 'walnut', c + 0.5, 0.04, z + sz).castShadow = false;
    }
    // Knee-high turned posts (run ends and about every 2 cells) and a sagging rope between them.
    const len = b - a;
    const n = Math.max(1, Math.round(len / 2));
    const xs: number[] = [];
    for (let i = 0; i <= n; i++) xs.push(Math.min(b - 0.12, Math.max(a + 0.12, a + (len * i) / n)));
    for (const x of xs) {
      slab(p.stat, 0.16, 0.06, 0.16, 'slate', x, 0.04, z);
      cyl(p.stat, 0.05, 0.065, POST_H - 0.1, 'walnut', x, 0.1, z, 8);
      cyl(p.stat, 0.075, 0.06, 0.06, 'clay', x, POST_H, z, 8);
    }
    const ROPE_Y = POST_H - 0.08;
    const SAG = 0.12;
    for (let i = 0; i + 1 < xs.length; i++) {
      const x0 = xs[i]! + 0.05;
      const x1 = xs[i + 1]! - 0.05;
      const half = (x1 - x0) / 2;
      for (const side of [-1, 1] as const) {
        const seg = cyl(p.stat, 0.022, 0.022, Math.hypot(half, SAG), 'tan', 0, 0, 0, 5);
        seg.rotation.z = Math.PI / 2 + side * Math.atan2(SAG, half);
        seg.position.set(x0 + half / 2 + (side > 0 ? half : 0), ROPE_Y - SAG / 2, z);
        seg.castShadow = false;
      }
    }
  }
  // Overhead: one beam per back room on the side walls' tops (the kitchen's starts after the pass, which keeps its own beam).
  const beams: [number, number][] = [[u.brew.x0, u.brew.x1]];
  const kx0 = u.pass.x0 <= u.kitchen.x0 + 0.01 && u.pass.x1 > u.kitchen.x0 ? u.pass.x1 : u.kitchen.x0;
  beams.push([kx0, u.kitchen.x1]);
  for (const [a, b] of beams) {
    if (b - a <= 0) continue;
    slab(p.stat, b - a, 0.16, 0.2, 'walnut', (a + b) / 2, BEAM_Y, z);
    slab(p.stat, b - a, 0.03, 0.24, 'oak', (a + b) / 2, BEAM_Y + 0.16, z);
  }
  // A hanging lantern over the middle of each rope run (nobody stands there: the cells are not walkable).
  const pools: Omit<ApartPool, 'color'>[] = [];
  for (const [a, b] of runs) {
    const x = (a + b) / 2;
    cyl(p.stat, 0.012, 0.012, 0.26, 'ink', x, BEAM_Y - 0.26, z, 4);
    cyl(p.stat, 0.03, 0.1, 0.07, 'walnut', x, BEAM_Y - 0.33, z, 6);
    slab(p.stat, 0.15, 0.2, 0.15, 'butter', x, BEAM_Y - 0.53, z).castShadow = false;
    slab(p.stat, 0.19, 0.03, 0.19, 'walnut', x, BEAM_Y - 0.56, z);
    pools.push({ x, z, r: 1.1, s: 0.12 });
  }
  return pools;
}

/** A gate: an open gap marked by a short valance under the beam, two tied-back curtain halves at its sides and a rush mat (no posts, no leaves). */
function gate(stat: THREE.Group, g: UnitRect, r: number, cloth: PaletteName, trimCol: PaletteName): void {
  const z = r + 0.5;
  const w = g.x1 - g.x0;
  const cx = (g.x0 + g.x1) / 2;
  slab(stat, w - 0.24, 0.012, 0.78, 'tan', cx, 0.002, z).castShadow = false;
  // The valance: a cloth band under the beam with a scalloped edge (lowest point VALANCE_LOW).
  const TOP = BEAM_Y;
  slab(stat, w + 0.08, 0.18, 0.04, cloth, cx, TOP - 0.18, z + 0.08);
  const tabs = Math.max(2, Math.round(w / 0.25));
  for (let i = 0; i < tabs; i++) {
    const tw = w / tabs - 0.05;
    slab(stat, tw, TOP - 0.18 - VALANCE_LOW, 0.035, i % 2 ? trimCol : cloth, g.x0 + (w / tabs) * (i + 0.5), VALANCE_LOW, z + 0.08);
  }
  // Tied-back curtain halves hugging the gate's sides (outside the walking gap): full up top, bunched under the tie, a short fall below.
  for (const s of [-1, 1] as const) {
    const x = s < 0 ? g.x0 + 0.06 : g.x1 - 0.06;
    slab(stat, 0.2, 0.42, 0.05, cloth, x + s * -0.02, TOP - 0.6, z + 0.1);
    slab(stat, 0.1, 0.36, 0.06, cloth, x, 1.12, z + 0.1);
    slab(stat, 0.12, 0.05, 0.07, trimCol === 'cream' ? 'gold' : trimCol, x, 1.46, z + 0.1);
    slab(stat, 0.16, 0.22, 0.05, cloth, x, 0.9, z + 0.1);
  }
}

/** Item 4: the pass as hero: posts, a red awning with a scalloped edge, a lit strip under it, a hand bell. */
function pass(stat: THREE.Group, q: UnitRect, glass: THREE.Material): void {
  const r = q.z0;
  const cx = (q.x0 + q.x1) / 2;
  const w = q.x1 - q.x0;
  const Z = r + 0.18; // kitchen side of the cell: the hatch stands in front of the posts
  for (const x of [q.x0 + 0.08, q.x1 - 0.08]) {
    slab(stat, 0.16, 2.0, 0.16, 'walnut', x, 0, Z);
    slab(stat, 0.22, 0.14, 0.22, 'tan', x, 0, Z);
  }
  slab(stat, w, 0.14, 0.18, 'walnut', cx, 1.98, Z);
  // The awning leans out over the hall side.
  const awn = new THREE.Group();
  awn.position.set(cx, 2.18, Z);
  awn.rotation.x = 0.36; // its front edge stays about 1.86 high: over every head in the staff strip
  slab(awn, w + 0.3, 0.05, 0.95, 'crimson', 0, 0, 0.42);
  for (let i = 0; i < 4; i++) slab(awn, (w + 0.3) / 4 - 0.06, 0.04, 0.12, i % 2 ? 'cream' : 'crimson', -(w + 0.3) / 2 + ((w + 0.3) / 4) * (i + 0.5), -0.01, 0.92);
  for (let i = 0; i < 3; i++) slab(awn, 0.12, 0.055, 0.95, 'cream', -(w + 0.3) / 2 + ((w + 0.3) / 3) * (i + 0.5) + 0.06, 0.003, 0.42);
  stat.add(awn);
  // The lit strip under the beam (the windows' glass: no new material) and its glow on the shelf.
  slab(stat, w - 0.3, 0.04, 0.06, glass, cx, 1.9, Z + 0.12).castShadow = false;
  // The hand bell on a bracket at the kitchen-gate post.
  const bx = q.x1 - 0.08;
  slab(stat, 0.04, 0.04, 0.28, 'dusk', bx, 1.62, Z + 0.18);
  cyl(stat, 0.025, 0.1, 0.12, 'gold', bx, 1.47, Z + 0.3, 8);
  cyl(stat, 0.02, 0.02, 0.04, 'gold', bx, 1.59, Z + 0.3, 6);
}

/** Item 10: worn lanes, flat scuffed patches from each gate and the pass into its back room (decals: walkable, no cell). */
function lanes(stat: THREE.Group, u: ApartUnits): void {
  const patch = (x: number, z: number, w: number, d: number, col: PaletteName): void => {
    slab(stat, w, 0.008, d, col, x, 0.004, z).castShadow = false;
  };
  const lane = (x: number, z0: number, z1: number, col: PaletteName): void => {
    let i = 0;
    for (let z = z1 - 0.35; z > z0; z -= 0.62, i++) patch(x + (i % 2 ? 0.1 : -0.08), z, 0.42 + (i % 3) * 0.06, 0.4, col);
  };
  const brewGate = u.gates.find((g) => g.x0 >= u.brew.x0 && g.x1 <= u.brew.x1);
  const kitGate = u.gates.find((g) => g.x0 >= u.kitchen.x0 && g.x1 <= u.kitchen.x1);
  const back = (z: number): number => Math.max(u.brew.z0 + 1.5, z);
  if (brewGate) lane((brewGate.x0 + brewGate.x1) / 2, back(u.wallRow - 3), u.wallRow, 'silver');
  // The cook lane: stove side -> the pass, joined to the kitchen gate.
  const pc = (u.pass.x0 + u.pass.x1) / 2;
  lane(pc, back(u.wallRow - 3), u.wallRow, 'tan');
  if (kitGate) lane((kitGate.x0 + kitGate.x1) / 2, back(u.wallRow - 2), u.wallRow, 'tan');
}

/** Item 3: the brewhouse's big copper vat in the east-wall alcove (outside the room, in the yard), its frame and a pipe into the room. */
function brewVat(east: THREE.Group, u: ApartUnits, z0: number): void {
  const wx = u.brew.x1;
  const R = Math.min(0.82, (u.kitchen.x0 - wx - 0.5) / 2);
  const cx = wx + 0.18 + R;
  const cz = z0 + 1;
  // Brick plinth from the island up, the copper body, two dark hoops, a bright rim, the domed lid, the vent cap.
  slab(east, 2 * R + 0.3, 0.8, 2 * R + 0.3, 'rust', cx, -0.65, cz);
  slab(east, 2 * R + 0.4, 0.06, 2 * R + 0.4, 'clay', cx, 0.15, cz);
  cyl(east, R, R * 0.94, 1.45, 'clay', cx, 0.2, cz, 12);
  for (const y of [0.42, 1.18]) cyl(east, R + 0.03, R + 0.03, 0.08, 'walnut', cx, y, cz, 12);
  cyl(east, R + 0.02, R + 0.02, 0.06, 'orange', cx, 1.62, cz, 12);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 12, 3, 0, Math.PI * 2, 0, Math.PI / 2), mat('clay'));
  dome.scale.y = 0.55;
  dome.position.set(cx, 1.66, cz);
  dome.castShadow = true;
  dome.receiveShadow = true;
  east.add(dome);
  cyl(east, 0.1, 0.13, 0.32, 'clay', cx, 1.66 + R * 0.5, cz, 8);
  cyl(east, 0.15, 0.15, 0.05, 'walnut', cx, 1.98 + R * 0.5, cz, 8);
  // A brass plate and a spigot on the side that faces the room.
  slab(east, 0.03, 0.22, 0.34, 'butter', cx - R + 0.01, 0.75, cz);
  const spig = cyl(east, 0.04, 0.04, 0.22, 'gold', 0, 0, 0, 6);
  spig.rotation.z = Math.PI / 2;
  spig.position.set(cx - R - 0.08, 0.4, cz + 0.35);
  // The pipe: from the lid over the wall top into the room, a drop with a little tap above the floor (above head height inside).
  const run = cx - (wx - 0.7);
  const pipe = cyl(east, 0.065, 0.065, run, 'clay', 0, 0, 0, 6);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(wx - 0.7 + run / 2, 2.42, cz - 0.3);
  cyl(east, 0.065, 0.065, 0.55, 'clay', cx - 0.2, 1.9, cz - 0.3, 6);
  cyl(east, 0.065, 0.065, 0.5, 'clay', wx - 0.7, 1.95, cz - 0.3, 6);
  cyl(east, 0.09, 0.09, 0.06, 'walnut', wx - 0.7, 1.93, cz - 0.3, 6);
  // The alcove frame on the room side: two oak posts and a lintel beam.
  for (const z of [z0 + 0.08, z0 + 1.92]) slab(east, 0.24, VAT_LINTEL_Y, 0.16, 'walnut', wx - 0.06, 0, z);
  slab(east, 0.28, 0.2, 2.0, 'walnut', wx - 0.06, VAT_LINTEL_Y - 0.08, cz);
  // The yard floor in the alcove: a stone apron so the vat does not stand over the void.
  slab(east, 0.4, 0.66, 2.0, 'slate', wx + 0.2, -0.65, cz);
}
