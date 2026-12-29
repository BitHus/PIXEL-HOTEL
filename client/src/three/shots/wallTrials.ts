// WALLS TO CHOOSE FROM (29 Dec): three directions for each of the five weakest walls. A trial only: nothing in the game uses this file.
// e2e/tools/style-choice.mjs lays them in the running game on the real wall material. The picked ones move to room/stylePaints.ts and shell/styleDress.ts,
// then this file goes. A sheet is 384 px = 8 units, 48 px a unit; its last row is the floor line. A wall is 2.14 units (103 px) high under its plate,
// its windows stand from 1.0 to 1.9.
import { PAT } from '../nature/paint3d.ts';
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { cracks, lime, list, mod, type Paint, pick, type RGB, rgb, Sheet, top } from '../room/stylePaints.ts';
import type { DressPart } from '../room/shell/styleDress.ts';
import { tone } from '../room/shell/tones.ts';

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * Math.max(0, Math.min(1, t)))) as unknown as RGB;
/** Quiet clouds: -1, 0 or 1. */
const cloud = (x: number, y: number, n: number, cell: number, seed: number): number => {
  const v = softNoise(x, y, n, n, cell, seed) * 0.65 + softNoise(x, y, n, n, cell / 4, seed + 1) * 0.35;
  return v > 0.6 ? 1 : v < 0.38 ? -1 : 0;
};
/** Rows of big blocks, floor to beam. */
function blocks(s: Sheet, row: number, wide: number, tones: readonly RGB[], joint: RGB, seed: number): void {
  for (let y0 = 0, r = 0; y0 < 120; y0 += row, r++) {
    const count = Math.round(s.n / wide);
    const xs = Array.from({ length: count }, (_, i) => Math.round((i + (r % 2) / 2 + (tileHash(i, r, seed) - 0.5) * 0.3) * (s.n / count)));
    for (let i = 0; i < count; i++) {
      const w = (i + 1 < count ? xs[i + 1]! : xs[0]! + s.n) - xs[i]!;
      const c = pick(tones, i, r, seed + 1);
      for (let y = 0; y < row; y++) for (let x = 0; x < w; x++) {
        const edge = x === w - 1 || y === 0;
        s.put(xs[i]! + x, top(s.n, y0 + y), edge ? joint : c, edge ? 1 : y === row - 1 || x === 0 ? 1.1 : y === 1 || x === w - 2 ? 0.86 : 1 + 0.03 * cloud(mod(xs[i]! + x, s.n), y0 + y, s.n, 16, seed + 2));
      }
    }
  }
}

