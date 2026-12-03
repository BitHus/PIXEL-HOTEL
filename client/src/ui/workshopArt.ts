// WORKSHOP ART (ui, 2 Dec): the illustrated header of each Workshop tab, CODE ART (no generator): a 144 x 48 pixel scene in
// Endesga 32 colours, drawn once into a small canvas and shown scaled up with image-rendering: pixelated (same size as the
// catalog banners, ui/shopArt.ts). Original, cozy medieval: a workbench, the carpenter's corner, the potion shelf, the forge.
// Rendering only; no canvas (tests, very old browsers) = '' and the header shows its colour plate alone.

export type WorkshopScene = 'crafting' | 'carpentry' | 'blacksmith' | 'forge';

export const SCENE_W = 144;
export const SCENE_H = 48;

/** Endesga 32 colours used here (shared/palette.ts holds the full list). */
const C = {
  ink: '#181425',
  plum: '#3e2731',
  brown: '#733e39',
  wood: '#b86f50',
  woodLt: '#e4a672',
  tan: '#ead4aa',
  rust: '#be4a2f',
  orange: '#f77622',
  ember: '#feae34',
  yellow: '#fee761',
  red: '#e43b44',
  dkred: '#a22633',
  green: '#63c74d',
  dkgreen: '#265c42',
  cyan: '#2ce8f5',
  blue: '#0099db',
  navy: '#124e89',
  steelDk: '#3a4466',
  steel: '#5a6988',
  steelLt: '#8b9bb4',
  silver: '#c0cbdc',
  night: '#262b44',
  purple: '#68386c',
  pink: '#f6757a',
  white: '#ffffff',
} as const;

type Paint = (x: number, y: number, w: number, h: number, c: string) => void;

interface Pen {
  r: Paint;
  /** A soft warm light: pixel-stepped rings, 3 alpha steps. */
  glow(cx: number, cy: number, radius: number, rgb: string, alpha: number): void;
}

function pen(g: CanvasRenderingContext2D): Pen {
  const r: Paint = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const glow = (cx: number, cy: number, radius: number, rgb: string, alpha: number): void => {
    for (let y = -radius; y <= radius; y++)
      for (let x = -radius; x <= radius; x++) {
        const d = Math.hypot(x, y) / radius;
        if (d >= 1) continue;
        const step = d < 0.4 ? 1 : d < 0.7 ? 0.6 : 0.3;
        g.fillStyle = `rgba(${rgb},${(alpha * step).toFixed(3)})`;
        g.fillRect(cx + x, cy + y, 1, 1);
      }
  };
  return { r, glow };
}

/** The back wall (dark planks with seams), a beam on top and a plank floor; `stone` = a stone wall instead (the forge). */
function room(p: Pen, stone = false): void {
  const { r } = p;
  r(0, 0, SCENE_W, SCENE_H, C.plum);
  if (stone) {
    r(0, 0, SCENE_W, 40, C.night);
    for (let y = 4; y < 40; y += 6)
      for (let x = (y / 6) % 2 === 0 ? 0 : -7; x < SCENE_W; x += 14) {
        r(x + 1, y, 12, 5, C.steelDk);
        r(x + 1, y, 12, 1, C.steel);
      }
  } else {
    for (let x = 0; x < SCENE_W; x += 12) {
      r(x, 4, 1, 36, C.ink);
      r(x + 1, 4, 1, 36, C.brown);
      if ((x / 12) % 3 === 1) r(x + 6, 14 + ((x * 7) % 15), 1, 1, C.ink);
    }
  }
  r(0, 0, SCENE_W, 4, C.brown);
  r(0, 3, SCENE_W, 1, C.ink);
  r(0, 0, SCENE_W, 1, C.wood);
  // Floor boards.
  r(0, 40, SCENE_W, 8, C.brown);
  r(0, 40, SCENE_W, 1, C.wood);
  for (let x = 5; x < SCENE_W; x += 18) r(x, 41, 1, 7, C.plum);
  r(0, 44, SCENE_W, 1, C.plum);
}

function candle(p: Pen, x: number, y: number): void {
  p.glow(x + 1, y - 4, 14, '254,174,52', 0.22);
  p.r(x, y, 3, 7, C.tan);
  p.r(x + 2, y, 1, 7, C.woodLt);
  p.r(x - 1, y + 7, 5, 1, C.steel);
  p.r(x + 1, y - 1, 1, 1, C.ink);
  p.r(x, y - 4, 3, 3, C.ember);
  p.r(x + 1, y - 5, 1, 2, C.yellow);
  p.r(x + 1, y - 3, 1, 2, C.white);
}

