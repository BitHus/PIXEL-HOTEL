// R11 BLOCK ICONS (artist 3 Dec): the 35 realm/room blocks as family cubes (family.mjs painter + R8 lit outline), replacing the code 'block' square
// with two dots (ICON-AUDIT r5 #14 "dirt reads as a face"). A cube seen from above-front: lit top rhombus, mid left face, dark right face,
// a per-material texture on all three faces (planks seams, brick courses, stone cracks, straw lines, soil specks, glass glints ...).
// node art-src/ui-icons/r11-blocks.mjs [outDir]   (default: client/src/assets/sprites/icons; old PNGs, if any, go to art-src/ui-icons/old/r11/)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
// critic R11: the 'lit' value floor turned every cube edge near-black (dark side faces); cubes use the one-step selective 'tone' outline
process.env.ICON_OUTLINE ??= 'tone';
const { inPoly, render, toPng, recentre } = await import('./family.mjs');

const OUTDIR = process.argv[2] ?? 'client/src/assets/sprites/icons';
const OLD = 'art-src/ui-icons/old/r11';
// palette indices
const P = { rust: 0, clay: 1, cream: 2, sand: 3, oak: 4, walnut: 5, outline: 6, crimson: 7, red: 8, orange: 9, gold: 10, butter: 11, lime: 12, green: 13, forest: 14, pine: 15,
  navy: 16, sky: 17, cyan: 18, white: 19, silver: 20, steel: 21, slate: 22, dusk: 23, night: 24, ink: 25, magenta: 26, plum: 27, orchid: 28, rose: 29, skin: 30, tan: 31 };

