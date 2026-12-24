// OWN WORLDS: the five wild worlds as little pixel silhouettes for the Worlds panel (drawn in code, Endesga 32 only, whole pixels, light from the
// top-left, crisp CSS scaling). Each shows the LANDMARK that stands in the real world (shared realm/gen4), so what you pick is what you find:
// island = the stone arch, valley = the crooked stone, marsh = the giant old tree, heights = the balancing rock, dunes = the banded pillars.
// No rules, nothing stored.
import { paletteColor, type PaletteName, type WorldKind } from '@pixel-hotel/shared';

export const WORLD_ART_W = 44;
export const WORLD_ART_H = 30;
type Kind = WorldKind | 'home';

const SKY: Record<Kind, readonly [PaletteName, PaletteName, PaletteName]> = {
  home: ['sky', 'cyan', 'white'],
  island: ['sky', 'cyan', 'white'],
  valley: ['cyan', 'butter', 'cream'],
  marsh: ['night', 'dusk', 'slate'],
  heights: ['slate', 'steel', 'silver'],
  dunes: ['orange', 'gold', 'butter'],
};

const cache = new Map<Kind, HTMLCanvasElement>();

function paint(kind: Kind): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WORLD_ART_W;
  c.height = WORLD_ART_H;
  const g = c.getContext('2d');
  if (!g) return c;
  const R = (x: number, y: number, w: number, h: number, col: PaletteName): void => {
    g.fillStyle = paletteColor(col);
    g.fillRect(x, y, w, h);
  };
  /** A hill: rows of whole pixels under an arc, its lit rim on the left half. */
  const hill = (cx: number, top: number, half: number, col: PaletteName, lit: PaletteName): void => {
    for (let x = Math.max(0, cx - half); x < Math.min(WORLD_ART_W, cx + half); x++) {
      const t = (x + 0.5 - cx) / half;
      const y = Math.round(WORLD_ART_H - (WORLD_ART_H - top) * Math.sqrt(Math.max(0, 1 - t * t)));
      R(x, y, 1, WORLD_ART_H - y, col);
      if (x < cx) R(x, y, 1, 1, lit);
    }
  };
  const [a, b, d] = SKY[kind];
  R(0, 0, WORLD_ART_W, 10, a);
  R(0, 10, WORLD_ART_W, 7, b);
  R(0, 17, WORLD_ART_W, 13, d);
  for (let x = 0; x < WORLD_ART_W; x += 2) { // a stepped edge between the bands
    R(x, 9, 1, 1, b);
    R(x, 16, 1, 1, d);
  }
  if (kind === 'home') {
    hill(8, 19, 16, 'forest', 'green');
    hill(30, 21, 24, 'green', 'lime');
    R(17, 14, 11, 8, 'walnut'); // the tavern
    R(17, 14, 2, 8, 'tan');
    for (let i = 0; i < 5; i++) R(19 - i, 9 + i, 7 + i * 2, 1, i < 2 ? 'rust' : 'crimson');
    R(25, 7, 2, 4, 'slate');
    R(21, 18, 3, 4, 'ink');
    R(25, 16, 2, 2, 'butter');
    for (let x = 31; x < 42; x += 3) R(x, 21, 1, 4, 'tan'); // the garden fence
    R(31, 22, 10, 1, 'tan');
  } else if (kind === 'island') {
    R(0, 22, WORLD_ART_W, 8, 'sky');
    for (let x = 2; x < WORLD_ART_W; x += 9) R(x, 25 + (x % 2), 4, 1, 'cyan');
    hill(22, 20, 19, 'cream', 'white');
    R(11, 9, 5, 13, 'steel'); // the arch
    R(27, 9, 5, 13, 'slate');
    R(12, 6, 19, 5, 'steel');
    R(11, 9, 1, 12, 'silver');
    R(12, 6, 15, 1, 'silver');
    R(16, 11, 2, 2, 'slate');
    R(25, 11, 2, 2, 'slate');
    R(13, 4, 16, 3, 'green');
    R(15, 3, 10, 1, 'lime');
    R(28, 7, 2, 4, 'green');
  } else if (kind === 'valley') {
    hill(5, 12, 17, 'forest', 'green');
    hill(42, 11, 18, 'forest', 'green');
    hill(22, 22, 40, 'green', 'lime');
    R(19, 12, 7, 11, 'steel'); // the crooked stone
    R(17, 8, 7, 5, 'steel');
    R(20, 4, 7, 5, 'steel');
    R(19, 12, 1, 10, 'silver');
    R(17, 8, 1, 4, 'silver');
    R(20, 4, 1, 4, 'silver');
    R(24, 13, 2, 10, 'slate');
    R(22, 9, 2, 4, 'slate');
    R(25, 5, 2, 4, 'slate');
    R(19, 2, 9, 2, 'green');
    R(20, 2, 5, 1, 'lime');
    for (let y = 23; y < WORLD_ART_H; y++) R(33 - (y - 23) * 2, y, 5, 1, y % 3 ? 'sky' : 'cyan'); // the river
  } else if (kind === 'marsh') {
    hill(6, 18, 14, 'pine', 'forest');
    hill(38, 17, 14, 'pine', 'forest');
    R(0, 24, WORLD_ART_W, 6, 'dusk');
    R(3, 26, 9, 1, 'steel');
    R(30, 27, 10, 1, 'steel');
    R(19, 11, 6, 14, 'plum'); // the giant old tree
    R(19, 11, 2, 14, 'walnut');
    R(16, 22, 4, 3, 'walnut');
    R(25, 22, 4, 3, 'plum');
    R(12, 12, 8, 2, 'plum');
    R(25, 10, 8, 2, 'plum');
    for (const [x, y, w] of [[8, 5, 14], [18, 2, 13], [24, 6, 13], [10, 9, 9]] as const) {
      R(x, y, w, 5, 'forest');
      R(x + 1, y, w - 5, 1, 'green');
      R(x + 2, y + 5, 1, 3, 'forest');
      R(x + w - 3, y + 5, 1, 4, 'forest');
    }
    for (const [x, y] of [[6, 20], [34, 19], [30, 22]] as const) R(x, y, 1, 1, 'butter');
    for (const x of [4, 7, 37, 40]) {
      R(x, 21, 1, 4, 'green');
      R(x, 19, 1, 2, 'walnut');
    }
  } else if (kind === 'heights') {
    hill(4, 9, 13, 'slate', 'steel');
    hill(41, 7, 14, 'slate', 'steel');
    R(37, 7, 6, 2, 'white');
    R(1, 9, 6, 1, 'white');
    hill(22, 21, 20, 'dusk', 'slate');
    R(20, 13, 4, 9, 'slate'); // the balancing rock
    R(20, 13, 1, 9, 'steel');
    R(14, 7, 17, 6, 'steel');
    R(16, 5, 12, 2, 'steel');
    R(16, 13, 11, 1, 'slate');
    R(14, 7, 1, 5, 'silver');
    R(16, 5, 9, 1, 'silver');
    R(27, 8, 4, 5, 'slate');
    R(17, 4, 8, 1, 'green');
  } else {
    R(33, 4, 5, 5, 'white'); // the low sun
    R(34, 3, 3, 7, 'white');
    hill(36, 18, 20, 'orange', 'butter');
    hill(6, 20, 20, 'orange', 'butter');
    for (const [x, y, w] of [[9, 8, 6], [18, 3, 7], [28, 10, 5]] as const) { // the banded pillars
      for (let k = y; k < 25; k++) R(x, k, w, 1, (k - y) % 6 < 3 ? 'rust' : 'crimson');
      R(x, y, 1, 25 - y, 'orange');
      R(x, y, w, 1, 'butter');
    }
    hill(22, 23, 30, 'gold', 'butter');
    R(14, 26, 12, 2, 'sky'); // the oasis
    R(15, 26, 7, 1, 'cyan');
    R(28, 20, 1, 7, 'walnut');
    R(25, 19, 7, 1, 'green');
    R(26, 18, 5, 1, 'lime');
    R(25, 20, 1, 2, 'green');
    R(31, 20, 1, 2, 'green');
  }
  return c;
}

/** The picture of a world, `scale` css px per art px. */
export function worldArt(kind: Kind, scale: number, cls = ''): HTMLCanvasElement {
  let from = cache.get(kind);
  if (!from) cache.set(kind, (from = paint(kind)));
  const c = document.createElement('canvas');
  c.width = WORLD_ART_W;
  c.height = WORLD_ART_H;
  c.getContext('2d')?.drawImage(from, 0, 0);
  c.className = `map-px ow-art ${cls}`.trim();
  c.style.width = `${WORLD_ART_W * scale}px`;
  c.style.height = `${WORLD_ART_H * scale}px`;
  c.setAttribute('aria-hidden', 'true');
  return c;
}