// ---- BONE ----
/** One old skull, 18 wide and 20 high, its chin on height y0. */
function skull(s: Sheet, cx: number, y0: number, c: RGB): void {
  for (let y = 0; y < 20; y++) for (let x = -9; x <= 9; x++) {
    const dome = (x / 9) ** 2 + ((y - 12) / 8) ** 2 <= 1;
    const jaw = y < 9 && Math.abs(x) <= (y < 2 ? 4 : 5);
    if (!dome && !jaw) continue;
    const eye = ((Math.abs(x) - 4) / 2.7) ** 2 + ((y - 10) / 2.8) ** 2 <= 1;
    const nose = Math.abs(x) <= (y === 6 ? 1 : 0) && y >= 6 && y <= 7;
    const teeth = y === 3 && Math.abs(x) <= 4;
    const k = eye || nose ? 0.24 : teeth ? 0.55 : y < 3 && x % 2 ? 0.8 : x - y < -17 ? 1.12 : x > 6 || (y < 6 && x > 3) ? 0.76 : x > 3 ? 0.9 : 1;
    s.put(cx + x, top(s.n, y0 + y), c, k);
  }
}
const OLD = list('#cfc6b2 #c5bba6 #d6cebc');
const boneA: Paint = (g, _r, _c, n) => {
  // A crypt wall of big cool blocks; every two units an arched niche with three old skulls in it. The rest stays quiet.
  const s = new Sheet(n);
  blocks(s, 21, 44, list('#989ba6 #a3a6b1 #90929f'), rgb('#4c4d57'), 3);
  for (let i = 0; i < n / 96; i++) {
    const cx = i * 96 + 48;
    for (let y = 0; y < 38; y++) for (let x = -34; x <= 34; x++) {
      const arch = (r: number): boolean => Math.abs(x) <= r && (y < 14 || (x / r) ** 2 + ((y - 14) / (r * 0.66)) ** 2 <= 1);
      if (arch(29)) s.put(cx + x, top(n, y + 5), rgb('#26252f'), y < 3 ? 1.5 : 1);
      else if (arch(34)) s.put(cx + x, top(n, y + 5), rgb('#9a9a9e'), Math.floor((Math.atan2(y - 8, x) + 7) * 4) % 2 ? 0.95 : 1.05);
    }
    for (const [dx, k] of [[-19, 0], [0, 1], [19, 2]] as const) skull(s, cx + dx, k === 1 ? 8 : 7, OLD[(i + k) % 3]!);
  }
  s.draw(g);
};
const boneB: Paint = (g, _r, _c, n) => {
  // Stacked long bones, laid like firewood: knobs at the ends, the dark between them; not one skull.
  const s = new Sheet(n, rgb('#5e5459'));
  for (let r = 0; r * 10 < 124; r++) for (let i = 0; i < 6; i++) {
    const x0 = i * 64 + (r % 2) * 32 + Math.round((tileHash(i, r, 1) - 0.5) * 8);
    const len = 60 + Math.round(tileHash(i, r, 2) * 5);
    const c = pick(OLD, i, r, 3);
    for (let x = 0; x <= len; x++) for (let y = -6; y <= 6; y++) {
      const end = Math.min(x, len - x);
      const knob = Math.min(Math.hypot(end - 4, y - 2.4), Math.hypot(end - 4, y + 2.4)) <= 3.6;
      const shaft = end >= 4 && Math.abs(y) <= (end < 9 ? 3.4 : 2.9);
      if (knob || shaft) s.put(x0 + x, top(n, r * 10 + 6 + y), c, y > 3 || (y === 2 && !knob) ? 1.1 : y < -2 ? 0.66 : y < 0 ? 0.86 : 1);
    }
  }
  s.draw(g);
};
const boneC: Paint = (g, _r, _c, n) => {
  // Inside something very large: ribs bent over dark plaster, and its spine along the foot.
  const s = new Sheet(n);
  lime(s, rgb('#746f80'), 0, 12, 0.05);
  const rib = rgb('#cfc6b2');
  for (let i = 0; i < n / 48; i++) {
    const side = i % 2 ? -1 : 1;
    for (let y = 14; y < 112; y++) {
      const t = (y - 14) / 98;
      const x0 = i * 48 + 24 + side * (Math.sin(t * Math.PI) * 13 - 8);
      const w = 4.6 - t * 1.4;
      for (let x = -7; x <= 9; x++) {
        const k = x + 0.5;
        if (Math.abs(k) <= w) s.put(Math.round(x0 + x), top(n, y), rib, k < -w + 1.6 ? 1.14 : k > w - 2 ? 0.7 : k > 0.6 ? 0.9 : 1);
        else if (k > w && k < w + 3) s.mul(Math.round(x0 + x), top(n, y), 0.7);
      }
    }
  }
  for (let i = 0; i < n / 24; i++) for (let y = 0; y < 17; y++) for (let x = 0; x < 24; x++) {
    const waist = Math.abs(x - 11.5) > 8 ? 8 : 6;
    const v = Math.abs(y - 8);
    const on = v <= waist && x < 23;
    s.put(i * 24 + x, top(n, y), on ? OLD[i % 3]! : rgb('#3a3742'), !on ? 1 : y > 12 ? 1.1 : y < 5 ? 0.72 : 1);
  }
  s.draw(g);
};