function lantern(p: Pen, x: number, y: number): void {
  p.r(x + 3, 4, 1, y - 4, C.ink);
  p.glow(x + 3, y + 7, 16, '254,174,52', 0.24);
  p.r(x, y, 7, 2, C.steelDk);
  p.r(x + 1, y + 2, 5, 8, C.ink);
  p.r(x + 2, y + 3, 3, 6, C.ember);
  p.r(x + 3, y + 4, 1, 3, C.yellow);
  p.r(x, y + 10, 7, 2, C.steelDk);
  p.r(x + 1, y + 2, 1, 8, C.steel);
}

/** A hand saw, blade to the right, teeth down. */
function saw(p: Pen, x: number, y: number): void {
  p.r(x, y, 6, 5, C.wood);
  p.r(x + 1, y + 1, 3, 3, C.ink);
  p.r(x, y, 6, 1, C.woodLt);
  p.r(x + 6, y, 16, 4, C.silver);
  p.r(x + 6, y, 16, 1, C.white);
  for (let i = 0; i < 8; i++) p.r(x + 6 + i * 2, y + 4, 1, 1, C.steelLt);
  p.r(x + 21, y + 1, 1, 3, C.steelLt);
}

/** A claw hammer hanging head up. */
function hammer(p: Pen, x: number, y: number): void {
  p.r(x + 3, y + 3, 2, 12, C.wood);
  p.r(x + 3, y + 3, 1, 12, C.woodLt);
  p.r(x, y, 8, 4, C.steel);
  p.r(x, y, 8, 1, C.silver);
  p.r(x - 1, y + 1, 1, 2, C.steelDk);
}

/** A work table top from x to x + w at y (top), with legs to the floor. */
function bench(p: Pen, x: number, y: number, w: number): void {
  p.r(x, y, w, 2, C.woodLt);
  p.r(x, y + 2, w, 3, C.wood);
  p.r(x, y + 5, w, 1, C.brown);
  p.r(x + 3, y + 6, 4, 40 - y - 6, C.brown);
  p.r(x + w - 7, y + 6, 4, 40 - y - 6, C.brown);
  p.r(x + 3, y + 6, 1, 40 - y - 6, C.wood);
  p.r(x + w - 7, y + 6, 1, 40 - y - 6, C.wood);
  p.r(x + 7, 33, w - 14, 2, C.plum);
}

function crate(p: Pen, x: number, y: number, s: number): void {
  p.r(x, y, s, s, C.wood);
  p.r(x, y, s, 1, C.woodLt);
  p.r(x, y, 1, s, C.woodLt);
  p.r(x + s - 1, y, 1, s, C.brown);
  p.r(x, y + s - 1, s, 1, C.brown);
  for (let i = 1; i < s - 1; i++) {
    p.r(x + i, y + i, 1, 1, C.brown);
    p.r(x + s - 1 - i, y + i, 1, 1, C.brown);
  }
}

/** A round flask with a cork and a highlight. */
function flask(p: Pen, x: number, y: number, liquid: string, dark: string): void {
  p.r(x + 3, y, 3, 2, C.wood);
  p.r(x + 3, y + 2, 3, 2, C.silver);
  p.r(x + 1, y + 4, 7, 7, liquid);
  p.r(x, y + 5, 9, 5, liquid);
  p.r(x + 1, y + 9, 7, 2, dark);
  p.r(x + 2, y + 5, 2, 2, C.white);
  p.r(x + 1, y + 11, 7, 1, C.ink);
}

function crafting(p: Pen): void {
  room(p);
  // Pegboard with tools.
  p.r(8, 8, 36, 16, C.brown);
  p.r(8, 8, 36, 1, C.wood);
  for (let x = 12; x < 44; x += 6) for (let y = 12; y < 24; y += 5) p.r(x, y, 1, 1, C.plum);
  saw(p, 11, 11);
  hammer(p, 34, 9);
  // The bench and what lies on it: a bone, a crystal, a shell, a candle.
  bench(p, 50, 28, 78);
  p.r(57, 25, 12, 2, C.tan);
  p.r(56, 24, 2, 4, C.tan);
  p.r(68, 24, 2, 4, C.tan);
  p.r(57, 26, 12, 1, C.woodLt);
  p.r(77, 21, 3, 7, C.cyan);
  p.r(76, 23, 5, 4, C.cyan);
  p.r(80, 22, 1, 6, C.blue);
  p.r(77, 22, 1, 2, C.white);
  p.r(90, 24, 9, 4, C.pink);
  p.r(91, 23, 7, 1, C.pink);
  for (let i = 0; i < 4; i++) p.r(91 + i * 2, 24, 1, 4, C.red);
  p.r(93, 28, 3, 1, C.dkred);
  // A small plank being cut.
  p.r(102, 25, 14, 3, C.wood);
  p.r(102, 25, 14, 1, C.woodLt);
  candle(p, 120, 20);
  crate(p, 133, 27, 13);
  lantern(p, 63, 6);
}

