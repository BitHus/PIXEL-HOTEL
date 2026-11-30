// HUD icon set (docs/PLAN-3D-UI.md section 4): code-drawn 32 x 32 pixel icons, Endesga 32 only.
// One bold object per icon, 2 px dark outline added around the whole figure, light from the top-left.
// Run from the repo root:  node art-src/ui-icons/draw-icons.mjs [outDir [name ...]]
// Writes <outDir>/<name>.png (default client/src/assets/ui/icons). Original designs (no game copied).
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const src = fs.readFileSync('shared/src/palette.ts', 'utf8');
const PAL = [...src.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1].toLowerCase());
const S = 32;
const OUT = 25; // #181425 outline

// ---------- masks (pixel centre tests) ----------
const inEllipse = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const inRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inRound = (x0, y0, x1, y1, r) => (x, y) => {
  if (!inRect(x0, y0, x1, y1)(x, y)) return false;
  const cx = Math.min(Math.max(x + 0.5, x0 + r), x1 + 1 - r);
  const cy = Math.min(Math.max(y + 0.5, y0 + r), y1 + 1 - r);
  return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.01;
};
const inPoly = (pts) => (x, y) => {
  const px = x + 0.5, py = y + 0.5;
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inLine = (x0, y0, x1, y1, w) => (x, y) => {
  const px = x + 0.5, py = y + 0.5, dx = x1 - x0, dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
  return (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2 <= (w / 2) ** 2;
};
const or = (...fs) => (x, y) => fs.some((f) => f(x, y));
const and = (...fs) => (x, y) => fs.every((f) => f(x, y));
const not = (f) => (x, y) => !f(x, y);
const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return inPoly(pts);
};

// ---------- painter ----------
// part: { m: mask, ramp: [hi, base, lo] | (x,y)=>ramp, shade: 'bevel'|'sphere'|'flat', c: [cx,cy,rx,ry] (sphere), edge: idx|null, loW }
function render(parts, details = () => {}) {
  const px = new Array(S * S).fill(-1);
  const union = (x, y) => parts.some((p) => p.m(x, y));
  const inside = (f, x, y) => x >= 0 && y >= 0 && x < S && y < S && f(x, y);
  for (const p of parts) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!p.m(x, y)) continue;
      const ramp = typeof p.ramp === 'function' ? p.ramp(x, y) : p.ramp;
      const edge = p.edge ?? OUT;
      // an edge only where this part meets another painted part (the outer rim gets the outline)
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (p.edge !== null && nb.some(([dx, dy]) => !inside(p.m, x + dx, y + dy) && inside(union, x + dx, y + dy))) { px[y * S + x] = edge; continue; }
      let c = ramp[1];
      if (p.shade === 'sphere') {
        const [cx, cy, rx, ry] = p.c;
        const d = (-(x + 0.5 - cx) / rx - (y + 0.5 - cy) / ry) * 0.7071;
        c = d > 0.42 ? ramp[0] : d < -0.3 ? ramp[2] : ramp[1];
      } else if (p.shade !== 'flat') {
        const lo = p.loW ?? 2;
        if (!inside(p.m, x - 1, y) || !inside(p.m, x, y - 1)) c = ramp[0];
        else for (let k = 1; k <= lo; k++) if (!inside(p.m, x + k, y) || !inside(p.m, x, y + k)) c = ramp[2];
      }
      px[y * S + x] = c;
    }
  }
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c; };
  details(set, (x, y) => px[y * S + x]);
  // 2 px outline: ring 1 is 8-connected, ring 2 is 4-connected (rounder corners)
  const ring = (eight) => {
    const add = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (px[y * S + x] !== -1) continue;
      const nb = eight ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (nb.some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < S && Y < S && px[Y * S + X] !== -1; })) add.push(y * S + x);
    }
    for (const i of add) px[i] = OUT;
  };
  ring(true);
  ring(false);
  return px;
}

