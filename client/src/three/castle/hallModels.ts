// SQ10 THE GREAT HALL's own pieces in 3D (docs/PLAN-SQUARE-POLISH.md SQ10b): the great hearth, the dais with its two thrones and banners,
// the great notice board, the errand post, the steward's desk, the herald's stand, the stamp lectern, suits of armour and stone pillars.
// CODE-BUILT in the house family (soft boxes, warm oak / walnut / brass, grey stone, crimson and gold as the castle's colours), original
// shapes only. Built facing +z, centred on the footprint (cells), floor at y = 0; a piece in row 0 has its back on the back wall (z = -d/2).
// The types live in shared/data/castle.json (never in the furniture registry); hallModel() builds once per type and clones (models/common.ts).
// Low-poly on purpose: small parts are sharp boxes and 6-8 sided rounds (castleTris.test.ts counts them). No rules here.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { bl, brass, bx as softBox, cy, glow, instance, iron, rod, type Build, type C } from '../models/common.ts';
import { Craft } from '../models/craft.ts';
import { BEAM, BOARD, IRON, tone } from '../room/shell/tones.ts';
import { feastBench, feastTable, hearth, pillar, throne } from './hallCraft.ts';

/** The older pieces (board, desks, lectern, armour's plinth) in the sheet's own oak, dark oak and warm grey stone, so nothing stands out blue or orange. */
const OAK = BOARD;
const DARK_OAK = BEAM;
const STONE = tone('#a8a299');
const STONE_DARK = tone('#938e87');

/** Sharp boxes (12 triangles) unless a piece asks for a soft edge of 0.04 or more (the thrones, the jambs): the hall is big, the budget small. */
function bx(p: THREE.Object3D, w: number, h: number, d: number, c: C, x = 0, y = 0, z = 0, r = 0): THREE.Mesh {
  return softBox(p, w, h, d, c, x, y, z, r >= 0.04 ? r : 0);
}

/** The long tables' top (units): the feast stands on it. */
export const HALL_TABLE_TOP = 0.8;
/** The benches' seat height (units). */
export const HALL_BENCH_SEAT = 0.46;

/** A hanging banner on a brass rod: crimson (or navy) cloth with a gold edge, plain (owner: no crests), a swallow tail. y = its top. */
function banner(g: THREE.Group, x: number, top: number, z: number, h: number, cloth: PaletteName): void {
  rod(g, [x - 0.55, top, z + 0.04], [x + 0.55, top, z + 0.04], 0.03, brass(), 6);
  for (const s of [-1, 1]) bl(g, 0.05, brass(), x + s * 0.58, top, z + 0.04, 0);
  bx(g, 0.86, h, 0.03, cloth, x, top - h, z + 0.05, 0);
  for (const s of [-1, 1]) bx(g, 0.05, h, 0.035, 'gold', x + s * 0.43, top - h, z + 0.05, 0);
  // The swallow tail: two slanted halves under the cloth.
  for (const s of [-1, 1]) {
    const t = bx(g, 0.43, 0.42, 0.03, cloth, x + s * 0.215, top - h - 0.3, z + 0.05, 0);
    t.rotation.z = s * 0.5;
  }
}

/** The dais (6 x 2): an oak platform with a step, a crimson carpet with gold edges, two thrones (decor, SQ-Q5), the town's banners and
 * a navy tapestry behind them, two iron candle stands. */
function dais(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  const top = 0.32;
  const c = new Craft(0.2);
  const deep = d - 0.45;
  // Broad oak boards from front to back on a dark kerb, one deep step, a red wool carpet with a dark border over both.
  for (let i = 0; i < 9; i++) c.board(w / 9 - 0.006, 0.09, deep, i % 3 === 1 ? 'castleOakLit' : 'castleOak', (i - 4) * (w / 9), top - 0.09, back + deep / 2, { grain: 'z', edge: 0.014 });
  c.board(w - 0.06, top - 0.09, deep - 0.06, 'castleOakDark', 0, 0, back + deep / 2 - 0.02, { edge: 0.012 });
  c.board(w - 0.6, 0.16, 0.5, 'castleOak', 0, 0, d / 2 - 0.25, { edge: 0.024 });
  c.board(w - 1.6, 0.016, deep - 0.2, 'woolDark', 0, top, back + deep / 2 + 0.1, { edge: 0, trim: true });
  c.board(w - 1.8, 0.022, deep - 0.3, 'wool', 0, top, back + deep / 2 + 0.07, { edge: 0, trim: true });
  c.board(w - 1.6, 0.016, 0.45, 'woolDark', 0, 0.16, d / 2 - 0.225, { edge: 0, trim: true });
  c.board(w - 1.8, 0.022, 0.46, 'wool', 0, 0.16, d / 2 - 0.225, { edge: 0, trim: true });
  // The two thrones (decor, SQ-Q5): the taller one is on the left, both 1.5 and 1.35 dolls high.
  throne(c, -0.8, top + 0.02, back + 0.66, 1.08);
  throne(c, 0.8, top + 0.02, back + 0.64, 0.97);
  c.finish(g);
  // Iron candle stands at the two front corners.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.35);
    const z = d / 2 - 0.65;
    cy(g, 0.16, 0.2, 0.06, IRON, x, top, z, 8);
    cy(g, 0.03, 0.03, 1.2, IRON, x, top, z, 6);
    bx(g, 0.5, 0.04, 0.06, IRON, x, top + 1.2, z, 0);
    for (const k of [-0.22, 0, 0.22]) {
      cy(g, 0.035, 0.035, k === 0 ? 0.2 : 0.14, 'cream', x + k, top + 1.24, z, 6);
      bx(g, 0.04, 0.08, 0.04, glow('butter', 2), x + k, top + 1.24 + (k === 0 ? 0.2 : 0.14), z, 0);
    }
  }
}