function carpentry(p: Pen): void {
  room(p);
  // A stack of planks (ends show the rings).
  for (let i = 0; i < 5; i++) {
    const y = 36 - i * 4;
    const x = 6 + (i % 2) * 3;
    p.r(x, y, 40, 4, i % 2 ? C.wood : C.woodLt);
    p.r(x, y + 3, 40, 1, C.brown);
    p.r(x, y, 3, 4, C.tan);
    p.r(x + 1, y + 1, 1, 2, C.brown);
  }
  // A sawhorse with a plank and the saw in it.
  p.r(56, 26, 40, 3, C.woodLt);
  p.r(56, 29, 40, 1, C.brown);
  for (const lx of [60, 88]) {
    p.r(lx, 30, 2, 10, C.brown);
    p.r(lx + 4, 30, 2, 10, C.brown);
    p.r(lx - 1, 30, 9, 2, C.wood);
  }
  saw(p, 68, 19);
  // Curls of shavings on the floor.
  for (const [sx, sy] of [[66, 41], [74, 43], [84, 42], [97, 44], [52, 43]] as const) {
    p.r(sx, sy, 3, 1, C.woodLt);
    p.r(sx + 1, sy - 1, 1, 1, C.tan);
  }
  // A stool half made: seat and two legs, the third leg lies next to it.
  p.r(106, 27, 20, 3, C.woodLt);
  p.r(106, 30, 20, 1, C.brown);
  p.r(108, 31, 3, 9, C.wood);
  p.r(121, 31, 3, 9, C.wood);
  p.r(112, 41, 10, 2, C.wood);
  hammer(p, 128, 24);
  lantern(p, 136, 7);
}

function blacksmith(p: Pen): void {
  room(p);
  // A shelf with three potions.
  p.r(8, 15, 58, 2, C.woodLt);
  p.r(8, 17, 58, 2, C.brown);
  p.r(12, 19, 2, 4, C.brown);
  p.r(60, 19, 2, 4, C.brown);
  flask(p, 12, 3, C.red, C.dkred);
  flask(p, 30, 3, C.blue, C.navy);
  flask(p, 48, 3, C.green, C.dkgreen);
  // The counter with the big potion for sale and a mortar.
  p.r(4, 30, 88, 2, C.woodLt);
  p.r(4, 32, 88, 8, C.wood);
  p.r(4, 32, 88, 1, C.brown);
  for (let x = 14; x < 92; x += 20) p.r(x, 33, 1, 7, C.brown);
  p.glow(40, 23, 13, '228,59,68', 0.22);
  p.r(38, 14, 4, 3, C.wood);
  p.r(38, 17, 4, 2, C.silver);
  p.r(35, 19, 10, 10, C.red);
  p.r(34, 21, 12, 6, C.red);
  p.r(35, 26, 10, 3, C.dkred);
  p.r(36, 20, 3, 3, C.white);
  p.r(35, 29, 10, 1, C.ink);
  p.r(12, 25, 12, 5, C.steelLt);
  p.r(13, 29, 10, 1, C.steel);
  p.r(12, 25, 12, 1, C.silver);
  p.r(20, 21, 2, 5, C.tan);
  candle(p, 74, 22);
  // Crossed swords (blades, then hilts) behind a shield on the wall.
  for (let i = 0; i < 14; i++) {
    p.r(101 + i * 2, 8 + i * 2, 3, 3, C.silver);
    p.r(101 + i * 2, 8 + i * 2, 1, 1, C.white);
    p.r(134 - i * 2, 8 + i * 2, 3, 3, C.silver);
  }
  for (const [hx, hy] of [[126, 34], [103, 34]] as const) {
    p.r(hx, hy, 9, 2, C.ember);
    p.r(hx + 3, hy + 2, 3, 4, C.brown);
  }
  p.r(108, 10, 22, 2, C.steel);
  p.r(106, 12, 26, 14, C.steel);
  p.r(108, 26, 22, 4, C.steel);
  p.r(112, 30, 14, 3, C.steel);
  p.r(116, 33, 6, 2, C.steel);
  p.r(108, 12, 22, 1, C.steelLt);
  p.r(106, 12, 1, 14, C.steelLt);
  p.r(117, 12, 4, 21, C.dkred);
  p.r(111, 16, 16, 3, C.dkred);
  p.r(118, 17, 2, 1, C.ember);
  p.r(134, 36, 6, 2, C.wood);
  p.r(98, 36, 6, 2, C.wood);
}

