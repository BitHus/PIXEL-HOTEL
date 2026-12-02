// ROUND 7 drinks + dishes (owner 2 Dec: "the beer icon etc. is a very big thing in the game, that really has to be good").
// node art-src/ui-icons/r7-drinks.mjs [--live]   (repo root)
// The ONE family painter (family.mjs: 2 px #181425 outline, Endesga ramps [hi, base, lo], light top-left, no AA), centred by the visible box.
// Every drink FAMILY has its own silhouette + colour: ale = glass tankard (amber, overflowing foam), beer = wood stave tankard,
// stout = tall pint glass (dark, cream head), cider = squat glass beaker, mead = drinking horn, wine = stemmed goblet,
// tonic = round potion flask, porter = tall corked bottle. Dishes: plate / bowl / pot / pie / jar / skewers, each with its own shape.
// Aged / vintage / reserve = the plain drink + a wax seal (gold / red / orchid) bottom-left (`<drink>_<tier>.png`).
// Output: art-src/ui-icons/r7/<id>.png, candidates in r7/cand/. --live copies to client/src/assets/sprites/icons (old PNGs first to
// art-src/ui-icons/old/r7/, never overwritten).
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, and, not, render, toPng, recentre, S, WOOD_DK, WOOD, CREAM, GOLD, STEEL } from './family.mjs';

const W = 19, INK = 25;
const IRON = [20, 21, 22], DIRON = [21, 22, 23], GLASS = [19, 20, 21];
const AMBER = [11, 10, 9], STOUT = [5, 6, 24], CIDER = [10, 9, 1], FROST = [19, 18, 17], WINE_G = [12, 13, 14];
const TONIC = [18, 17, 16], PLUM = [28, 27, 6], FOAM = [19, 2, 3], IVORY = [2, 3, 4], BRASS = [11, 10, 1], LEAF = [12, 13, 14];
const CLAY = [1, 4, 5], CERAMIC = [19, 2, 3], CRUST = [10, 3, 4], SOUP_O = [10, 9, 1], BROWN = [3, 4, 5], RED = [8, 7, 6];
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));
const line = (set, c, x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), c); };
const below = (y0) => (x, y) => y + 0.5 >= y0;
const above = (y0) => (x, y) => y + 0.5 < y0;
// pixels added AFTER the outline, only on empty pixels (steam, sparks, frost): 1 px accents with no outline
const post = (px, c, pts) => { for (const [x, y] of pts) if (x >= 0 && y >= 0 && x < S && y < S && px[y * S + x] === -1) px[y * S + x] = c; return px; };
const steam = (px, x, y) => post(px, 20, [[x, y], [x + 1, y - 1], [x + 1, y - 2], [x, y - 3], [x, y - 4]]) && post(px, W, [[x + 1, y - 5]]);

// ===================== DRINKS =====================
// the foam head: a row of bubbles across the rim, overflowing both sides, and one drip down the front-left
const foamHead = (x0, x1, y, drip = true) => or(
  inEllipse(x0 + 2.5, y + 1, 3.6, 3.2), inEllipse((x0 + x1) / 2 - 1, y - 1, 4.4, 4), inEllipse(x1 - 2.5, y + 0.5, 3.8, 3.4),
  inRect(x0 - 1, y - 0, x1 + 1, y + 3), drip ? inRound(x0 - 1, y + 2, x0 + 2, y + 8, 1.5) : () => false,
);
const foamDots = (set, x0, x1, y) => { dots(set, W, [[x0 + 1, y - 1], [x0 + 2, y - 1], [x0 + 1, y], [(x0 + x1) / 2 - 3, y - 3], [(x0 + x1) / 2 - 2, y - 4]].map(([a, b]) => [Math.round(a), b])); dots(set, 3, [[x1 - 2, y + 2], [x1 - 5, y + 3], [x0 + 5, y + 3]]); };

// A = GLASS TANKARD (the classic beer): pale glass walls, amber beer, thick glass base, big foam head, chunky glass handle
function glassMug({ liquid = AMBER, foam = FOAM, x0 = 4, x1 = 19, top = 9, bot = 28, drip = true, hoops = false, extra = [], det = () => {} } = {}) {
  return render([
    { m: and(inRound(x1 - 3, top + 3, x1 + 9, bot - 4, 4.5), not(inRound(x1, top + 6, x1 + 5, bot - 8, 1.5))), ramp: GLASS, loW: 1 },
    { m: inRound(x0, top, x1, bot, 2), ramp: GLASS, loW: 1 },
    { m: inRect(x0 + 2, top + 2, x1 - 2, bot - 3), ramp: liquid, loW: 2, edge: null },
    ...(hoops ? [{ m: or(inRect(x0, top + 5, x1, top + 6), inRect(x0, bot - 6, x1, bot - 5)), ramp: BRASS, shade: 'flat' }] : []),
    { m: foamHead(x0, x1, top, drip), ramp: foam, loW: 1 },
    ...extra,
  ], (set, get) => {
    for (let y = top + 5; y <= bot - 5; y++) { if (get(x0 + 3, y) === liquid[1] || get(x0 + 3, y) === liquid[0]) set(x0 + 3, y, W); }
    for (let y = top + 6; y <= bot - 7; y++) if (get(x0 + 4, y) === liquid[1]) set(x0 + 4, y, liquid[0]);
    dots(set, liquid[0], [[x1 - 5, bot - 7], [x1 - 4, bot - 10], [x1 - 6, bot - 13], [x0 + 7, bot - 8]]); // bubbles
    for (let x = x0 + 2; x <= x1 - 2; x++) set(x, bot - 2, 20); // thick glass foot
    foamDots(set, x0, x1, top);
    det(set, get);
  });
}