// geometry: top rhombus + left + right faces (2:1 iso), 28 wide
const TOP = inPoly([[16, 2], [30, 9], [16, 16], [2, 9]]);
const LEFT = inPoly([[2, 9], [16, 16], [16, 30], [2, 23]]);
const RIGHT = inPoly([[16, 16], [30, 9], [30, 23], [16, 30]]);
// face-local coords: u across (0..14), v down the face (0..14); top: u along the left-down edge, v along the right-down edge
const local = (face, x, y) => {
  const X = x + 0.5, Y = y + 0.5;
  if (face === 'L') { const u = X - 2; return [u, Y - 9 - u * 0.5]; }
  if (face === 'R') { const u = X - 16; return [u, Y - 16 + u * 0.5]; }
  // top: a = along (2,9)->(16,2) direction ... use rotated coords
  const a = (X - 16) / 14 + (Y - 2) / 7, b = -(X - 16) / 14 + (Y - 2) / 7; // 0..2 each
  return [a * 7, b * 7];
};
const hash = (x, y, s = 1) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// patterns: (face, u, v, x, y, spec) -> palette index or undefined (= keep the face colour)
const PAT = {
  plain: () => undefined,
  soil: (f, u, v, x, y, s) => (hash(x, y, 3) < 0.13 ? s.dk : hash(x, y, 5) < 0.06 ? s.lt : undefined),
  planks: (f, u, v, x, y, s) => (f === 'T' ? (Math.floor(u) % 4 === 3 ? s.dk : undefined) : Math.floor(v) % 5 === 4 ? s.dk : (Math.floor(v) % 5 === 0 && (Math.floor(u) + Math.floor(v)) % 9 === 2 ? s.dk : undefined)),
  brick: (f, u, v, x, y, s) => {
    if (f === 'T') return undefined;
    const row = Math.floor(v / 3.5);
    if (Math.floor(v) % 4 === 3) return s.mortar;
    return Math.floor(u + (row % 2) * 3) % 6 === 5 ? s.mortar : undefined;
  },
  stone: (f, u, v, x, y, s) => {
    if (f === 'T') return hash(x, y, 7) < 0.08 ? s.dk : undefined;
    const cr = (Math.abs(v - 6 - Math.sin(u * 0.9) * 1.2) < 0.55 && u > 2 && u < 11) || (Math.abs(u - 7) < 0.5 && v > 7 && v < 12);
    return cr ? s.dk : hash(x, y, 9) < 0.05 ? s.lt : undefined;
  },
  straw: (f, u, v, x, y, s) => (f === 'T' ? (Math.floor(u + v) % 3 === 0 ? s.dk : undefined) : Math.floor(u) % 3 === 1 && hash(x, 0, Math.floor(u)) < 0.8 && Math.floor(v) % 6 !== 0 ? s.dk : Math.floor(v) === 6 || Math.floor(v) === 7 ? s.band : undefined),
  wicker: (f, u, v, x, y, s) => (f === 'T' ? (Math.floor(u) % 3 === 0 ? s.dk : undefined) : Math.floor(v) % 3 === 2 ? s.dk : (Math.floor(u / 3) + Math.floor(v / 3)) % 2 === 0 && Math.floor(u) % 3 === 0 ? s.dk : undefined),
  tile: (f, u, v, x, y, s) => (Math.floor(u) % 7 === 6 || Math.floor(v) % 7 === 6 ? s.dk : undefined),
  metal: (f, u, v, x, y, s) => ((Math.floor(u) === 2 || Math.floor(u) === 11) && (Math.floor(v) === 2 || Math.floor(v) === 11) ? s.dk : f !== 'T' && Math.floor(v) === 7 ? s.dk : undefined),
  glass: (f, u, v, x, y, s) => (f === 'T' ? (Math.abs(u - 4) < 1.2 && Math.abs(v - 4) < 1.2 ? s.lt : undefined) : Math.abs(u - v + 3) < 0.8 || Math.abs(u - v - 2) < 0.5 ? s.lt : undefined),
  pane: (f, u, v, x, y, s) => (f === 'T' ? (Math.abs(u - 4) < 1 && Math.abs(v - 4) < 1 ? s.lt : undefined) : Math.floor(u) === 7 || Math.floor(v) === 7 ? s.frame : Math.abs(u - v + 2) < 0.7 && u < 7 && v < 7 ? s.lt : undefined),
  crystal: (f, u, v, x, y, s) => (f === 'T' ? (Math.abs(u - 4) < 1.2 && Math.abs(v - 4) < 1.2 ? s.lt : undefined) : (Math.abs(u - v + 4) < 0.6 && u < 6) || (Math.abs(u - v - 3) < 0.6 && u > 8) ? s.lt : Math.abs(u + v - 14) < 0.5 ? s.dk : undefined),
  rune: (f, u, v, x, y, s) => (f !== 'T' && ((Math.abs(u - 7) < 0.6 && v > 3 && v < 11) || (Math.abs(v - 5 - Math.abs(u - 7) * 0.6) < 0.5 && u > 4 && u < 10)) ? s.glow : hash(x, y, 4) < 0.05 ? s.dk : undefined),
  veins: (f, u, v, x, y, s) => (Math.abs(v - u * 0.6 - 3) < 0.45 || Math.abs(v + u * 0.4 - 11) < 0.45 ? s.dk : undefined),
  moss: (f, u, v, x, y, s) => (f === 'T' ? (hash(x, y, 11) < 0.55 ? s.moss : undefined) : v < 2.2 + hash(x, 1, 2) * 2.5 ? s.moss : PAT.stone(f, u, v, x, y, s)),
  lava: (f, u, v, x, y, s) => (Math.abs(v - 7 - Math.sin(u * 0.8) * 2) < 0.9 ? s.glow : Math.abs(u - v + 3) < 0.6 ? s.lt : undefined),
  glow: (f, u, v, x, y, s) => (f === 'T' ? undefined : (Math.floor(u) === 7 || Math.floor(v) === 7 || u < 2 || u > 12 || v < 2 || v > 12) ? s.frame : v < 5 && u < 6 ? s.lt : undefined),
  frost: (f, u, v, x, y, s) => (f !== 'T' && Math.floor(v) % 5 === 4 ? s.dk : f !== 'T' && Math.floor(u + (Math.floor(v / 5) % 2) * 3) % 7 === 6 ? s.dk : hash(x, y, 12) < 0.07 ? s.lt : undefined),
  cushion: (f, u, v, x, y, s) => (f === 'T' ? (Math.hypot(u - 7, v - 7) < 1.3 ? s.dk : undefined) : v > 9 ? s.band : v > 8 ? s.dk : undefined),
  chime: (f, u, v, x, y, s) => (f === 'R' && ((Math.abs(u - 8) < 0.6 && v > 3 && v < 10) || (Math.hypot(u - 6.5, v - 10) < 1.4)) ? s.glow : Math.floor(v) % 5 === 4 && f !== 'T' ? s.dk : undefined),
  bell: (f, u, v, x, y, s) => (f === 'T' && Math.hypot(u - 7, v - 7) < 4.6 ? (Math.hypot(u - 5.5, v - 5.5) < 1.6 ? s.lt : s.glow) : f !== 'T' && Math.floor(v) % 5 === 4 ? s.dk : undefined),
  stairs: (f, u, v, x, y, s) => (f !== 'T' && Math.floor(v) === 6 ? s.dk : f !== 'T' && Math.floor(v) % 5 === 2 && hash(x, y) < 0.5 ? s.dk : undefined),
};