// ramps [hi, base, lo]
const WOOD_DK = [4, 5, 6], WOOD = [3, 4, 5], CREAM = [19, 2, 3], RED = [8, 7, 6], STEEL = [20, 21, 22], GOLD = [11, 10, 9];
const GEM = [18, 17, 16], GREEN = [12, 13, 14], PURPLE = [28, 27, 24], ORANGE = [10, 9, 0], TAN = [2, 3, 4];

const gemShape = (cx, top, w, h) => inPoly([[cx - w / 2 + 2, top], [cx + w / 2 - 2, top], [cx + w / 2, top + 2.5], [cx, top + h], [cx - w / 2, top + 2.5]]);
const gemFacets = (set, cx, top, w, h) => {
  for (let x = Math.ceil(cx - w / 2 + 1); x < cx + w / 2 - 1; x++) set(x, top + 2, 16);
  set(Math.floor(cx) - 2, top + 1, 19); set(Math.floor(cx) - 1, top + 1, 19); set(Math.floor(cx) - 2, top + 3, 19);
};

const ICONS = {
  // MENU: three thick cream bars, nothing else (A1: the disc under the button is the only plate; no second plank behind the bars)
  more: () => render([
    ...[5, 12, 19].map((y) => ({ m: inRound(4, y, 27, y + 5, 2), ramp: CREAM, loW: 1 })),
  ]),

  // SHOP: a fat red-and-cream striped awning with scallops, one gem hanging under it
  catalog: () => {
    const top = 5, bot = 16, L = (y) => 7 - ((y - top) / (bot - top)) * 5, R = (y) => 25 + ((y - top) / (bot - top)) * 5;
    const stripe = (x, y) => { const yy = Math.min(Math.max(y, top), bot); return Math.max(0, Math.min(4, Math.floor(((x + 0.5 - L(yy)) / (R(yy) - L(yy))) * 5))); };
    const body = inPoly([[7, top], [25, top], [30, bot + 1], [2, bot + 1]]);
    const scallops = or(...[0, 1, 2, 3, 4].map((i) => inEllipse(2 + 2.8 + i * 5.6, bot + 1, 2.8, 3.6)));
    const awning = or(body, scallops);
    return render([
      { m: inRound(4, 2, 27, 5, 1), ramp: WOOD_DK, edge: null, loW: 1 },
      { m: awning, ramp: (x, y) => (stripe(x, y) % 2 ? CREAM : [8, 8, 7]), loW: 1 },
      { m: gemShape(16, 23, 10, 7), ramp: GEM, shade: 'flat' },
    ], (set, get) => {
      // stripe seams and a shadow row under the rod
      for (let x = 6; x < 26; x++) if (get(x, 6) !== OUT) set(x, 6, stripe(x, 6) % 2 ? 3 : 7);
      set(16, 21, OUT); set(16, 22, OUT);
      gemFacets(set, 16, 23, 10, 7);
    });
  },

  // BUILD: one big hammer, diagonal, steel head over a wooden handle, a small orange plank behind
  build: () => {
    const C = [19.5, 11], u = [0.7071, 0.7071], v = [0.7071, -0.7071];
    const corner = (a, b) => [C[0] + a * u[0] + b * v[0], C[1] + a * u[1] + b * v[1]];
    return render([
      { m: inRound(12, 21, 29, 27, 1), ramp: ORANGE, loW: 1 },
      { m: inLine(5, 27.5, 19, 12, 4.6), ramp: WOOD_DK, loW: 1 },
      { m: inPoly([corner(-9, -4), corner(9, -4), corner(9, 4), corner(-9, 4)]), ramp: STEEL },
    ], (set, get) => {
      for (let x = 14; x < 28; x += 5) if (get(x, 24) === 9) set(x, 24, 0); // plank grain
      for (let x = 15; x < 29; x += 5) if (get(x, 25) === 9) set(x, 25, 0);
      set(17, 7, 19); set(18, 6, 19);
    });
  },

  // BAG: a backpack, front view, lighter leather, big gold buckle on the flap, darker straps
  bag: () => render([
    { m: and(inEllipse(16, 7.5, 5, 4.5), not(inEllipse(16, 7.5, 2.2, 2))), ramp: WOOD_DK, edge: null, loW: 1 },
    { m: inRound(4, 8, 27, 29, 5), ramp: WOOD },
    { m: inRound(7, 22, 24, 29, 2), ramp: WOOD, loW: 1 },
    { m: or(inRect(7, 11, 9, 28), inRect(22, 11, 24, 28)), ramp: WOOD_DK, shade: 'flat' },
    { m: inRound(4, 8, 27, 19, 5), ramp: [3, 4, 5] },
    { m: inRound(11, 14, 20, 22, 1), ramp: GOLD, loW: 1 },
  ], (set) => {
    for (let x = 14; x <= 17; x++) for (let y = 17; y <= 19; y++) set(x, y, 5);
    set(15, 18, OUT); set(16, 18, OUT);
    set(7, 11, 2); set(8, 10, 2); set(9, 10, 2);
  }),

  // QUESTS: an upright scroll with a big red wax seal
  quest: () => render([
    { m: inRect(8, 6, 23, 25), ramp: CREAM, loW: 1 },
    { m: inRound(5, 2, 26, 7, 2), ramp: TAN, loW: 1 },
    { m: inRound(5, 24, 26, 29, 2), ramp: TAN, loW: 1 },
    { m: or(inPoly([[11, 22], [15, 22], [14, 30], [12, 28], [10, 30]]), inPoly([[17, 22], [21, 22], [22, 30], [20, 28], [18, 30]])), ramp: RED, shade: 'flat' },
    { m: inEllipse(16, 20, 6, 6), ramp: [8, 7, 0], shade: 'sphere', c: [16, 20, 6, 6] },
  ], (set) => {
    for (const y of [9, 12]) for (let x = 11; x <= 20; x++) set(x, y, 31);
    for (let x = 11; x <= 16; x++) set(x, 15, 31);
    for (const [x, y] of [[14, 18], [15, 17], [16, 17]]) set(x, y, 29);
    for (const [x, y] of [[15, 20], [16, 20], [17, 20], [16, 19], [16, 21]]) set(x, y, 6);
  }),

  // SKILLS: one gold star badge
  skills: () => render([
    { m: star(16, 17, 14.5, 6.6), ramp: GOLD, loW: 1 },
    { m: inEllipse(16, 17.5, 4.2, 4.2), ramp: [10, 9, 0], shade: 'sphere', c: [16, 17.5, 4.2, 4.2] },
  ], (set) => { set(15, 6, 19); set(15, 7, 19); set(14, 8, 19); set(14, 16, 11); set(15, 15, 11); }),

  // PACKS: a wrapped purple parcel with a gold ribbon and a gem on the lid
  packs: () => render([
    { m: inRect(5, 14, 26, 29), ramp: PURPLE },
    { m: inRect(3, 10, 28, 15), ramp: PURPLE, loW: 1 },
    { m: or(inRect(14, 15, 17, 29), inRect(14, 10, 17, 14)), ramp: GOLD, loW: 1 },
    { m: gemShape(16, 2, 12, 8), ramp: GEM, shade: 'flat' },
  ], (set) => { gemFacets(set, 16, 2, 12, 8); set(6, 17, 28); }),

  // AVATAR: a green tunic on a hanger (the look)
  avatar: () => {
    const tunic = inPoly([[9, 10], [23, 10], [30, 17], [27, 21], [24, 18.5], [24, 30], [8, 30], [8, 18.5], [5, 21], [2, 17]]);
    return render([
      { m: and(inEllipse(16, 4.5, 3.2, 3.2), not(inEllipse(16, 4.5, 1.3, 1.3)), (x, y) => y < 6 || x >= 16), ramp: STEEL, shade: 'flat', edge: null },
      { m: inRect(15, 6, 17, 9), ramp: STEEL, shade: 'flat' },
      { m: tunic, ramp: GREEN },
      { m: inRound(7, 8, 25, 11, 1), ramp: WOOD_DK, loW: 1 },
      { m: inRect(8, 22, 24, 24), ramp: WOOD_DK, shade: 'flat' },
      { m: inRect(14, 21, 18, 25), ramp: GOLD, loW: 1 },
    ], (set) => {
      for (const [x, y] of [[15, 12], [16, 13], [17, 12], [16, 14]]) set(x, y, 14); // collar V
      set(16, 23, 9);
    });
  },

  // FIRST STEPS: two boot prints walking up-right
  firststeps: () => {
    const print = (cx, cy) => [
      { m: inEllipse(cx, cy, 5, 6.3), ramp: CREAM, loW: 1 },
      { m: inEllipse(cx + 0.3, cy + 9.4, 4, 2.9), ramp: CREAM, loW: 1 },
    ];
    return render([...print(9, 15.5), ...print(23, 8.5)], (set) => {
      for (const [cx, cy] of [[9, 15.5], [23, 8.5]]) for (let x = Math.ceil(cx - 2); x <= cx + 2; x++) set(x, Math.floor(cy + 2), 3);
    });
  },

  // SETTINGS: a steel cog
  settings: () => {
    const cog = (x, y) => {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, r = Math.hypot(dx, dy);
      let a = (Math.atan2(dy, dx) * 180) / Math.PI + 22.5;
      a = ((a % 45) + 45) % 45;
      return r <= 10.6 || (r <= 14.2 && Math.abs(a - 22.5) <= 9.5);
    };
    return render([
      { m: and(cog, not(inEllipse(16, 16, 4, 4))), ramp: STEEL, loW: 2 },
    ], (set) => {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (r > 4 && r <= 5.2) set(x, y, OUT); if (r > 7.6 && r <= 8.4 && x + y < 31) set(x, y, 20); }
    });
  },

  // GOLD: one big gold coin with a rim and an embossed star (the bold HUD version; coin.png stays for the old uses)
  gold: () => render([
    { m: inEllipse(16, 16, 13.5, 13.5), ramp: GOLD, shade: 'sphere', c: [16, 16, 13.5, 13.5] },
    { m: star(16, 16.5, 7, 3.2), ramp: [11, 10, 9], loW: 1, edge: 9 },
  ], (set) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 16);
      if (r > 9.6 && r <= 10.6) set(x, y, x + y < 30 ? 9 : 11);
    }
    for (const [x, y] of [[8, 7], [7, 8], [9, 6], [7, 9]]) set(x, y, 19);
  }),

  // OPEN / SHUT: a hanging wooden sign, lit green OPEN or dim red SHUT
  sign_open: () => sign('OPEN', 12, 11),
  sign_shut: () => sign('SHUT', 7, 0),

  // CRYPT RUN: potion (red flask), food (bread loaf), leave (a door with an arrow out)
  run_potion: () => render([
    { m: inRect(13, 5, 18, 13), ramp: [19, 20, 21], loW: 1 },
    { m: inEllipse(16, 20.5, 10, 9.5), ramp: (x, y) => (y < 16 ? [19, 20, 21] : [29, 8, 7]), shade: 'sphere', c: [16, 20.5, 10, 9.5], edge: null },
    { m: inRound(11, 2, 20, 6, 1), ramp: WOOD_DK, loW: 1 },
  ], (set) => {
    for (let x = 7; x <= 25; x++) set(x, 16, 7);
    for (const [x, y] of [[10, 19], [10, 20], [11, 18], [10, 21], [14, 8], [14, 9], [14, 10]]) set(x, y, 19);
  }),
  run_food: () => {
    const loaf = and(inEllipse(16, 18, 14, 10.5), (x, y) => y <= 25);
    return render([{ m: loaf, ramp: [3, 1, 0], shade: 'sphere', c: [16, 18, 14, 10.5] }], (set) => {
      for (const sx of [8, 14, 20]) for (let i = 0; i < 5; i++) { set(sx + i, 15 - i, 2); set(sx + i + 1, 15 - i, 2); set(sx + i, 16 - i, 5); }
      for (let x = 6; x <= 26; x++) set(x, 25, 5);
    });
  },
  run_leave: () => render([
    { m: or(inRect(3, 12, 19, 29), inEllipse(11.5, 12.5, 8.5, 8.5)), ramp: [22, 23, 24], loW: 1 },
    { m: or(inRect(6, 13, 16, 29), inEllipse(11.5, 13.5, 5.5, 5.5)), ramp: WOOD_DK, loW: 1 },
    { m: or(inRect(12, 17, 22, 22), inPoly([[21, 12.5], [30, 19.5], [21, 26.5]])), ramp: GREEN, loW: 1 },
  ], (set) => { set(8, 21, 10); }),
};