// B = WOOD STAVE TANKARD: tapered oak body with stave lines, two iron hoops, a wood handle, foam on top
function woodMug({ wood = WOOD, foam = FOAM, hoop = IRON, x0 = 4, x1 = 19, top = 9, bot = 28, det = () => {} } = {}) {
  return render([
    { m: and(inRound(x1 - 3, top + 3, x1 + 9, bot - 4, 4.5), not(inRound(x1, top + 6, x1 + 5, bot - 8, 1.5))), ramp: wood, loW: 1 },
    { m: inPoly([[x0 + 1, top + 1], [x1 + 1, top + 1], [x1 + 2, bot + 1], [x0, bot + 1]]), ramp: wood, loW: 2 },
    { m: or(inRect(x0, top + 4, x1 + 1, top + 6), inRect(x0, bot - 5, x1 + 2, bot - 3)), ramp: hoop, loW: 1 },
    { m: foamHead(x0 + 1, x1, top, true), ramp: foam, loW: 1 },
  ], (set, get) => {
    for (const sx of [x0 + 5, x0 + 9, x0 + 13]) for (let y = top + 7; y <= bot - 6; y++) if (get(sx, y) === wood[1]) set(sx, y, wood[2]);
    for (const sx of [x0 + 5, x0 + 9, x0 + 13]) for (const y of [top + 2, top + 3, bot - 2, bot - 1]) if (get(sx, y) === wood[1]) set(sx, y, wood[2]);
    dots(set, W, [[x0 + 2, top + 5], [x0 + 3, top + 5], [x0 + 2, bot - 4]]); // hoop glints
    foamDots(set, x0 + 1, x1, top);
    det(set, get);
  });
}

// C = A with a taller body, brass hoops and a bigger overflowing head (two drips)
const glassMugC = (o = {}) => glassMug({ x0: 4, x1: 19, top: 8, bot: 29, hoops: true, ...o });

// STOUT: a tall pint glass, flared a little at the top, near-black body, thick cream head
function pint({ liquid = STOUT, foam = FOAM, det = () => {}, extra = [] } = {}) {
  const body = inPoly([[7, 8], [24, 8], [22.5, 29], [8.5, 29]]);
  return render([
    { m: body, ramp: GLASS, loW: 1 },
    { m: and(inPoly([[9, 12], [22, 12], [20.8, 27], [10.2, 27]]), below(12)), ramp: liquid, loW: 2, edge: null },
    { m: or(inRound(6, 5, 25, 12, 3), inEllipse(12, 5, 4, 3), inEllipse(19, 4.6, 4.5, 3.4)), ramp: foam, loW: 1 },
    ...extra,
  ], (set, get) => {
    for (let y = 14; y <= 24; y++) set(11, y, y < 20 ? W : liquid[0]);
    for (let x = 9; x <= 22; x++) if (get(x, 28) !== -1 && get(x, 28) !== INK) set(x, 28, 20);
    dots(set, liquid[0], [[18, 16], [17, 20], [19, 23]]);
    dots(set, W, [[9, 5], [10, 4], [11, 4], [9, 6]]); dots(set, 3, [[21, 9], [17, 10], [13, 10]]);
    det(set, get);
  });
}

// CIDER: a squat wide glass beaker, no foam, a fizz of bubbles, a slice on the rim
function beaker({ liquid = CIDER, rim = GLASS, det = () => {}, extra = [] } = {}) {
  return render([
    { m: inRound(4, 9, 25, 29, 3), ramp: rim, loW: 1 },
    { m: inRect(6, 13, 23, 26), ramp: liquid, loW: 2, edge: null },
    { m: inEllipse(14.5, 10.5, 10.6, 2.2), ramp: [liquid[0], liquid[0], liquid[1]], shade: 'flat', edge: null },
    ...extra,
  ], (set, get) => {
    for (let y = 14; y <= 24; y++) { set(7, y, W); if (y > 15 && y < 23) set(8, y, liquid[0]); }
    for (let x = 6; x <= 23; x++) set(x, 27, 20);
    dots(set, W, [[18, 22], [16, 19], [19, 16], [14, 23], [20, 20], [15, 15]]);
    det(set, get);
  });
}

// MEAD: a drinking horn on its side: ivory horn curling to a point bottom-left, a brass rim at the wide mouth, honey inside, on a brass stand
function horn({ liquid = AMBER, det = () => {} } = {}) {
  const hornM = or(inLine(5, 26, 12, 21, 3.4), inLine(12, 21, 18, 14, 6.5), inLine(17.5, 14.5, 22, 10, 10));
  return render([
    { m: or(inRect(13, 25, 25, 27), inRect(15, 21, 17, 25), inRect(21, 19, 23, 25)), ramp: BRASS, loW: 1 },
    { m: hornM, ramp: IVORY, loW: 2 },
    { m: or(inLine(10, 22.5, 14, 19, 3), inLine(15.5, 17.5, 18, 15, 3)), ramp: [4, 5, 5], shade: 'flat', edge: null },
    { m: inEllipse(23, 9, 6.5, 4.8), ramp: BRASS, loW: 1 },
    { m: inEllipse(23.3, 8.8, 4.4, 2.8), ramp: liquid, shade: 'flat', edge: null },
  ], (set, get) => {
    dots(set, W, [[21, 8], [22, 8], [23, 7], [19, 6]]); dots(set, 9, [[25, 10], [26, 9]]);
    dots(set, W, [[12, 17], [13, 16], [15, 14]]);
    det(set, get);
  });
}