// spec: [top, left, right] faces, pattern, colours used by the pattern
const B = (top, left, right, pat, extra = {}) => ({ top, left, right, pat, ...extra });
const BLOCKS = {
  dirt: B(P.tan, P.oak, P.walnut, 'soil', { dk: P.walnut, lt: P.clay }),
  rich_soil: B(P.walnut, P.walnut, P.outline, 'soil', { dk: P.ink, lt: P.green }),
  clay: B(P.clay, P.rust, P.walnut, 'tile', { dk: P.walnut }),
  thatch: B(P.butter, P.gold, P.orange, 'straw', { dk: P.orange, band: P.oak }),
  hay_bale: B(P.butter, P.gold, P.orange, 'straw', { dk: P.orange, band: P.rust }),
  wicker: B(P.sand, P.tan, P.oak, 'wicker', { dk: P.oak }),
  planks: B(P.sand, P.tan, P.oak, 'planks', { dk: P.walnut }),
  plank_stairs: B(P.sand, P.tan, P.oak, 'stairs', { dk: P.walnut }),
  oak_stairs: B(P.oak, P.walnut, P.outline, 'stairs', { dk: P.outline }),
  sandstone: B(P.cream, P.sand, P.tan, 'tile', { dk: P.tan }),
  stone: B(P.silver, P.steel, P.slate, 'stone', { dk: P.slate, lt: P.silver }),
  mossy_stone: B(P.steel, P.slate, P.dusk, 'moss', { dk: P.dusk, lt: P.steel, moss: P.green }),
  brick: B(P.clay, P.red, P.crimson, 'brick', { mortar: P.sand }),
  cinder_block: B(P.slate, P.dusk, P.night, 'brick', { mortar: P.crimson }),
  frost_brick: B(P.white, P.sky, P.navy, 'frost', { dk: P.white, lt: P.cyan }),
  marble: B(P.white, P.silver, P.steel, 'veins', { dk: P.steel }),
  obsidian: B(P.steel, P.slate, P.dusk, 'crystal', { lt: P.plum, dk: P.ink }),
  rune_stone: B(P.steel, P.slate, P.dusk, 'rune', { glow: P.cyan, dk: P.night }),
  quartz: B(P.rose, P.orchid, P.plum, 'crystal', { lt: P.white, dk: P.plum }),
  copper_plate: B(P.gold, P.orange, P.rust, 'metal', { dk: P.walnut }),
  amber_block: B(P.butter, P.gold, P.orange, 'crystal', { lt: P.white, dk: P.rust }),
  glass: B(P.cyan, P.sky, P.navy, 'glass', { lt: P.white }),
  lava_glass: B(P.orange, P.red, P.crimson, 'lava', { glow: P.butter, lt: P.gold }),
  lantern_block: B(P.oak, P.walnut, P.outline, 'glow', { frame: P.outline, lt: P.white, faceL: P.gold, faceR: P.orange }),
  song_block: B(P.cream, P.oak, P.walnut, 'chime', { dk: P.walnut, glow: P.sky }),
  spring_cushion: B(P.rose, P.red, P.crimson, 'cushion', { dk: P.crimson, band: P.gold }),
  call_bell: B(P.walnut, P.oak, P.walnut, 'bell', { glow: P.gold, lt: P.butter, dk: P.outline }),
};
for (const [c, [hi, base, lo]] of Object.entries({ red: [P.rose, P.red, P.crimson], orange: [P.butter, P.orange, P.rust], yellow: [P.butter, P.gold, P.orange], green: [P.lime, P.green, P.forest],
  blue: [P.sky, P.navy, P.night], purple: [P.orchid, P.plum, P.night], white: [P.white, P.silver, P.steel], black: [P.steel, P.dusk, P.night] })) {
  BLOCKS[`${c}_glass`] = B(hi, base, lo, 'pane', { frame: c === 'black' ? P.slate : P.outline, lt: P.white });
}

