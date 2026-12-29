// WALLS TO CHOOSE FROM (29 Dec, round 2): three directions for the copper wall, and (round 3) the bone wall drawn from a sheet: pictures of 384 px = 4 units,
// baked by art-src/bone-wall/bake.py. A trial only: nothing in the game uses this file.
// e2e/tools/style-choice.mjs lays them in the running game on the real wall material. The picked ones move to room/stylePaints.ts and shell/styleDress.ts,
// then this file goes. A sheet is 384 px = 8 units, 48 px a unit; its last row is the floor line. A wall is 2.14 units (103 px) high under its plate,
// its windows stand from 1.0 to 1.9 (px 48 to 91): what matters stands under them.
import { PAT } from '../nature/paint3d.ts';
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { list, mix, mod, type Paint, type RGB, rgb, Sheet, top } from '../room/stylePaints.ts';
import type { DressPart } from '../room/shell/styleDress.ts';
import { tone } from '../room/shell/tones.ts';

// ---- COPPER ---- What makes copper read: clear sheets with an edge, rivets, and a big soft light that lies differently on every sheet. No stripes.
const [CU_DEEP, CU, CU_LIT, CU_HOT] = list('#bd6746 #ef9f75 #ffc79f #ffe0c2') as [RGB, RGB, RGB, RGB];
/** Copper in light t: 0 deep to 1 bright, in soft steps. */
const cu = (t: number): RGB => {
  const k = Math.round(Math.max(0, Math.min(1, t)) * 9) / 9;
  return k < 0.5 ? mix(CU_DEEP, CU, k * 2) : k < 0.9 ? mix(CU, CU_LIT, (k - 0.5) * 2.3) : CU_HOT;
};
/** A domed rivet: a bright head, one thin shade under it. */
function rivet(s: Sheet, x: number, h: number): void {
  const y = top(s.n, h);
  for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if ((a - 1) ** 2 + (b - 1) ** 2 <= 5) s.put(x + a, y + b, CU_DEEP, 0.9);
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 5) s.put(x + a, y + b, a + b < 0 ? CU_HOT : a + b > 2 ? CU : CU_LIT);
}
/** One sheet (left x0, foot h0): a soft light lies slanting over it, elsewhere on each; `edge` px of rolled rim. */
function sheet(s: Sheet, x0: number, h0: number, w: number, h: number, id: number, edge: number, base = 0.46): void {
  const at = 0.2 + tileHash(id, 51) * 0.6; // where the light lies
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, y, h - 1 - y);
    const [lit, dark] = [x === e || h - 1 - y === e, w - 1 - x === e || y === e];
    const d = Math.abs((x / w) * 0.6 + (y / h) * 0.4 - at);
    const t = base + (tileHash(id, 52) - 0.5) * 0.14 + (d < 0.03 && tileHash(id, 54) > 0.5 ? 0.5 : d < 0.09 ? 0.32 : d < 0.18 ? 0.14 : d > 0.4 ? -0.16 : 0) + (softNoise(mod(x0 + x, s.n), mod(h0 + y, s.n), s.n, s.n, 16, 53) - 0.5) * 0.08;
    s.put(x0 + x, top(s.n, h0 + y), cu(e < edge ? (dark && !lit ? 0.12 : 0.78) : t));
  }
}
const copperA: Paint = (g, _r, _c, n) => {
  // Panelled copper, as on an old bay window: every sheet pressed into a raised frame round a sunken field, big enough to see across a room.
  const s = new Sheet(n, rgb('#6e3a2c'));
  for (let i = 0; i < n / 48; i++) for (const [h0, h, r] of [[4, 40, 0], [46, 56, 1], [102, 40, 2]] as const) {
    const [x0, id] = [i * 48, i * 3 + r];
    sheet(s, x0 + 1, h0, 46, h, id + 60, 2);
    const [a, b] = [x0 + 9, h0 + 8]; // the sunken field: its shade and light the other way round
    for (let y = -2; y < h - 14; y++) for (let x = -2; x < 32; x++) {
      const e = Math.min(x, 29 - x, y, h - 17 - y);
      if (e < 0) s.put(a + x, top(n, b + y), cu(x === -2 + (e + 2) || h - 17 - y === e ? 0.1 : 0.95));
    }
    sheet(s, a, b, 30, h - 16, id + 160, 0, 0.38);
    for (const x of [5, 42]) for (const y of [5, h - 5]) rivet(s, x0 + x, h0 + y);
  }
  s.draw(g);
};
const copperB: Paint = (g, _r, _c, n) => {
  // Riveted plates, like the belly of a great brewing kettle: broad plates that lap over each other, a row of fat rivets along every lap.
  const s = new Sheet(n);
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 4; i++) {
    const [x0, h0] = [i * 96 + (r % 2) * 48, r * 34 + 4];
    sheet(s, x0, h0, 96, 34, i + r * 7 + 300, 1);
    for (let x = 0; x < 96; x++) for (const [d, k] of [[33, 0.66], [32, 0.82]] as const) s.mul(x0 + x, top(n, h0 + d), k); // the shadow of the plate above
    for (let x = 8; x < 96; x += 16) rivet(s, x0 + x, h0 + 5);
    for (const y of [16, 26]) rivet(s, x0 + 5, h0 + y);
  }
  s.draw(g);
};
const copperC: Paint = (g, _r, _c, n) => {
  // Weathered copper: big square sheets gone sea-green, still brown along their seams, over a foot of riveted bare copper.
  const s = new Sheet(n);
  const [deep, sea, pale] = list('#82c0b0 #98d3c2 #aee2d1') as [RGB, RGB, RGB];
  for (let r = 0; r < 3; r++) for (let i = 0; i < n / 48; i++) {
    const [x0, h0, id] = [i * 48, r * 48 + 45, i + r * 11];
    const own = (tileHash(id, 71) - 0.5) * 0.4;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const v = softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 32, 72) * 0.7 + softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 8, 73) * 0.3 + own;
      const e = Math.min(x, 47 - x, y, 47 - y);
      const worn = e < 2.5 + (softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 8, 74) - 0.35) * 9;
      const c = e === 0 ? rgb('#5b4238') : worn ? mix(CU_DEEP, CU, v * 0.8) : v > 0.62 ? pale : v < 0.36 ? deep : sea;
      s.put(x0 + x, top(n, h0 + y), c, e === 1 ? (x === 1 || y === 46 ? 1.16 : 0.84) : 1);
    }
  }
  for (let i = 0; i < 4; i++) {
    sheet(s, i * 96, 4, 96, 40, i + 400, 1);
    for (let x = 8; x < 96; x += 16) rivet(s, i * 96 + x, 37);
  }
  s.draw(g);
};