// WINE: a stemmed goblet: a round cup of glass with wine, a pewter stem and a wide foot
function goblet({ liquid = WINE_G, metal = STEEL, det = () => {} } = {}) {
  return render([
    { m: or(inEllipse(16, 28, 9, 2.4), inRect(14, 19, 17, 28), inEllipse(16, 21, 3.4, 1.6)), ramp: metal, loW: 1 },
    { m: and(inEllipse(16, 9, 11, 12), below(4)), ramp: GLASS, loW: 1 },
    { m: and(inEllipse(16, 9, 9, 10), below(9)), ramp: liquid, loW: 2, edge: null },
    { m: inEllipse(16, 9.4, 8.6, 1.6), ramp: [liquid[0], liquid[0], liquid[1]], shade: 'flat', edge: null },
  ], (set, get) => {
    dots(set, W, [[8, 10], [8, 11], [9, 12], [9, 13], [10, 14], [8, 6], [9, 5]]);
    det(set, get);
  });
}

// TONIC: a round-bellied potion flask with a neck, a cork, glowing liquid and a tiny glowcap on the label
function flask({ liquid = TONIC, det = () => {} } = {}) {
  return render([
    { m: inEllipse(16, 20, 11, 10), ramp: GLASS, loW: 1 },
    { m: inRect(13, 5, 18, 12), ramp: GLASS, loW: 1 },
    { m: inRound(11, 2, 20, 6, 1.5), ramp: [3, 4, 5], loW: 1 },
    { m: and(inEllipse(16, 20, 9, 8), below(16)), ramp: liquid, shade: 'sphere', c: [14, 19, 9, 8], edge: null },
    { m: inEllipse(16, 16.4, 8, 1.3), ramp: [liquid[0], liquid[0], liquid[0]], shade: 'flat', edge: null },
  ], (set, get) => {
    dots(set, W, [[9, 15], [8, 17], [8, 18], [8, 19], [10, 14], [14, 7], [14, 8], [14, 9]]);
    dots(set, W, [[19, 20], [17, 24], [21, 23], [15, 21]]);
    det(set, get);
  });
}

// PORTER: a tall dark corked bottle with a wax-sealed cork, a cream label with a crescent moon
function bottle({ glass = PLUM, label = CERAMIC, det = () => {} } = {}) {
  return render([
    { m: or(inRound(8, 13, 23, 29, 4), inRect(13, 4, 18, 14), inPoly([[9, 15], [13, 9], [18, 9], [22, 15]])), ramp: glass, loW: 2 },
    { m: inRound(12, 1, 19, 6, 1.5), ramp: [8, 7, 6], loW: 1 },
    { m: inRound(10, 17, 21, 25, 1), ramp: label, loW: 1 },
  ], (set, get) => {
    // crescent moon on the label
    dots(set, 22, [[16, 19], [15, 20], [14, 21], [14, 22], [15, 23], [16, 23], [17, 23]]);
    dots(set, W, [[10, 15], [10, 16], [10, 26], [10, 27], [14, 6], [14, 7], [14, 8], [11, 12]]);
    det(set, get);
  });
}

// the wax seal of an aged / vintage / reserve drink: a round seal bottom-left with a raised star
const SEAL = { aged: [19, 2, 3], vintage: [8, 7, 6], reserve: [29, 28, 27] }; // R7b: aged = cream wax (gold merged with amber drinks)
function withSeal(drawFn, tier) {
  const px = drawFn();
  const c = SEAL[tier];
  const sx = 7, sy = 25, r = 4.4;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
    if (d <= r + 2.2 && d > r) px[y * S + x] = INK;
    else if (d <= r) {
      const l = (-(x + 0.5 - sx) - (y + 0.5 - sy)) / r;
      px[y * S + x] = l > 0.55 ? c[0] : l < -0.45 ? c[2] : c[1];
    }
  }
  // a little star on the seal (aged 1 dot, vintage 3, reserve the full star)
  const star = { aged: [[7, 23], [6, 24], [7, 24], [8, 24], [7, 25]], vintage: [[7, 22], [6, 23], [7, 23], [8, 23], [5, 24], [6, 24], [7, 24], [8, 24], [9, 24], [6, 25], [8, 25]], reserve: [[7, 21], [7, 22], [5, 23], [6, 23], [7, 23], [8, 23], [9, 23], [6, 24], [7, 24], [8, 24], [5, 25], [9, 25]] }[tier];
  for (const [x, y] of star) px[(y + 1) * S + x] = tier === 'aged' ? 10 : W;
  return px;
}