// ---- COPPER ---- There is nothing to mirror in a room, so the mirror is painted: dark, bright, dark across every sheet, with a hard edge to the light.
const [CU_DARK, CU, CU_LIT, CU_HOT] = list('#894431 #d9825f #ffbc99 #fffee9') as [RGB, RGB, RGB, RGB];
const STOPS: readonly (readonly [number, RGB])[] = [[0, CU], [0.14, CU_LIT], [0.2, CU_HOT], [0.27, CU_LIT], [0.32, CU], [0.55, CU_DARK], [0.72, CU], [0.86, CU_LIT], [0.93, CU], [1, CU_DARK]];
/** Polished copper at t (0..1) across a sheet. */
function polished(t: number): RGB {
  const at = STOPS.findIndex(([p]) => p >= t);
  if (at <= 0) return CU;
  const [[p, a], [q, b]] = [STOPS[at - 1]!, STOPS[at]!];
  return mix(a, b, (t - p) / (q - p));
}
const copperA: Paint = (g, _r, _c, n) => {
  // Tall polished sheets, one a unit, folded together in a standing seam; the light runs down each of them.
  const s = new Sheet(n);
  s.each((x, y) => {
    const [u, h] = [mod(x, 48), n - 1 - y];
    const bend = (softNoise(x, y, n, n, 48, 2) - 0.5) * 0.09; // hand-beaten: the light wavers a little
    s.put(x, y, polished(Math.max(0, Math.min(1, u / 47 + bend))));
    if (h === 46 || h === 47) s.put(x, y, h === 47 ? CU_LIT : CU_DARK);
    if (u === 47) s.put(x, y, CU_DARK, 0.8);
    if (u === 0) s.put(x, y, CU_LIT);
  });
  s.draw(g);
};
const copperB: Paint = (g, _r, _c, n) => {
  // Beaten like a brew kettle: the hammer left shallow bowls, and every one looks into another corner of the room.
  const s = new Sheet(n);
  const near = cracks(n, 32, 5);
  s.each((x, y) => {
    const [id, e, dx, dy] = near(x, y);
    const wide = softNoise(x, y, n, n, 48, 6); // broad light and dark over the whole wall
    const t = 0.5 + (wide - 0.5) * 0.9 + ((dx + dy) / 9) * 0.3 + (tileHash(id, 7) - 0.5) * 0.22;
    s.put(x, y, t < 0.5 ? mix(CU_DARK, CU, t * 2) : mix(CU, CU_LIT, (t - 0.5) * 2), e < 0.9 ? 0.88 : 1);
    if (dx + dy > 2.5 && dx + dy < 5 && Math.abs(dx - dy) < 2.5 && t > 0.74 && tileHash(id, 8) > 0.6) s.put(x, y, CU_HOT);
  });
  s.draw(g);
};
const copperC: Paint = (g, _r, _c, n) => {
  // An old roof brought indoors: sea-green where the rain ran, bare warm copper where hands and backs rub along the wall.
  const s = new Sheet(n);
  const [sea, pale, deep] = list('#8bccbc #b0eada #63a496') as [RGB, RGB, RGB];
  s.each((x, y) => {
    const [u, h] = [mod(x, 48), n - 1 - y];
    const run = softNoise(x, 0, n, n, 12, 8) * 30 + softNoise(x, 0, n, n, 48, 9) * 22; // the green comes down in runs
    const bare = 62 - run + (softNoise(x, y, n, n, 12, 10) - 0.5) * 9 - h;
    const c = bare > 3 ? polished(u / 47) : bare > 0 ? rgb('#8a6a50') : [deep, sea, pale][cloud(x, y, n, 24, 11) + 1]!;
    s.put(x, y, c, u === 47 ? 0.6 : u === 0 ? 1.18 : u === 46 ? 0.84 : 1);
  });
  s.draw(g);
};