function cube(spec) {
  const face = (m, f, col) => ({
    m, shade: 'flat', edge: null,
    ramp: (x, y) => {
      if (spec.faceL && f !== 'T') {
        const [u, v] = local(f, x, y);
        if (!(Math.floor(u) === 7 || Math.floor(v) === 7 || u < 2 || u > 12 || v < 2 || v > 12)) return [0, f === 'L' ? spec.faceL : spec.faceR, 0];
      }
      const [u, v] = local(f, x, y);
      const c = PAT[spec.pat](f, u, v, x, y, spec);
      return [0, c ?? col, 0];
    },
  });
  return render([face(TOP, 'T', spec.top), face(LEFT, 'L', spec.left), face(RIGHT, 'R', spec.right)], (set, get) => {
    // a bright rim on the top's two front edges (the light catches the cube's top lip)
    for (let x = 3; x <= 29; x++) {
      const yl = Math.round(9 + (x - 2) * 0.5), yr = Math.round(16 - (x - 16) * 0.5);
      if (x < 16 && TOP(x, yl - 1)) set(x, yl - 1, spec.rim ?? lighter(spec.top));
      if (x > 16 && TOP(x, yr - 1)) set(x, yr - 1, spec.rim ?? lighter(spec.top));
    }
  });
}
const LIGHT = { [P.oak]: P.tan, [P.walnut]: P.oak, [P.clay]: P.tan, [P.butter]: P.white, [P.sand]: P.cream, [P.cream]: P.white, [P.silver]: P.white, [P.steel]: P.silver,
  [P.dusk]: P.slate, [P.white]: P.white, [P.slate]: P.steel, [P.rose]: P.skin, [P.gold]: P.butter, [P.orange]: P.gold, [P.lime]: P.white, [P.sky]: P.cyan, [P.orchid]: P.rose };
const lighter = (c) => LIGHT[c] ?? c;

fs.mkdirSync(OUTDIR, { recursive: true });
// R11b: call_bell is a real desk bell now (art-src/ui-icons/r11b-ship.mjs), the cube stays only in drafts
for (const [id, spec] of Object.entries(BLOCKS)) {
  if (id === 'call_bell' && OUTDIR.startsWith('client')) continue;
  const f = path.join(OUTDIR, `${id}.png`);
  if (OUTDIR.startsWith('client') && fs.existsSync(f)) { fs.mkdirSync(OLD, { recursive: true }); if (!fs.existsSync(path.join(OLD, `${id}.png`))) fs.copyFileSync(f, path.join(OLD, `${id}.png`)); }
  fs.writeFileSync(f, PNG.sync.write(toPng(recentre(cube(spec)))));
}
console.log('wrote', Object.keys(BLOCKS).length, 'blocks to', OUTDIR);