export const DRINKS = {
  // ALE: the iconic glass tankard: amber beer, white glint, overflowing head with a drip
  root_ale: () => glassMug({}),
  // BEER: the oak stave tankard with iron hoops (a darker, rougher beer)
  briar_beer: () => woodMug({ wood: WOOD, foam: [19, 11, 3] }),
  // STOUTS: the tall pint; pumpkin = dark brown body, cream head, a pumpkin wedge on the rim
  pumpkin_stout: () => pint({ foam: [2, 3, 4], extra: [{ m: inPoly([[20, 7], [27, 4], [28, 10]]), ramp: [10, 9, 1], loW: 1 }], det: (set) => dots(set, 13, [[26, 4], [27, 3]]) }),
  // ember stout = black body with a glowing ember core, orange-tinged head, sparks (added after the outline)
  ember_stout: () => {
    const px = pint({ liquid: [6, 24, 24], foam: [11, 10, 9], det: (set) => { dots(set, 9, [[15, 18], [16, 18], [15, 19], [16, 19], [17, 19], [16, 20], [14, 20]]); dots(set, 10, [[15, 19], [16, 19]]); dots(set, 0, [[17, 22], [14, 22], [18, 17]]); } });
    return post(post(px, 9, [[4, 4], [27, 6], [26, 1]]), 11, [[5, 1], [28, 3]]);
  },
  // CIDERS: the squat beaker; carrot = gold-orange fizz with a carrot coin on the rim
  carrot_cider: () => beaker({ extra: [{ m: inEllipse(23.5, 9, 4, 4), ramp: [10, 9, 1], loW: 1 }], det: (set) => { dots(set, 1, [[23, 9], [24, 8], [22, 10]]); dots(set, 11, [[22, 7]]); } }),
  // frost cider = pale ice-blue, ice cubes, frosted rim, snow flecks
  frost_cider: () => {
    const px = beaker({ liquid: FROST, rim: [19, 20, 20], extra: [
      { m: inRound(14, 8, 19, 13, 1), ramp: [19, 19, 20], loW: 1 },
    ], det: (set) => { dots(set, 18, [[11, 12], [18, 11]]); dots(set, 17, [[16, 22], [10, 24]]); } });
    return post(px, 20, [[3, 5], [27, 7], [26, 3], [6, 2]]);
  },
  // MEAD: the drinking horn with honey
  sweetmead: () => horn({}),
  // WINE: the goblet with green nettle wine and a nettle leaf
  nettle_wine: () => goblet({ det: (set) => { dots(set, 14, [[20, 14], [19, 15], [18, 16]]); } }),
  // TONIC: the glowing potion flask (cyan) with sparkles
  glowcap_tonic: () => post(flask({}), 18, [[4, 9], [27, 11], [26, 6], [5, 13]]),
  // PORTER: the corked plum bottle with the moon label
  moonmilk_porter: () => bottle({}),
};

export const CAND = {
  A: () => glassMug({}),
  B: () => woodMug({ wood: WOOD, foam: FOAM }),
  C: () => glassMugC({}),
};

// ===================== DISHES =====================
// a cream plate seen from the front-top: rim, a darker well, a thin front edge
const plateParts = (cy = 24, rx = 13.5, ry = 4.6, ramp = CERAMIC) => [
  { m: inEllipse(16, cy + 1.6, rx, ry), ramp: [ramp[2], ramp[2], ramp[2]], shade: 'flat' },
  { m: inEllipse(16, cy, rx, ry), ramp, loW: 1 },
  { m: inEllipse(16, cy - 0.2, rx - 3.2, ry - 1.6), ramp: [ramp[1], ramp[1], ramp[2]], shade: 'flat', edge: ramp[2] },
];
const woodPlate = (cy = 24) => plateParts(cy, 13.5, 4.6, [3, 4, 5]);
// a bowl: a round body under an elliptic rim with the contents inside
const bowlParts = ({ cy = 14, rx = 13, body = CLAY, food, foodEdge = INK, deep = 13 } = {}) => [
  { m: inRound(12, cy + deep - 2, 20, cy + deep + 1, 1), ramp: body, loW: 1 },
  { m: and(inEllipse(16, cy, rx, deep), below(cy)), ramp: body, shade: 'sphere', c: [12, cy + 3, rx, deep] },
  { m: inEllipse(16, cy, rx, 5.6), ramp: body, loW: 1 },
  { m: inEllipse(16, cy + 0.2, rx - 2.2, 3.9), ramp: food, loW: 1, edge: foodEdge },
];
// an iron pot with two ear handles
const potParts = ({ cy = 13, food = SOUP_O } = {}) => [
  { m: or(inRound(2, cy + 1, 7, cy + 6, 2), inRound(25, cy + 1, 30, cy + 6, 2)), ramp: DIRON, loW: 1 },
  { m: or(inRect(9, 26, 11, 29), inRect(21, 26, 23, 29)), ramp: DIRON, shade: 'flat' },
  { m: and(inRound(5, cy - 2, 27, 28, 6), below(cy)), ramp: [21, 22, 23], shade: 'sphere', c: [11, cy + 4, 12, 12] },
  { m: inEllipse(16, cy, 11.6, 3.8), ramp: DIRON, loW: 1 },
  { m: inEllipse(16, cy + 0.2, 9.4, 2.4), ramp: food, loW: 1 },
];