// ---- NIGHT SKY ----
const [NIGHT, BLUE, DUSK, ROSE] = list('#2d4385 #4970c1 #9494da #fdc1d6') as [RGB, RGB, RGB, RGB];
/** One small round star; a big one has a soft ring. */
function star(s: Sheet, x: number, h: number, big: number): void {
  const y = top(s.n, h);
  const pale = rgb('#f0e6cf');
  s.put(x, y, pale);
  if (big > 0) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]] as const) s.put(x + dx, y + dy, pale);
  if (big > 1) for (const [dx, dy] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]] as const) s.put(x + dx, y + dy, rgb('#a9b3cf'));
}
/** Panelling up to 45 px in one paint, a flat field in every unit. */
function panelling(s: Sheet, c: RGB): void {
  for (let h = 0; h < 46; h++) for (let x = 0; x < s.n; x++) {
    const u = mod(x, 48);
    const [l, r, b, t] = [u - 6, 41 - u, h - 10, 39 - h];
    const e = Math.min(l, r, b, t);
    s.put(x, top(s.n, h), c, h > 43 ? 1.2 : u === 0 ? 0.7 : e < 0 ? 1 : e === 0 ? (t === 0 || l === 0 ? 0.7 : 1.15) : 0.92);
  }
}
/** Where the quiet scattered stars stand: [x, height, size]. */
const SCATTER = Array.from({ length: 58 }, (_, i) => [Math.floor(((i * 0.618034) % 1) * 384), 14 + Math.floor(tileHash(i, 21) * 88), tileHash(i, 22) > 0.86 ? 2 : tileHash(i, 22) > 0.5 ? 1 : 0] as const);
const nightA: Paint = (g, _r, _c, n) => {
  // The sky itself, floor to beam: deep blue plaster, a pale drift of milk across it, small round stars thrown at random.
  const s = new Sheet(n);
  s.each((x, y) => {
    const h = n - 1 - y;
    const band = Math.abs(h - 58 - Math.sin((x / n) * Math.PI * 4) * 22) + (softNoise(x, y, n, n, 24, 13) - 0.5) * 26;
    s.put(x, y, mix(mix(BLUE, NIGHT, h / 100), DUSK, band < 7 ? 0.42 : band < 14 ? 0.24 : band < 21 ? 0.1 : 0), 1 + 0.03 * cloud(x, y, n, 24, 15));
  });
  for (const [x, h, b] of SCATTER) star(s, x, h, b);
  s.draw(g);
};
const nightB: Paint = (g, _r, _c, n) => {
  // A painted view: dusk behind far hills, night above, a few first stars; blue panelling below.
  const s = new Sheet(n);
  s.each((x, y) => {
    const h = n - 1 - y;
    const a = (x / n) * Math.PI * 2;
    const t = (h - 46) / 56 + (softNoise(x, y, n, n, 48, 16) - 0.5) * 0.12;
    const sky = t < 0.3 ? mix(ROSE, DUSK, t / 0.3) : t < 0.62 ? mix(DUSK, BLUE, (t - 0.3) / 0.32) : mix(BLUE, NIGHT, (t - 0.62) / 0.38);
    const far = 58 + Math.sin(a * 3) * 5 + Math.sin(a * 5 + 1) * 3;
    const close = 52 + Math.sin(a * 2 + 2) * 4 + Math.sin(a * 7) * 1.5;
    s.put(x, y, h < close ? rgb('#35497a') : h < far ? rgb('#6471ad') : sky);
  });
  for (const [x, h, b] of SCATTER) if (h > 78) star(s, x, h, Math.min(1, b));
  panelling(s, rgb('#5271ad'));
  s.draw(g);
};
const nightC: Paint = (g, _r, _c, n) => {
  // A star-gazer's room: dark blue plaster with a few star pictures drawn in thin gold line; dark oak panelling below.
  const s = new Sheet(n);
  lime(s, rgb('#4060ab'), 0, 17, 0.03);
  const gold = rgb('#f2cd82');
  const drawn: readonly (readonly (readonly [number, number])[])[] = [[[10, 58], [24, 70], [40, 66], [56, 80], [78, 76]], [[118, 90], [130, 74], [150, 78], [160, 60]], [[200, 62], [218, 72], [214, 92], [238, 86], [218, 72]], [[276, 84], [292, 92], [310, 80], [306, 62], [326, 58]]];
  for (const line of drawn) line.forEach(([x, h], i) => {
    const next = line[i + 1];
    if (next) {
      const len = Math.hypot(next[0] - x, next[1] - h);
      for (let k = 4; k < len - 3; k++) s.put(Math.round(x + ((next[0] - x) * k) / len), top(n, Math.round(h + ((next[1] - h) * k) / len)), gold, 0.72);
    }
    star(s, x, h, 1 + (i % 2));
  });
  panelling(s, rgb('#8d6b5d'));
  s.draw(g);
};

