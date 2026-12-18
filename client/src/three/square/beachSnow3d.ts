import type { Group } from 'three';
import { SQUARE_FESTIVALS, type PaletteName } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';

// Preserve the two paths from the boardwalk to the jetty and Nella's counter.
// A ragged drift line stops well before the wet sand and the moving surf.
export function driftAt(x: number, z: number): PaletteName {
  const edge = 2.6 + 0.62 * Math.sin(x * 0.91) + 0.25 * Math.sin(x * 2.7 + 1);
  const trail = Math.max(-4, Math.min(0, -0.62 * (z + 4)));
  const width = 0.95 + 0.17 * Math.sin(4 * z) + (z < -3.4 ? 0.64 : 0);
  const bend = Math.max(-1.5, Math.min(7.1, x));
  const market = Math.hypot(x - bend, z + 1.25 + 0.48 * Math.cos(bend)) - 0.72 - 0.14 * Math.sin(x * 3);
  const scatter = Math.sin(x * 43 + z * 7) * Math.cos(z * 51 - x * 2);
  const depth = Math.min(edge - z, Math.abs(x - trail) - width, market) + scatter * 0.23;
  if (depth < 0) return depth > -0.89 && scatter < -0.79 ? 'white' : 'cream';
  return depth < 0.28 || z < -5.6 ? 'silver' : 'white';
}

/** Give each stretch its own ground colour instead of laying a second surface over the beach. */
export function snowBeach(shore: Group) {
  const cell = 0.4;
  for (let row = 0; row < 30; row++) {
    const z = -6 + (row + 0.5) * cell;
    let start = 0;
    let color = driftAt(-12.4, z);
    for (let end = 1; end <= 63; end++) {
      const next = driftAt(-12.4 + end * cell, z);
      if (end < 63 && color === next) continue;
      const width = (end - start) * cell;
      box(shore, width, 0.62, cell, color, -12.6 + start * cell + width / 2, -0.62, z, 0);
      start = end;
      color = next;
    }
  }
}

/** Everything bakes with the existing shore. The lanterns use the square's glow material. */
export function dressShore(shore: Group, stall: Group, sign: Group) {
  const fest = SQUARE_FESTIVALS.find(f => f.season === 'midwinter');
  if (!fest) return;
  const { garland } = fest;
  const bulb = (i: number) => mat(fest.bulbs[i % fest.bulbs.length]!, 1.6);
  function rope(group: Group, y: number, z: number, pitch: number) {
    for (let i = -4; i <= 4; i++) {
      const h = y + i * i * 0.014;
      box(group, pitch + 0.03, 0.15, 0.14, garland[i % 2 ? 0 : 1], pitch * i, h, z, 0);
      if (!(i % 2)) box(group, 0.135, 0.16, 0.14, bulb(2 + i / 2), pitch * i, h - 0.14, z, 0);
    }
  }
  rope(stall, 1.78, 1.17, 0.42);
  rope(sign, -0.16, 0.22, 0.35);
  for (const side of [-1, 1]) {
    // Suspended from the awning, well above the counter.
    const x = side * 1.68;
    cyl(stall, 0.16, 0.13, 0.36, mat(fest.lantern, 1.3), x, 1.56, 1.2, 6);
    cyl(stall, 0.06, 0.23, 0.16, 'night', x, 1.92, 1.2, 6);
    cyl(stall, 0.17, 0.13, 0.07, 'walnut', x, 1.49, 1.2, 6);

    // Dressed pines sit outside the walkable sand, on the two banks of the return path.
    const px = side * 2.52;
    const z = -6.35;
    cyl(shore, 0.15, 0.19, 1, 'walnut', px, 0.12, z, 7);
    for (let i = 0; i < 3; i++) {
      const r = 1.08 - i * 0.22, y = 0.74 + i * 0.69;
      cyl(shore, 0.06, r, 1.15, fest.garland[i % 2 ? 1 : 0], px, y, z, 8);
      cyl(shore, 0.04, r * 0.75, 0.93, 'white', px, y + 0.39, z, 8);
      for (let k = -1; k <= 1; k++) {
        const a = k * 0.85 + (i % 2 ? 0.29 : -0.12);
        box(shore, 0.15, 0.16, 0.15, bulb(1 + k + i), px + Math.sin(a) * r * 0.85, y + 0.12, z + Math.cos(a) * r * 0.85, 0);
      }
    }
    const star = mat('gold', 1.7);
    box(shore, 0.45, 0.15, 0.12, star, px, 3.49, z, 0);
    box(shore, 0.15, 0.5, 0.13, star, px, 3.32, z, 0);
    // TESTER 18 DEC M4 (the tree read as a flat board side-on): the star's cross bar also runs front to back, so it is a star from every side.
    box(shore, 0.12, 0.15, 0.45, star, px, 3.49, z, 0);
  }
}