export const DISHES = {
  // ROASTED TURNIP: a whole roasted turnip (purple top, cream bottom, char marks, green sprig) on a cream plate, steam
  roasted_turnip: () => steam(render([
    ...plateParts(24),
    { m: inEllipse(16, 17, 8.5, 7.5), ramp: (x, y) => (y < 16 ? [29, 28, 27] : [19, 2, 3]), shade: 'sphere', c: [14, 15, 8, 7.5] },
    { m: or(inLine(16, 11, 16, 6, 2.6), inLine(16, 10, 20, 6, 2.6)), ramp: LEAF, loW: 1 },
  ], (set) => { dots(set, 0, [[18, 18], [19, 18], [19, 19], [20, 17], [12, 20], [13, 20], [17, 20]]); dots(set, 1, [[18, 19], [20, 16], [14, 20]]); dots(set, W, [[11, 13], [12, 12], [10, 14]]); }), 9, 7),
  // POTATO STEW: a wooden bowl of brown stew with potato chunks, a carrot coin and steam
  potato_stew: () => steam(steam(render(bowlParts({ cy: 14, body: CERAMIC, food: [1, 4, 5] }), (set) => {
    dots(set, 2, [[10, 13], [11, 13], [10, 14], [11, 14], [16, 12], [17, 12], [16, 13], [17, 13], [20, 14], [21, 14], [20, 15], [21, 15]]); dots(set, W, [[10, 13], [16, 12], [20, 14]]); dots(set, 9, [[13, 15], [14, 15], [18, 15]]); dots(set, 13, [[14, 12], [15, 12]]);
    dots(set, 3, [[7, 18], [7, 19], [8, 20]]);
  }), 11, 7), 19, 6),
  // CARROT SOUP: a cream ceramic bowl of orange soup, a swirl of cream and a herb leaf
  carrot_soup: () => steam(render(bowlParts({ cy: 14, body: CERAMIC, food: SOUP_O }), (set) => {
    dots(set, W, [[13, 13], [14, 13], [15, 13], [16, 14], [17, 14], [18, 13]]); dots(set, 13, [[15, 15], [16, 15], [20, 13], [21, 14]]); dots(set, 12, [[16, 16]]); dots(set, 3, [[24, 22], [23, 24]]);
  }), 15, 7),
  // GLOWCAP BROTH: a dark bowl of glowing cyan broth with floating mushroom caps and sparkles
  glowcap_broth: () => post(render(bowlParts({ cy: 14, body: [21, 22, 23], food: TONIC }), (set) => {
    dots(set, 27, [[11, 13], [12, 13], [12, 12], [19, 14], [20, 14], [20, 13]]); dots(set, 28, [[12, 12], [20, 13]]); dots(set, W, [[15, 13], [16, 13], [9, 18]]);
  }), 18, [[7, 6], [24, 5], [15, 4], [26, 9]]),
  // CARP STEW: a clay bowl of golden stew with a fish tail sticking up
  carp_stew: () => steam(render([
    ...bowlParts({ cy: 16, body: CLAY, food: [10, 9, 1] }),
    { m: or(inPoly([[19, 15], [22, 8], [25, 4], [24, 10]]), inPoly([[22, 8], [28, 5], [24, 10]])), ramp: [10, 1, 0], loW: 1 },
  ], (set) => { dots(set, 2, [[11, 15], [12, 15], [16, 16]]); dots(set, 13, [[14, 17]]); dots(set, 11, [[23, 6]]); }), 10, 9),
  // HEARTY HOTPOT: a black iron pot with ear handles, chunky orange stew and big steam
  hearty_hotpot: () => steam(steam(render(potParts({ cy: 13, food: [9, 1, 0] }), (set) => {
    dots(set, 2, [[12, 12], [13, 12], [19, 13], [20, 13]]); dots(set, 5, [[16, 13], [17, 12]]); dots(set, 13, [[10, 13]]); dots(set, 21, [[8, 16], [8, 17], [9, 19]]);
  }), 12, 8), 19, 7),
  // PICKLED BEETS: a glass jar with a cloth-tied lid full of magenta beet slices
  pickled_beets: () => render([
    { m: inRound(7, 9, 25, 29, 4), ramp: GLASS, loW: 1 },
    { m: inRound(9, 12, 23, 27, 3), ramp: [29, 28, 27], loW: 2, edge: null },
    { m: inRound(8, 4, 24, 9, 1.5), ramp: [8, 7, 6], loW: 1 },
    { m: inRect(10, 9, 22, 10), ramp: [2, 3, 4], shade: 'flat' },
  ], (set) => {
    for (const [x, y] of [[12, 15], [18, 17], [13, 22], [19, 23], [16, 19]]) dots(set, 27, [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]);
    for (let y = 13; y <= 25; y++) set(10, y, W); dots(set, W, [[11, 13], [10, 5], [11, 5], [12, 5]]);
  }),
  // BEET STEW: a clay bowl of deep red stew with a cream dollop and a herb
  beet_stew: () => steam(render(bowlParts({ cy: 14, body: CERAMIC, food: [8, 7, 6] }), (set) => {
    dots(set, W, [[15, 13], [16, 13], [17, 13]]); dots(set, 2, [[15, 14], [16, 14], [17, 14], [14, 13]]); dots(set, 13, [[19, 12], [20, 13]]); dots(set, 27, [[10, 14], [11, 14]]);
  }), 16, 7),
  // LEEK BROTH: a ceramic bowl of pale green broth with leek rings
  leek_broth: () => steam(render(bowlParts({ cy: 14, body: CERAMIC, food: [12, 12, 13] }), (set) => {
    for (const [x, y] of [[11, 13], [16, 12], [20, 14]]) dots(set, W, [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]);
    dots(set, 14, [[14, 14], [18, 15], [23, 13]]);
  }), 15, 7),
  // BERRY PUDDING: a domed magenta pudding on a small plate, cream poured over the top, a berry on the crown
  berry_pudding: () => render([
    ...plateParts(25, 12.5, 4),
    { m: or(and(inEllipse(16, 22, 9.5, 13), above(23)), inRect(7, 18, 25, 23)), ramp: [29, 28, 27], shade: 'sphere', c: [13, 14, 10, 10] },
    { m: or(and(inEllipse(16, 12, 7.5, 4.5)), inRound(9, 12, 12, 17, 1.4), inRound(19, 12, 22, 16, 1.4), inRound(14, 13, 17, 18, 1.4)), ramp: CERAMIC, loW: 1 },
    { m: inEllipse(16, 7, 3, 3), ramp: [8, 7, 6], shade: 'sphere', c: [15, 6, 3, 3] },
  ], (set) => { dots(set, W, [[15, 6], [12, 10], [13, 10]]); dots(set, 13, [[18, 5], [19, 5]]); }),
  // PUMPKIN PIE: a wedge slice of pumpkin pie with a crust edge and a dollop of cream on a plate
  pumpkin_pie: () => render([
    ...plateParts(25),
    { m: inPoly([[5, 21], [27, 15], [27, 22], [6, 26]]), ramp: CRUST, loW: 1 },
    { m: inPoly([[5, 21], [24, 9], [27, 15]]), ramp: [10, 9, 1], loW: 1 },
    { m: inRound(24, 9, 29, 17, 2), ramp: CRUST, loW: 1 },
    { m: inEllipse(18, 11, 3.6, 2.8), ramp: CERAMIC, loW: 1 },
  ], (set) => { dots(set, W, [[17, 10], [18, 9]]); dots(set, 4, [[10, 23], [14, 22], [18, 21], [22, 20]]); }),
  // EEL PIE: a round golden pie with two plum eel heads poking up through the lid
  eel_pie: () => render([
    { m: inRound(3, 17, 28, 28, 4), ramp: [4, 5, 6], loW: 1 },
    { m: inEllipse(15.5, 17, 12.5, 6), ramp: CRUST, loW: 1 },
    { m: or(inLine(11, 17, 9, 7, 3.4), inEllipse(9, 7, 2.6, 2.4)), ramp: [28, 27, 6], loW: 1 },
    { m: or(inLine(20, 17, 23, 6, 3.4), inEllipse(23, 6, 2.6, 2.4)), ramp: [28, 27, 6], loW: 1 },
  ], (set) => { dots(set, W, [[8, 6], [22, 5]]); dots(set, 18, [[9, 7], [23, 6]]); dots(set, 4, [[7, 19], [13, 20], [18, 19], [24, 18]]); for (let x = 4; x <= 27; x += 3) set(x, 22, 3); }),
  // ONION TART: a fluted round tart with caramelised onion rings
  onion_tart: () => render([
    { m: and(inEllipse(16, 19, 14, 9), below(17)), ramp: CRUST, loW: 1 },
    { m: inEllipse(16, 17, 14, 6.5), ramp: CRUST, loW: 1 },
    { m: inEllipse(16, 17, 11, 4.4), ramp: [11, 10, 9], loW: 1 },
  ], (set) => {
    for (const [cx, cy] of [[11, 16], [16, 18], [20, 15], [15, 15]]) dots(set, 1, [[cx, cy], [cx + 1, cy], [cx - 1, cy + 1], [cx + 2, cy + 1]]);
    for (let x = 4; x <= 28; x += 3) { set(x, 24, 4); set(x, 25, 4); }
    dots(set, W, [[6, 14], [7, 13], [9, 12]]); dots(set, 13, [[18, 17]]);
  }),
  // SUNMELON TART: a wedge of golden tart with lime-green melon slices on top
  sunmelon_tart: () => render([
    ...plateParts(25),
    { m: inPoly([[5, 21], [27, 15], [27, 22], [6, 26]]), ramp: CRUST, loW: 1 },
    { m: inPoly([[5, 21], [24, 9], [27, 15]]), ramp: [11, 10, 9], loW: 1 },
    { m: inRound(24, 9, 29, 17, 2), ramp: CRUST, loW: 1 },
    { m: or(inEllipse(14, 16, 3, 1.8), inEllipse(20, 13, 3, 1.8)), ramp: [12, 12, 13], loW: 1 },
  ], (set) => { dots(set, W, [[13, 15], [19, 12], [10, 18]]); dots(set, 4, [[10, 23], [14, 22], [18, 21], [22, 20]]); }),
  // GRILLED PERCH: a whole grilled fish on a wooden plate, grill lines, a herb sprig
  grilled_perch: () => render([
    ...woodPlate(24),
    { m: or(inEllipse(15, 18, 10, 4.8), inPoly([[23, 18], [29, 13], [28, 24]])), ramp: [20, 21, 22], loW: 1 },
    { m: inPoly([[12, 14], [17, 11], [19, 14]]), ramp: [21, 22, 23], loW: 1 },
  ], (set) => {
    for (const x of [11, 14, 17, 20]) { set(x, 16, 5); set(x - 1, 17, 5); set(x - 2, 18, 5); }
    dots(set, INK, [[8, 17]]); dots(set, W, [[7, 16], [9, 15], [10, 15]]); dots(set, 13, [[13, 22], [14, 22], [15, 23]]); dots(set, 1, [[18, 21], [19, 21]]);
  }),
  // PEPPER ROAST: a red and an orange roasted pepper with green stems on a cream plate
  pepper_roast: () => steam(render([
    ...plateParts(25),
    { m: inRound(5, 12, 15, 24, 4), ramp: [8, 7, 6], shade: 'sphere', c: [8, 15, 6, 7] },
    { m: inRound(15, 13, 26, 24, 4), ramp: [10, 9, 1], shade: 'sphere', c: [18, 16, 6, 7] },
    { m: or(inLine(10, 12, 11, 7, 2.6), inLine(21, 13, 22, 9, 2.6)), ramp: LEAF, loW: 1 },
  ], (set) => { dots(set, W, [[7, 14], [7, 15], [17, 15], [17, 16]]); dots(set, 5, [[12, 21], [22, 20]]); }), 15, 8),
  // CAP SKEWERS: two crossed wooden skewers stacked with brown mushroom caps
  cap_skewers: () => render([
    { m: or(inLine(3, 28, 29, 4, 2), inLine(4, 4, 28, 29, 2)), ramp: [3, 4, 5], shade: 'flat' },
    ...[[9, 22], [15, 16], [21, 10], [10, 10], [22, 22]].map(([x, y]) => ({ m: inEllipse(x, y, 4, 3.4), ramp: [3, 4, 5], shade: 'sphere', c: [x - 1, y - 1, 4, 3.4] })),
  ], (set) => {
    for (const [x, y] of [[9, 22], [15, 16], [21, 10], [10, 10], [22, 22]]) { dots(set, 2, [[x - 1, y + 1], [x, y + 1]]); set(x - 2, y - 1, W); }
    dots(set, 13, [[15, 13], [16, 13]]);
  }),
  // HONEYED ROOTS: glazed orange roots on a wooden plate with a honey drizzle and a drip
  honeyed_roots: () => render([
    ...woodPlate(24),
    { m: or(inLine(6, 21, 18, 16, 4.4), inLine(14, 22, 26, 17, 4.4), inLine(9, 16, 21, 12, 4.4)), ramp: [10, 9, 1], loW: 1 },
    { m: or(inLine(18, 16, 21, 12, 2), inLine(26, 17, 28, 13, 2), inLine(21, 12, 24, 8, 2)), ramp: LEAF, loW: 1 },
  ], (set) => {
    line(set, 11, 8, 19, 16, 15); line(set, 11, 16, 20, 24, 17); line(set, 11, 11, 15, 19, 12);
    dots(set, W, [[9, 19], [11, 14], [16, 20]]); dots(set, 11, [[12, 22], [12, 23]]);
  }),
};

