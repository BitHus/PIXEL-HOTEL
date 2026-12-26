// EVERY RUN ANOTHER MINE (26 Dec, owner: 'every crypt and mine run should feel different, the maps too'). HAND-DRAWN cave plans, shuffled by
// seed (as Enter the Gungeon does with its rooms): a plan is turned or mirrored one of eight ways, its edges are roughened, and then the
// ordinary cave floor (caveGen.ts) lays its nodes, ladder, mobs and finds on it. Six shapes: the old rolled caves ('mixed'), a wide open
// cavern, winding tunnels, islands over water, a long gallery with nooks, and a ring round a great rock (or lake).
// One letter = 2 x 2 cells. 0 = the cave you come down in (S = the ladder's foot), 1 to 8 = other caves, = a tunnel or bridge (always open,
// no node on it), ~ water, ? rock that is water on a wet floor, . rock. Water never opens and nothing stands on it (dig.water; its kind stays
// 'bedrock', so every rule and an older client treat it as a wall). Pure: seed and rng passed in.
import { MINE_PLAN_ROUND_OFF, MINE_PLAN_WIDEN, MINE_SHAPE_WEIGHTS, MINE_WET_CHANCE, type MineShape } from '../config.ts';
import type { Rng } from '../types.ts';
import { floorRng } from './layoutCommon.ts';
import { ENTRY_CAVE, caveTypesAt, type MineCaveType } from './mineCaves.ts';
import { boundsOf, inBand, NEIGH, NEIGH8, pickWeighted, regions, type DigCave, type GenGeom } from './mineGen.ts';
import type { MineMoodId } from './mineVariety.ts';

const N = 18;

export const CAVE_PLANS: Readonly<Record<Exclude<MineShape, 'mixed'>, readonly (readonly string[])[]>> = {
  cavern: [
    [
      '..................',
      '......0000........',
      '....00000011......',
      '...0S0000111111...',
      '...00000?111111...',
      '..00000??11111111.',
      '..22200?1111?1111.',
      '..222222111111111.',
      '..222?2222113333..',
      '..222??222333333..',
      '...22222223?3333..',
      '...2222223333?33..',
      '....222233333333..',
      '......22233333....',
      '........3333......',
      '..................',
      '..................',
      '..................',
    ],
    [
      '..................',
      '....00000.........',
      '...0000000111.....',
      '..00S00000111111..',
      '..0000000111111...',
      '...0000??11111....',
      '....33????111122..',
      '...333????112222..',
      '..33333??3222222..',
      '..333333333?2222..',
      '...33333333?2222..',
      '..3333?333322222..',
      '..333333.3322222..',
      '...3333...22222...',
      '....33.....222....',
      '..................',
      '..................',
      '..................',
    ],
  ],
  warren: [
    [
      '..................',
      '..000.....111.....',
      '..0S0=.===111===..',
      '..000=.=..11...=..',
      '.....=.=.......=..',
      '..====.=..22...=..',
      '..=....==222=..=..',
      '..=......222=.33..',
      '.444....=22.=.333.',
      '.444====......33..',
      '.444..=........=..',
      '..=...====.=====..',
      '..=......=.=......',
      '..=.===..555......',
      '..===.=..5555=....',
      '......=...55.=....',
      '......========....',
      '..................',
    ],
    [
      '..................',
      '.000.......111....',
      '.0S00=..===1111...',
      '.0000=..=..111=...',
      '.....=..=.....=...',
      '...===..=.....==..',
      '...=....==22...=..',
      '..333....2222..=..',
      '.3333=...2222.44..',
      '..333=....22=.444.',
      '...=.===....=.444.',
      '...=...=....=..4..',
      '...==..555===.....',
      '....=..5555.......',
      '....=...55........',
      '....======........',
      '..................',
      '..................',
    ],
  ],
  isles: [
    [
      '..................',
      '....~~~~~~~~~.....',
      '..~~0000~~~111~~..',
      '.~~000S0==11111~~.',
      '.~~00000~~~1111~~.',
      '.~~~000~~~~~11~~~.',
      '.~~~~=~~222~~=~~~.',
      '.~~~~=~22222~=~~~.',
      '.~~~~==22222==~~~.',
      '.~~33~~~222~~~~~~.',
      '.~3333~~~=~~444~~.',
      '.~3333====~44444~.',
      '.~~333~~~==44444~.',
      '.~~~33~~~~~444~~..',
      '..~~~~~~~~~~~~~...',
      '....~~~~~~~~~.....',
      '..................',
      '..................',
    ],
    [
      '..................',
      '....0000000.......',
      '..00000S00000111..',
      '..0000~~~~~11111..',
      '..00~~~~~~~~1111..',
      '..22~~~333~~~111..',
      '..222==3333~~~11..',
      '..222~~3333===11..',
      '..222~~~33~~~111..',
      '..222~~~~~~~4444..',
      '...2222~~~~44444..',
      '....222224444444..',
      '......22244444....',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
    ],
  ],
  gallery: [
    [
      '..................',
      '..................',
      '..33...444........',
      '..333..444...55...',
      '..333..44...555...',
      '...=....=...555...',
      '...=....=.....=...',
      '.0000000111112222.',
      '.0S00000111112222.',
      '.000000.11111222..',
      '...=.....=....=...',
      '..666...777..888..',
      '..666...777..888..',
      '..66....77...88...',
      '..................',
      '..................',
      '..................',
      '..................',
    ],
    [
      '..................',
      '.000000..333......',
      '.0S0000==333......',
      '.0000000.33.......',
      '....00111.........',
      '..44..1111..555...',
      '..444==111==555...',
      '..44...1111.55....',
      '.......1111.......',
      '.666==1111........',
      '.666..1111..77....',
      '.66...2222==777...',
      '......2222..777...',
      '.....22222........',
      '.....22222==888...',
      '......222...888...',
      '............88....',
      '..................',
    ],
  ],
  ring: [
    [
      '..................',
      '.....000000.......',
      '...0000S00011.....',
      '..00000??11111....',
      '..000?????1111....',
      '..22???????111....',
      '..22????????11....',
      '..222???????111...',
      '...22???????111...',
      '...222??????111...',
      '...2222????444....',
      '....22233??444....',
      '.....333334444....',
      '......333344......',
      '..................',
      '..................',
      '..................',
      '..................',
    ],
    [
      '..................',
      '...0000..11111....',
      '..00S00011111111..',
      '..000?0011??1111..',
      '..00???01????111..',
      '..00???22????11...',
      '..000?2222??111...',
      '...0002222211111..',
      '....4422223333....',
      '...4444223333333..',
      '..444??2233??333..',
      '..44????2????33...',
      '..44????5????33...',
      '..444??555??333...',
      '...444455553333...',
      '....444.555333....',
      '..................',
      '..................',
    ],
  ],
};