/** Per wall style: its variants: a painter, the address of a picture, or null = the wall as it is in the game now. */
const bone = (name: string): string => new URL(`./bone/${name}.png`, import.meta.url).href;
export const TRIALS: Record<string, readonly (Paint | string | null)[]> = { bone_wall: [null, bone('A'), bone('B'), bone('C')], copper_panels: [copperA, copperB, copperC] };
/** How it takes the light: [roughness, metalness]. Without a line: matt. */
export const TRIAL_SHINE: Record<string, readonly [number, number]> = { copper_panels: [0.36, 0] };

const [SLAB, OAK, COPPER] = [tone('#b3b2ba'), tone('#7d5d47', PAT.planks), tone('#ea9c72')];
COPPER.roughness = 0.35;
/** The real parts that go with a variant (its style id and number): `on(tone, w, h, out, x, y)`. */
export const TRIAL_DRESS: Record<string, DressPart> = {
  bone_wall1: (on) => { on(SLAB, 1.02, 0.07, 0.05, 0, 0); on(SLAB, 1.02, 0.08, 0.06, 0, 0.94); },
  bone_wall2: (on) => { on(OAK, 1.02, 0.1, 0.05, 0, 0); on(OAK, 1.02, 0.08, 0.06, 0, 0.94); },
  bone_wall3: (on) => void on(SLAB, 1.02, 0.07, 0.05, 0, 0),
  copper_panels0: (on) => { on(COPPER, 1.02, 0.09, 0.045, 0, 0); on(COPPER, 1.02, 0.05, 0.05, 0, 0.92); },
  copper_panels1: (on) => void on(COPPER, 1.02, 0.09, 0.045, 0, 0),
  copper_panels2: (on) => { on(COPPER, 1.02, 0.09, 0.045, 0, 0); on(COPPER, 1.02, 0.05, 0.05, 0, 0.92); },
};