// ===================== R7b (2 Dec, second pass on the weak drafts; these REPLACE the r1 versions above) =====================
// MEAD: a real CURVED drinking horn (crescent: wide brass-rimmed mouth top-right, tip curling up at the left), honey at the mouth, a brass band
// and a brass tip cap; no stand (the stand made it read as a torch / club)
const HORN_PTS = [[23.5, 10, 12.4], [18.5, 16.5, 10], [13, 21, 8], [8, 22.6, 6], [4.8, 20.2, 4], [3.8, 16.6, 2.6]];
const hornMask = or(...HORN_PTS.slice(1).map(([x, y, w], i) => { const [a, b, v] = HORN_PTS[i]; return or(inLine(a, b, x, y, (v + w) / 2), inEllipse(x, y, w / 2, w / 2)); }));
function horn2() {
  return render([
    { m: hornMask, ramp: [2, 3, 5], loW: 2 },
    { m: and(hornMask, inLine(13, 15.5, 19.5, 23, 2.6)), ramp: BRASS, loW: 1 },
    { m: and(hornMask, inEllipse(4.2, 17.6, 2.4, 2.6)), ramp: BRASS, shade: 'flat' },
    { m: inEllipse(23.5, 9.2, 6.6, 4.6), ramp: BRASS, loW: 1 },
    { m: inEllipse(23.8, 9.1, 5, 3.2), ramp: [11, 10, 9], shade: 'flat', edge: null },
  ], (set) => {
    dots(set, 11, [[22, 8], [23, 8], [21, 9]]); dots(set, W, [[22, 8]]);
    dots(set, W, [[15, 14], [16, 13], [10, 18], [11, 18], [7, 20]]); // ivory glints on the lit top edge
    dots(set, 4, [[19, 21], [20, 20], [10, 24], [11, 24]]); // horn grain on the shaded belly
    dots(set, 10, [[18, 13], [18, 14], [18, 15]]); // a honey drip down the mouth
  });
}