const FONT = {
  O: ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '#..#', '###.', '#...', '#...', '#...'],
  E: ['####', '#...', '#...', '###.', '#...', '#...', '####'],
  N: ['#..#', '##.#', '##.#', '#.##', '#.##', '#..#', '#..#'],
  S: ['.###', '#...', '#...', '.##.', '...#', '...#', '###.'],
  H: ['#..#', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  U: ['#..#', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  T: ['####', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.'],
};
function sign(word, ink, glow) {
  return render([
    { m: or(inLine(8, 1.5, 10, 9, 2), inLine(24, 1.5, 22, 9, 2)), ramp: STEEL, shade: 'flat', edge: null },
    { m: inRound(2, 9, 29, 26, 2), ramp: WOOD },
    { m: inRect(4, 12, 27, 23), ramp: [6, 6, 6], shade: 'flat' },
  ], (set) => {
    [...word].forEach((ch, i) => FONT[ch].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') set(5 + i * 6 + x, 14 + y, y === 0 && glow === 11 ? 11 : ink); })));
  });
}

// A1 optical centring: shift the figure by whole pixels so its visible bbox centre sits on the canvas centre (the 16 / 16 line).
function recentre(px) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  px.forEach((c, i) => { if (c < 0) return; const x = i % S, y = Math.floor(i / S); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  if (x1 < 0) return px;
  const dx = Math.round(S / 2 - (x0 + x1 + 1) / 2), dy = Math.round(S / 2 - (y0 + y1 + 1) / 2);
  if (!dx && !dy) return px;
  const out = new Array(S * S).fill(-1);
  px.forEach((c, i) => { if (c >= 0) out[(Math.floor(i / S) + dy) * S + ((i % S) + dx)] = c; });
  return out;
}

function write(name, px, dir) {
  px = recentre(px);
  const png = new PNG({ width: S, height: S });
  px.forEach((c, i) => {
    const o = i * 4;
    if (c < 0) { png.data[o + 3] = 0; return; }
    const h = PAL[c];
    png.data[o] = parseInt(h.slice(0, 2), 16); png.data[o + 1] = parseInt(h.slice(2, 4), 16); png.data[o + 2] = parseInt(h.slice(4, 6), 16); png.data[o + 3] = 255;
  });
  fs.writeFileSync(path.join(dir, `${name}.png`), PNG.sync.write(png));
}

const dir = process.argv[2] ?? 'client/src/assets/ui/icons';
fs.mkdirSync(dir, { recursive: true });
// Optional names after the out dir: only those icons are written (A1: regenerate only what the centring test fails).
const only = process.argv.slice(3);
const list = Object.entries(ICONS).filter(([name]) => !only.length || only.includes(name));
for (const [name, fn] of list) write(name, fn(), dir);
console.log('wrote', list.length, 'icons to', dir);