// ---- BAKERY CHECK ----
const [CREAM, RED] = list('#d9d3c6 #a9564c') as [RGB, RGB];
/** Glazed tiles of w x h px in rows from height `from` up: `red` says which are red. */
function tiles(s: Sheet, w: number, h: number, rows: number, from: number, red: (i: number, j: number) => boolean, half = false): void {
  for (let j = 0; j < rows; j++) for (let i = 0; i < s.n / w; i++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const joint = x === w - 1 || y === 0;
    const glint = w > 14 && x + (h - y) > 5 && x + (h - y) < 9 && x < 7 && y > h - 7; // one short glint, high on the left
    s.put(i * w + x + (half && j % 2 ? w / 2 : 0), top(s.n, from + j * h + y), joint ? rgb('#9b8f84') : red(i, j) ? RED : CREAM, joint ? 1 : (glint ? 1.35 : y === h - 1 || x === 0 ? 1.12 : y === 1 || x === w - 2 ? 0.88 : 1) * (0.97 + tileHash(i, j, 31) * 0.06));
  }
}
const bakeryA: Paint = (g, _r, _c, n) => {
  // The same check, but big: five rows became two, brick red and cream, glazed.
  const s = new Sheet(n);
  lime(s, rgb('#d8d2c6'), 0, 8, 0.025);
  tiles(s, 24, 21, 2, 4, (i, j) => (i + j) % 2 === 0);
  s.draw(g);
};
const bakeryB: Paint = (g, _r, _c, n) => {
  // Plain cream tiles in half bond, and the check only as one row right under the shelf.
  const s = new Sheet(n);
  lime(s, rgb('#d8d2c6'), 0, 8, 0.025);
  tiles(s, 32, 11, 3, 4, () => false, true);
  tiles(s, 12, 9, 1, 37, (i) => i % 2 === 0);
  s.draw(g);
};
const bakeryC: Paint = (g, _r, _c, n) => {
  // Gingham painted on the plaster, floor to beam, like the cloth over a bread basket: broad soft bands that cross.
  const s = new Sheet(n);
  s.each((x, y) => {
    const [a, b] = [mod(x, 48) < 24, mod(n - 1 - y, 48) < 24];
    s.put(x, y, mix(CREAM, RED, a && b ? 0.72 : a || b ? 0.36 : 0), 1 + 0.025 * cloud(x, y, n, 24, 33));
  });
  s.draw(g);
};

// ---- REED ----
const DRY = list('#d4c29f #c7b594 #deccaa #bfb190');
const reedA: Paint = (g, _r, _c, n) => {
  // Fat bundles of dry reed side by side, as thick as an arm, tied to the wall in two places.
  const s = new Sheet(n);
  s.each((x, y) => {
    const u = mod(x, 16);
    const round = [0.5, 0.72, 0.9, 1.04, 1.12, 1.12, 1.06, 1.02, 1, 0.97, 0.93, 0.88, 0.82, 0.75, 0.66, 0.54][u]!;
    const stalk = tileHash(x, Math.floor((y + tileHash(x, 3) * 60) / 60), 41); // every stalk of the bundle its own shade, joint by joint
    s.put(x, y, pick(DRY, x >> 4, 42), round * (stalk > 0.72 ? 1.05 : stalk < 0.28 ? 0.92 : 1));
  });
  s.draw(g);
};
const reedB: Paint = (g, _r, _c, n) => {
  // Wattle: willow rods woven over and under upright stakes, the way a sheepfold or a barn wall is made.
  const s = new Sheet(n, rgb('#605146'));
  const rod = list('#d7ba9a #c4a88a #e4c8a8 #b79e84');
  for (let r = 0; r < 16; r++) for (let x = 0; x < n; x++) {
    const over = Math.cos(((x - 12) / 24) * Math.PI + (r % 2) * Math.PI); // 1 = in front of a stake, -1 = behind one
    const lift = Math.round(over * 0.8);
    for (let y = 0; y < 7; y++) s.put(x, top(n, r * 8 + y + lift), pick(rod, r, Math.floor(mod(x + r * 77, n) / 128), 43), [0.62, 0.84, 1, 1.05, 1.1, 1.14, 0.94][y]! * (0.86 + 0.14 * over));
  }
  // The stakes, seen where a rod goes behind them.
  for (let i = 0; i < n / 24; i++) for (let r = 0; r < 16; r++) if ((i + r) % 2 === 1) for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) s.put(i * 24 + 9 + x, top(n, r * 8 + y), rgb('#9e7e67'), [0.7, 1, 1.14, 1.06, 0.96, 0.82, 0.62][x]!);
  s.draw(g);
};
const reedC: Paint = (g, _r, _c, n) => {
  // Thatch on the wall: three deep layers of reed hanging one over the other, their ends cut straight, a shadow under every layer.
  const s = new Sheet(n);
  s.each((x, y) => {
    const h = n + 1 - y - Math.floor(tileHash(x >> 1, 45) * 3);
    const [v, layer] = [mod(h, 36), Math.floor(h / 36)]; // v = 0: the cut ends of a layer
    const stalk = tileHash(x >> 1, layer, 46);
    s.put(x, y, pick(DRY, Math.floor(mod(x + layer * 9, n) / 6), layer, 47), (v < 2 ? 1.2 : v > 31 ? 0.58 : v > 27 ? 0.78 : 1.06 - v * 0.007) * (stalk > 0.7 ? 1.06 : stalk < 0.3 ? 0.9 : 1));
  });
  s.draw(g);
};