export const MINE_SHAPES = Object.keys(MINE_SHAPE_WEIGHTS) as MineShape[];

/** The cave shape of a depth of this run: by the run's mood. The calm and the bold shaft (`bold`) lead to two different shapes, and neither is a
 *  shape of the depth above, so no way down gives the same map twice in a row. Same seed, depth and way = the same shape. */
export function mineShapeOf(seed: number, depth: number, mood: MineMoodId, bold = false): MineShape {
  let above: readonly MineShape[] = [];
  for (let d = 1; ; d++) {
    const rng = floorRng(seed, 15000 + d);
    const pick = (not: readonly MineShape[]): MineShape =>
      pickWeighted(rng, MINE_SHAPES.filter((id) => !not.includes(id)).map((id) => ({ id, weight: MINE_SHAPE_WEIGHTS[id].weight * (MINE_SHAPE_WEIGHTS[id].mood === mood ? 2 : 1) }))).id;
    const calm = pick(above);
    const other = pick([...above, calm]);
    if (d >= depth) return bold ? other : calm;
    above = [calm, other];
  }
}

/** What the ladder's card says of the map a shaft leads to. */
export const MINE_SHAPE_WORDS: Readonly<Record<MineShape, string>> = {
  mixed: 'Joined caves',
  cavern: 'One wide cavern',
  warren: 'Winding tunnels',
  isles: 'Islands in a lake',
  gallery: 'Long hall, side rooms',
  ring: 'A ring of caves',
};

/** What a mood likes best among the caves of its floors (mineCaves.json ids). */
const MOOD_CAVE: Readonly<Record<MineMoodId, string>> = { flooded: 'flooded_pocket', mushroom: 'mushroom_grotto', crystal: 'crystal_vault', works: 'collapsed_gallery', dark: 'echo_hall' };

export interface PlannedCaves {
  /** [0] = the cave you come down in. */
  caves: DigCave[];
  sc: number;
  sr: number;
  tunnel: Uint8Array;
  water: Uint8Array;
}