function forge(p: Pen): void {
  room(p, true);
  // The hood and the stone forge with its fire mouth.
  p.r(8, 4, 52, 6, C.steelDk);
  p.r(12, 10, 44, 4, C.steel);
  p.r(12, 10, 44, 1, C.steelLt);
  p.r(10, 14, 48, 26, C.steel);
  p.r(10, 14, 48, 1, C.steelLt);
  for (let y = 18; y < 40; y += 5) for (let x = 10 + ((y / 5) % 2) * 6; x < 56; x += 12) p.r(x, y, 1, 4, C.steelDk);
  p.glow(34, 28, 22, '247,118,34', 0.32);
  p.r(20, 20, 28, 16, C.ink);
  p.r(22, 18, 24, 2, C.ink);
  p.r(20, 30, 28, 6, C.dkred);
  p.r(22, 26, 24, 6, C.rust);
  for (const [fx, fh] of [[23, 9], [28, 12], [33, 14], [38, 11], [43, 8]] as const) {
    p.r(fx, 34 - fh, 3, fh, C.orange);
    p.r(fx + 1, 35 - fh + 2, 1, fh - 3, C.ember);
  }
  p.r(30, 27, 8, 6, C.yellow);
  p.r(32, 25, 3, 3, C.yellow);
  p.r(20, 36, 28, 2, C.steelDk);
  // The anvil on a stump, a hot bar on it and the hammer leaning on the stump.
  p.r(82, 30, 22, 10, C.brown);
  p.r(82, 30, 22, 1, C.wood);
  for (let x = 85; x < 102; x += 5) p.r(x, 32, 1, 7, C.plum);
  p.r(84, 27, 18, 3, C.steelDk);
  p.r(88, 23, 10, 4, C.steel);
  p.r(76, 18, 34, 5, C.steel);
  p.r(70, 18, 6, 3, C.steel);
  p.r(67, 18, 3, 2, C.steel);
  p.r(70, 18, 40, 1, C.silver);
  p.r(76, 22, 34, 1, C.steelDk);
  p.r(106, 15, 4, 3, C.steelLt);
  p.glow(91, 17, 9, '254,231,97', 0.28);
  p.r(84, 16, 14, 2, C.orange);
  p.r(86, 16, 9, 1, C.yellow);
  p.r(110, 22, 2, 16, C.wood);
  p.r(110, 22, 1, 16, C.woodLt);
  p.r(107, 19, 8, 4, C.steel);
  p.r(107, 19, 8, 1, C.silver);
  // A quench tub with water.
  p.r(120, 28, 20, 12, C.brown);
  p.r(120, 28, 20, 1, C.wood);
  p.r(120, 32, 20, 1, C.steelDk);
  p.r(120, 37, 20, 1, C.steelDk);
  p.r(121, 26, 18, 2, C.navy);
  p.r(123, 26, 6, 1, C.blue);
  p.r(131, 26, 3, 1, C.cyan);
}

const DRAW: Record<WorkshopScene, (p: Pen) => void> = { crafting, carpentry, blacksmith, forge };
const CACHE = new Map<WorkshopScene, string>();

/** The scene as a PNG data URL (drawn once, cached); '' without a canvas. */
export function workshopSceneUrl(scene: WorkshopScene): string {
  const hit = CACHE.get(scene);
  if (hit !== undefined) return hit;
  let url = '';
  try {
    const c = typeof document === 'undefined' ? null : document.createElement('canvas');
    const g = c?.getContext('2d') ?? null;
    if (c && g) {
      c.width = SCENE_W;
      c.height = SCENE_H;
      DRAW[scene](pen(g));
      url = c.toDataURL('image/png');
    }
  } catch {
    url = '';
  }
  CACHE.set(scene, url);
  return url;
}