/** Per wall style: its three variants. */
export const TRIALS: Record<string, readonly Paint[]> = {
  bone_wall: [boneA, boneB, boneC], copper_panels: [copperA, copperB, copperC], night_sky_plaster: [nightA, nightB, nightC],
  bakery_check: [bakeryA, bakeryB, bakeryC], reed_wall: [reedA, reedB, reedC],
};
/** How it takes the light: [roughness, metalness]. Without a line: matt. */
export const TRIAL_SHINE: Record<string, readonly [number, number]> = { copper_panels: [0.36, 0], bakery_check: [0.6, 0] };

const [SLAB, OAK, PLUM, NAVY, COPPER] = [tone('#7a7b84'), tone('#7d5d47', PAT.planks), tone('#4b4855'), tone('#567199', PAT.planks), tone('#c98463')];
const [SHELF, BRICKRED, ROPE, SEAGREEN] = [tone('#8a5f42', PAT.planks), tone('#944c43'), tone('#8b7355'), tone('#6d9f92')];
COPPER.roughness = 0.35;
/** The real parts that go with a variant (its style id and number): `on(tone, w, h, out, x, y)`. */
export const TRIAL_DRESS: Record<string, DressPart> = {
  bone_wall0: (on) => void on(SLAB, 1.02, 0.1, 0.05, 0, 0),
  bone_wall1: (on) => { on(SLAB, 1.02, 0.14, 0.05, 0, 0); on(OAK, 1.02, 0.09, 0.055, 0, 0.9); },
  bone_wall2: (on) => void on(PLUM, 1.02, 0.05, 0.05, 0, 0),
  copper_panels0: (on, _i, _w, post) => { on(COPPER, 1.02, 0.1, 0.045, 0, 0); on(COPPER, 1.02, 0.05, 0.035, 0, 0.94); if (!post) on(COPPER, 0.04, 2.04, 0.03, -0.5, 0.1); },
  copper_panels1: (on) => { on(OAK, 1.02, 0.14, 0.05, 0, 0); on(COPPER, 1.02, 0.06, 0.04, 0, 0.93); },
  copper_panels2: (on, _i, _w, post) => { on(COPPER, 1.02, 0.1, 0.045, 0, 0); if (!post) { on(SEAGREEN, 0.04, 1.1, 0.03, -0.5, 1.04); on(COPPER, 0.04, 0.94, 0.03, -0.5, 0.1); } },
  night_sky_plaster0: (on) => void on(OAK, 1.02, 0.14, 0.05, 0, 0),
  night_sky_plaster1: (on) => { on(NAVY, 1.02, 0.12, 0.05, 0, 0); on(NAVY, 1.02, 0.06, 0.055, 0, 0.93); },
  night_sky_plaster2: (on) => { on(OAK, 1.02, 0.12, 0.05, 0, 0); on(OAK, 1.02, 0.06, 0.055, 0, 0.93); },
  bakery_check0: (on) => { on(BRICKRED, 1.02, 0.08, 0.045, 0, 0); on(SHELF, 1.02, 0.06, 0.06, 0, 0.94); },
  bakery_check1: (on) => { on(BRICKRED, 1.02, 0.08, 0.045, 0, 0); on(SHELF, 1.02, 0.06, 0.06, 0, 0.94); },
  bakery_check2: (on) => { on(SHELF, 1.02, 0.14, 0.05, 0, 0); on(SHELF, 1.02, 0.06, 0.055, 0, 0.93); },
  reed_wall0: (on, _i, hasWindow) => { on(OAK, 1.02, 0.1, 0.05, 0, 0); for (const y of [0.4, 1.5]) if (y < 1 || !hasWindow) for (const d of [0, 0.055]) on(ROPE, 1.02, 0.045, 0.028, 0, y + d); },
  reed_wall1: (on, _i, _w, post) => { on(OAK, 1.02, 0.12, 0.05, 0, 0); on(OAK, 1.02, 0.07, 0.055, 0, 0.92); if (!post) on(OAK, 0.1, 2.0, 0.028, -0.5, 0.12); },
  reed_wall2: (on) => void on(OAK, 1.02, 0.1, 0.05, 0, 0),
};