/** The letter at (x, y) of a plan turned one of eight ways. */
function turned(plan: readonly string[], way: number, x: number, y: number): string {
  let [a, b] = way & 1 ? [y, x] : [x, y];
  if (way & 2) a = N - 1 - a;
  if (way & 4) b = N - 1 - b;
  return plan[b]![a]!;
}

/** The caves of a hand-drawn plan, turned and roughened. Every open cell is reached from the spawn (a rough edge that would cut some off is left out). */
export function planCaves(rng: Rng, depth: number, shape: Exclude<MineShape, 'mixed'>, mood: MineMoodId, g: GenGeom): PlannedCaves {
  const plans = CAVE_PLANS[shape];
  const plan = plans[Math.floor(rng() * plans.length)]!;
  const way = Math.floor(rng() * 8);
  const wet = rng() < (mood === 'flooded' ? 1 : MINE_WET_CHANCE);
  const size = g.cols * g.rows;
  const tunnel = new Uint8Array(size);
  const water = new Uint8Array(size);
  const clean = new Int8Array(size).fill(-1);
  let spawn = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const ch = turned(plan, way, x, y);
      for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const k = (g.rMin + y * 2 + dr) * g.cols + g.cMin + x * 2 + dc;
        if (ch === 'S') {
          clean[k] = 0;
          if (dc === 0 && dr === 0) spawn = k;
        } else if (ch === '=') {
          clean[k] = 9;
          tunnel[k] = 1;
        } else if (ch >= '0' && ch <= '8') clean[k] = Number(ch);
        else if (ch === '~' || (ch === '?' && wet)) water[k] = 1;
      }
    }
  }
  const sc = spawn % g.cols;
  const sr = Math.floor(spawn / g.cols);
  const owner = roughen(rng, clean, water, spawn, g);
  for (const [dc, dr] of [[0, 0] as const, ...NEIGH8]) {
    const k = (sr + dr) * g.cols + sc + dc;
    owner[k] = 0;
    water[k] = 0;
    tunnel[k] = 0;
  }
  const types = caveTypesAt(depth);
  const liked = types.find((t) => t.id === MOOD_CAVE[mood]);
  const caves: DigCave[] = [];
  for (let id = 0; id <= 8; id++) {
    const cells = Array.from(owner).flatMap((o, k) => (o === id ? [k] : []));
    if (cells.length === 0) continue;
    // At most four caves of a kind of their own (as on a rolled floor); a nook past those is plain worked rock.
    const type: MineCaveType = id === 0 || types.length === 0 || caves.length > 4 ? ENTRY_CAVE : liked && rng() < 0.4 ? liked : pickWeighted(rng, types);
    caves.push({ type: type.id, rect: boundsOf(cells, g), cells });
  }
  return { caves, sc, sr, tunnel, water };
}

/** Takes the squareness off a plan: corners of a cave are rounded off, hollows in the rock widen. Falls back to the plan as drawn. */
function roughen(rng: Rng, clean: Int8Array, water: Uint8Array, spawn: number, g: GenGeom): Int8Array {
  const out = clean.slice();
  const wet: number[] = [];
  const around = (k: number): number[] => NEIGH.map(([dc, dr]) => clean[k + dr * g.cols + dc]!);
  for (let r = g.rMin; r <= g.rMax; r++) {
    for (let c = g.cMin; c <= g.cMax; c++) {
      const k = r * g.cols + c;
      const near = around(k).filter((o) => o >= 0);
      const roll = rng();
      if (clean[k]! >= 0 && clean[k] !== 9 && near.length <= 2 && roll < MINE_PLAN_ROUND_OFF) {
        out[k] = -1;
        if (NEIGH.some(([dc, dr]) => water[k + dr * g.cols + dc])) wet.push(k);
      } else if (clean[k] === -1 && !water[k] && inBand(g, c, r)) {
        const cave = near.find((o) => o !== 9);
        if (cave !== undefined && roll < MINE_PLAN_WIDEN * near.length) out[k] = cave;
      }
    }
  }
  const open = Uint8Array.from(out, (o) => (o >= 0 ? 1 : 0));
  const all = regions(open, g);
  const home = all.find((cells) => cells.includes(spawn));
  // Bits that came loose are filled in again; a cut that takes more than a few cells away is not made.
  const lost = all.reduce((a, cells) => a + (cells === home ? 0 : cells.length), 0);
  if (!home || lost > 12) return clean;
  for (const cells of all) if (cells !== home) for (const k of cells) out[k] = -1;
  for (const k of wet) water[k] = 1;
  return out;
}