/** The wall behind the dais (6 wide, on the back wall; hides with the cut-away back wall): a plain navy tapestry, crimson banners either side. */
function daisWall(g: THREE.Group, _w: number, d: number): void {
  const back = -d / 2 + 0.05; // clear of the dressed blocks (hallShell.ts: 0.045 proud)
  // Everything stays under the wall's top (2.3): nothing hangs in the sky above a low wall.
  bx(g, 1.2, 1.5, 0.03, 'navy', 0, 0.62, back + 0.03, 0);
  bx(g, 1.3, 0.06, 0.05, brass(), 0, 2.12, back + 0.04, 0);
  for (const y of [0.66, 2.04]) bx(g, 1.2, 0.05, 0.035, 'gold', 0, y, back + 0.05, 0);
  banner(g, -2.1, 2.2, back, 1.25, 'crimson');
  banner(g, 2.1, 2.2, back, 1.25, 'crimson');
}

/** The great notice board (2 x 1): two posts under a little shingled roof, a cork board with pinned cards and one sealed proclamation. */
function board(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  const z = back + 0.3;
  for (const s of [-1, 1]) bx(g, 0.12, 2.1, 0.12, DARK_OAK, s * (w / 2 - 0.15), 0, z, 0.02);
  const roof = bx(g, w + 0.1, 0.08, 0.5, 'rust', 0, 2.12, z + 0.05, 0);
  roof.rotation.x = 0.3;
  bx(g, w - 0.2, 1.3, 0.08, OAK, 0, 0.62, z, 0.03);
  bx(g, w - 0.4, 1.12, 0.03, 'clay', 0, 0.71, z + 0.05, 0);
  bx(g, w - 0.5, 0.18, 0.03, 'cream', 0, 1.62, z + 0.07, 0);
  const cards: [number, number, PaletteName, number][] = [[-0.55, 1.2, 'cream', 0.08], [-0.15, 1.25, 'butter', -0.05], [0.3, 1.15, 'cream', 0.06], [-0.5, 0.82, 'lime', -0.06], [0.05, 0.8, 'butter', 0.04]];
  for (const [x, y, c, tilt] of cards) {
    bx(g, 0.3, 0.26, 0.012, c, x, y, z + 0.08, 0).rotation.z = tilt;
    bl(g, 0.03, 'red', x, y + 0.23, z + 0.1, 0);
  }
  // The proclamation: a bigger parchment with a red wax seal.
  bx(g, 0.36, 0.5, 0.012, 'sand', 0.58, 0.78, z + 0.08, 0);
  cy(g, 0.06, 0.06, 0.02, 'crimson', 0.58, 0.86, z + 0.1, 8).rotation.x = Math.PI / 2;
  // A lantern hanging from the roof edge.
  bx(g, 0.14, 0.18, 0.14, glow('butter', 1.5), w / 2 - 0.05, 1.78, z + 0.32, 0);
}

/** The errand post (1 x 1): a post with a crossbar, a pinned scroll with a ribbon, a hanging lantern and a basket at its foot. */
function errandPost(g: THREE.Group, _w: number, d: number): void {
  const z = -d / 2 + 0.35;
  bx(g, 0.14, 1.8, 0.14, DARK_OAK, 0, 0, z, 0.02);
  bx(g, 0.7, 0.1, 0.1, DARK_OAK, 0, 1.6, z, 0.02);
  bx(g, 0.36, 0.46, 0.015, 'cream', 0, 0.95, z + 0.08, 0);
  bx(g, 0.04, 0.46, 0.02, 'crimson', 0.05, 0.95, z + 0.09, 0);
  rod(g, [0.3, 1.6, z], [0.3, 1.42, z], 0.01, IRON, 4);
  bx(g, 0.14, 0.18, 0.14, glow('butter', 1.5), 0.3, 1.24, z, 0);
  cy(g, 0.2, 0.15, 0.22, 'tan', -0.15, 0, z + 0.32, 8);
  bl(g, 0.07, 'red', -0.18, 0.24, z + 0.3, 0);
  bl(g, 0.06, 'lime', -0.08, 0.24, z + 0.36, 0);
}