// PIE SLICE in 3/4 view: a wedge whose tip points left: the filling top face, the cut side showing crust under filling, the raised back crust
function pieSlice({ fill = [10, 9, 1], det = () => {}, extra = [] } = {}) {
  const top = inPoly([[4, 20], [18, 9], [28, 13]]);
  return render([
    ...plateParts(25, 13.5, 4.4),
    { m: inPoly([[4, 20], [28, 13], [28, 21], [4.5, 25]]), ramp: (x, y) => (y + 0.5 > 20.8 + (x - 4) * -0.21 + 2.2 ? CRUST : [fill[1], fill[1], fill[2]]), shade: 'flat' },
    { m: top, ramp: fill, loW: 1 },
    { m: or(inLine(18, 9.6, 28.4, 13.6, 3.6), inEllipse(28, 16, 2, 5.5)), ramp: CRUST, loW: 1 },
    ...extra,
  ], (set, get) => {
    dots(set, 4, [[19, 10], [22, 11], [25, 12]]); // crust crimp marks
    for (let x = 6; x <= 26; x += 4) { const y = Math.round(23.2 - (x - 4) * 0.21); if (get(x, y) === CRUST[1]) set(x, y, CRUST[0]); }
    det(set, get);
  });
}

// EEL PIE: a pewter pie dish, a golden domed lid with a crimped rim and steam slits, ONE big eel head poking out of the middle
function eelPie() {
  return steam(render([
    { m: inRound(3, 19, 28, 28, 3), ramp: [20, 21, 22], loW: 1 },
    { m: or(and(inEllipse(15.5, 19, 12.5, 8.5), above(20)), inEllipse(15.5, 19.5, 13, 4.2)), ramp: [10, 3, 4], loW: 2 },
    { m: or(inLine(14, 17, 14.5, 10, 4), inLine(14.5, 10, 17, 6.5, 4), inEllipse(19.5, 6.8, 4.4, 2.9)), ramp: [28, 27, 6], loW: 1 },
  ], (set) => {
    dots(set, 11, [[20, 5]]); dots(set, INK, [[21, 5]]); dots(set, W, [[14, 10], [14, 11], [16, 6]]); // eye + glints
    dots(set, 6, [[21, 8], [22, 8], [23, 7]]); // mouth line
    for (let x = 4; x <= 27; x += 2) set(x, 22, 4); // crimp
    dots(set, 5, [[9, 17], [10, 16], [22, 16], [23, 15]]); // slits
    dots(set, W, [[8, 13], [9, 12], [10, 12]]);
  }), 25, 9);
}