/** The steward's desk (2 x 1): a walnut writing desk, an open ledger, inkpot and quill, a candle, a stack of scrolls, a little brass bell. */
function stewardDesk(g: THREE.Group, w: number, d: number): void {
  const top = 0.82;
  bx(g, w - 0.1, top - 0.06, d - 0.3, OAK, 0, 0, 0, 0.03);
  bx(g, w - 0.3, 0.55, 0.03, DARK_OAK, 0, 0.12, (d - 0.3) / 2 + 0.01, 0);
  bx(g, w, 0.07, d - 0.2, DARK_OAK, 0, top - 0.07, 0, 0.02);
  for (const s of [-1, 1]) bx(g, 0.34, 0.025, 0.42, 'cream', s * 0.18 - 0.2, top, 0.05, 0).rotation.z = -s * 0.05;
  bx(g, 0.04, 0.03, 0.44, 'crimson', -0.2, top + 0.02, 0.06, 0);
  cy(g, 0.06, 0.07, 0.09, 'ink', 0.35, top, -0.1, 8);
  const quill = bx(g, 0.02, 0.36, 0.05, 'white', 0.38, top + 0.08, -0.1, 0);
  quill.rotation.z = -0.4;
  cy(g, 0.04, 0.04, 0.18, 'cream', 0.75, top, -0.15, 6);
  bx(g, 0.035, 0.07, 0.035, glow('butter', 2.4), 0.75, top + 0.18, -0.15, 0);
  for (let i = 0; i < 3; i++) cy(g, 0.05, 0.05, 0.4, i === 1 ? 'sand' : 'cream', -0.78, top + 0.05 + i * 0.09, -0.12 + (i % 2) * 0.05, 6).rotation.z = Math.PI / 2;
  const dome = bl(g, 0.06, brass(), 0.62, top + 0.03, 0.15, 0);
  dome.scale.y = 0.75;
}

/** The herald's stand (2 x 1): a low podium with a crimson drape and gold fringe, a brass horn on a stand, rolled proclamations, a pennant. */
function heraldStand(g: THREE.Group, w: number, d: number): void {
  const h = 0.24;
  bx(g, w - 0.1, h, d - 0.1, OAK, 0, 0, 0, 0.03);
  bx(g, w - 0.3, h - 0.04, 0.03, 'crimson', 0, 0.02, (d - 0.1) / 2 + 0.01, 0);
  bx(g, w - 0.3, 0.04, 0.035, 'gold', 0, h - 0.06, (d - 0.1) / 2 + 0.02, 0);
  // The horn on its stand (bell toward the room).
  cy(g, 0.025, 0.025, 0.95, IRON, 0.55, h, -0.1, 6);
  const horn = cy(g, 0.03, 0.16, 0.55, brass(), 0.55, h + 0.95, 0.05, 10);
  horn.rotation.x = Math.PI / 2;
  horn.position.set(0.55, h + 1.0, 0.1);
  // Rolled proclamations in a basket.
  cy(g, 0.17, 0.14, 0.28, 'tan', -0.55, h, 0.05, 8);
  for (let i = 0; i < 4; i++) cy(g, 0.035, 0.035, 0.5, i % 2 ? 'sand' : 'cream', -0.6 + (i % 2) * 0.1, h + 0.1, (i - 1.5) * 0.06, 6).rotation.x = 0.25 - i * 0.12;
  // The pennant pole.
  cy(g, 0.025, 0.025, 1.9, DARK_OAK, 0.85, h, -0.3, 6);
  const pen = bx(g, 0.5, 0.26, 0.02, 'crimson', 0.6, h + 1.55, -0.3, 0);
  pen.rotation.z = -0.08;
  bl(g, 0.05, brass(), 0.85, h + 1.92, -0.3, 0);
}