// CAP SKEWERS: ONE bold skewer (bottom-left to top-right) with three grilled mushroom caps (dome top, cream gills) and char marks
function capSkewer() {
  const caps = [[9, 22], [16, 16], [23, 10]];
  return render([
    { m: inLine(3, 29, 29, 3, 3), ramp: [2, 3, 3], shade: 'flat' },
    ...caps.flatMap(([x, y]) => [
      { m: inRound(x - 1.5, y, x + 1.5, y + 4, 1), ramp: [2, 2, 3], loW: 1 },
      { m: and(inEllipse(x, y + 1, 5.2, 5.4), above(y + 1.5)), ramp: [3, 4, 5], shade: 'sphere', c: [x - 1, y - 2, 5, 4] },
    ]),
  ], (set) => {
    for (const [x, y] of caps) { dots(set, 5, [[x - 1, y - 1], [x, y - 2], [x + 2, y - 1]]);  dots(set, 3, [[x - 3, y - 2], [x - 2, y - 3]]); dots(set, 4, [[x - 2, y + 1], [x + 2, y + 1]]); }
    dots(set, 13, [[19, 14], [20, 14], [12, 20]]); // herb flecks
  });
}

Object.assign(DRINKS, {
  sweetmead: () => horn2(),
  // ember stout: toasted cream head (not cheese yellow), a bigger glowing ember core, sparks
  ember_stout: () => {
    const px = pint({ liquid: [6, 24, 24], foam: [19, 2, 10], det: (set) => {
      dots(set, 9, [[14, 18], [15, 18], [16, 18], [14, 19], [15, 19], [16, 19], [17, 19], [15, 20], [16, 20], [15, 21], [17, 17]]); dots(set, 10, [[15, 19], [16, 19], [15, 18]]); dots(set, 11, [[15, 19]]);
      dots(set, 0, [[17, 23], [13, 22], [18, 16]]); dots(set, 9, [[21, 9], [13, 10]]);
    } });
    return post(post(px, 9, [[4, 4], [27, 6], [26, 1]]), 10, [[5, 1], [28, 3]]);
  },
});
Object.assign(DISHES, {
  pumpkin_pie: () => pieSlice({ extra: [{ m: or(inEllipse(16, 12.5, 3.6, 2.6), inEllipse(16.5, 10.2, 2, 1.8)), ramp: CERAMIC, loW: 1 }], det: (set) => dots(set, 0, [[10, 17], [22, 14]]) }),
  sunmelon_tart: () => render([
    { m: and(inEllipse(16, 19, 14, 9), below(17)), ramp: CRUST, loW: 1 },
    { m: inEllipse(16, 17, 14, 6.5), ramp: CRUST, loW: 1 },
    { m: inEllipse(16, 17, 11, 4.4), ramp: [11, 11, 10], loW: 1 },
    ...[[10, 16], [16, 15], [22, 17], [15, 19]].map(([x, y]) => ({ m: and(inEllipse(x, y, 3.2, 2.2), not(inEllipse(x, y - 0.9, 2.4, 1.6))), ramp: [12, 13, 14], shade: 'flat' })),
  ], (set) => { for (let x = 4; x <= 28; x += 3) { set(x, 24, 4); set(x, 25, 4); } dots(set, W, [[6, 14], [7, 13], [9, 12]]); dots(set, 9, [[13, 17], [19, 16]]); }),
  eel_pie: () => eelPie(),
  cap_skewers: () => capSkewer(),
});

// ---------------- write ----------------
const live = process.argv.includes('--live');
const OUTD = 'art-src/ui-icons/r7';
fs.mkdirSync(`${OUTD}/cand`, { recursive: true });
const png = (px) => PNG.sync.write(toPng(recentre(px)));
for (const [n, fn] of Object.entries(CAND)) fs.writeFileSync(`${OUTD}/cand/beer_${n}.png`, png(fn()));
const all = { ...DRINKS, ...DISHES };
for (const [id, fn] of Object.entries(DRINKS)) for (const t of ['aged', 'vintage', 'reserve']) all[`${id}_${t}`] = () => withSeal(fn, t);
// R7 first pass shipped only root_ale + 3 dishes; R7b (2 Dec) ships ALL 58 (10 drinks, 30 seal tiers, 18 dishes)
export const SHIP = Object.keys(all);
let n = 0;
for (const [id, fn] of Object.entries(all)) {
  const buf = png(fn());
  fs.writeFileSync(`${OUTD}/${id}.png`, buf);
  n++;
  if (!live || !SHIP.includes(id)) continue;
  const dst = `client/src/assets/sprites/icons/${id}.png`, old = `art-src/ui-icons/old/r7/${id}.png`;
  fs.mkdirSync('art-src/ui-icons/old/r7', { recursive: true });
  if (fs.existsSync(dst) && !fs.existsSync(old)) fs.copyFileSync(dst, old);
  fs.writeFileSync(dst, buf);
}
console.log(live ? 'live' : 'drafts', n);