/** The stamp lectern (1 x 1): a stone foot, an oak slope with the big open book, an ink pad and a brass stamp, a candle. */
function lectern(g: THREE.Group): void {
  bx(g, 0.5, 0.12, 0.5, STONE_DARK, 0, 0, 0, 0.02);
  bx(g, 0.18, 0.72, 0.18, STONE, 0, 0.12, 0, 0.02);
  const top = bx(g, 0.7, 0.06, 0.52, OAK, 0, 0.84, 0, 0.02);
  top.rotation.x = 0.32;
  for (const s of [-1, 1]) {
    const page = bx(g, 0.3, 0.035, 0.42, 'cream', s * 0.16, 0.9, 0.02, 0);
    page.rotation.x = 0.32;
    page.rotation.z = -s * 0.06;
  }
  bx(g, 0.03, 0.005, 0.4, 'crimson', 0, 0.94, 0.04, 0).rotation.x = 0.32;
  bx(g, 0.16, 0.03, 0.12, 'navy', 0.42, 0.84, 0.12, 0);
  cy(g, 0.04, 0.05, 0.1, brass(), 0.42, 0.87, 0.12, 8);
  bl(g, 0.04, DARK_OAK, 0.42, 1.0, 0.12, 0);
}

/** A suit of armour on a plinth (1 x 1), holding a halberd. */
function armor(g: THREE.Group): void {
  bx(g, 0.72, 0.2, 0.72, STONE_DARK, 0, 0, 0, 0.03);
  const steel = iron('silver');
  for (const s of [-1, 1]) cy(g, 0.08, 0.07, 0.72, steel, s * 0.12, 0.2, 0, 6);
  bx(g, 0.5, 0.16, 0.32, iron('steel'), 0, 0.88, 0, 0.04);
  bx(g, 0.46, 0.55, 0.3, steel, 0, 1.0, 0, 0.06);
  bx(g, 0.06, 0.5, 0.02, 'gold', 0, 1.02, 0.16, 0);
  for (const s of [-1, 1]) {
    bl(g, 0.13, steel, s * 0.3, 1.5, 0, 0);
    cy(g, 0.06, 0.06, 0.48, steel, s * 0.32, 1.0, 0.02, 6);
  }
  cy(g, 0.15, 0.14, 0.28, steel, 0, 1.58, 0, 6);
  bl(g, 0.15, steel, 0, 1.86, 0, 0);
  bx(g, 0.22, 0.03, 0.02, 'ink', 0, 1.72, 0.15, 0);
  const plume = bx(g, 0.06, 0.24, 0.24, 'crimson', 0, 1.92, -0.05, 0);
  plume.rotation.x = -0.4;
  // The halberd: a tall shaft with an axe blade and a spike.
  rod(g, [0.42, 0.2, 0.1], [0.42, 2.25, 0.1], 0.025, DARK_OAK, 6);
  bx(g, 0.2, 0.26, 0.03, steel, 0.5, 1.9, 0.1, 0);
  cy(g, 0, 0.04, 0.2, steel, 0.42, 2.25, 0.1, 4);
}

/** The torch head on the pillar's bracket (hallCraft.ts): a glowing head, not a kit flame (four flames = four draw calls; the hearth carries the living fire). */
function pillarTorch(g: THREE.Group): void {
  pillar(g);
  cy(g, 0.03, 0.065, 0.15, glow('orange', 2.2), 0, 1.45, 0.5, 6);
  cy(g, 0.008, 0.035, 0.12, glow('butter', 2.6), 0, 1.56, 0.5, 5);
}

const HALL_MODELS: Record<string, Build> = {
  hall_table: (g, w, d) => feastTable(g, w, d, HALL_TABLE_TOP),
  hall_bench: (g, w) => feastBench(g, w, HALL_BENCH_SEAT),
  hall_hearth: hearth,
  hall_dais: dais,
  hall_dais_wall: daisWall,
  hall_board: board,
  hall_errand_post: errandPost,
  hall_steward_desk: stewardDesk,
  hall_herald_stand: heraldStand,
  hall_lectern: (g) => lectern(g),
  hall_armor: (g) => armor(g),
  hall_pillar: (g) => pillarTorch(g),
};

/** A hall piece's model (footprint in world px, as in the data); cached per type and size like furnitureModel. */
export function hallModel(typeId: string, wPx: number, dPx: number): THREE.Group {
  const build = HALL_MODELS[typeId];
  const g = instance(`castle:${typeId}:${wPx}x${dPx}`, (raw) => build?.(raw, wPx / U, dPx / U));
  g.userData.typeId = typeId;
  return g;
}

/** Builds a hall piece's parts into `raw` without the bake (tests: hearthGlitch.test.ts checks the boxes for coplanar faces). */
export function buildHallModelRaw(raw: THREE.Group, typeId: string, wPx: number, dPx: number): void {
  HALL_MODELS[typeId]?.(raw, wPx / U, dPx / U);
}

/** The ids with a model (castleTris.test.ts checks every hall type has one). */
export const HALL_MODEL_IDS: readonly string[] = Object.keys(HALL_MODELS);
