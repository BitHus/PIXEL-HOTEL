// THE CELLAR'S OWN PIECES (24 Dec, owner's sheet kelder): the malting floor, the fermenting vat and the wine press in the middle of the vault.
// Scenery (shared cellarFixtures.ts): no item, no work, no save. Same bench as the tavern furniture (craft.ts), so they join its one batch.
// Origin = the middle of the footprint, front = +z.
import * as THREE from 'three';
import type { CellarFixtureId } from '@pixel-hotel/shared';
import { Craft, type Tone } from './craft.ts';

/** A low stone bed in three parts (pale, golden and dark malt, as they roast), a wooden shovel left in it. 2.86 x 1.86; the sheet's kiln needs more cells. */
function maltingFloor(g: THREE.Group): void {
  const c = new Craft();
  const [kx, kz] = [1.32, 0.82];
  // The kerb: hewn stones in two shades, a bigger one on each corner.
  const row = (n: number, at: (k: number) => readonly [number, number], w: number, d: number): void => {
    for (let i = 0; i < n; i++) {
      const [x, z] = at((i + 0.5) / n - 0.5);
      c.board(w, 0.27 + (i % 2) * 0.02, d, i % 2 ? 'stone' : 'stonePale', x, 0, z, { edge: 0.035 });
    }
  };
  for (const s of [-1, 1]) {
    const [lx, lz] = [kx * 2 - 0.26, kz * 2 - 0.26];
    row(6, (k) => [k * lx, s * kz], lx / 6 - 0.008, 0.2);
    row(4, (k) => [s * kx, k * lz], 0.2, lz / 4 - 0.008);
    for (const t of [-1, 1]) c.board(0.27, 0.35, 0.27, 'stone', s * kx, 0, t * kz, { edge: 0.045 });
    row(3, (k) => [s * 0.42, k * (lz + 0.04)], 0.11, lz / 3 - 0.008);
  }
  for (const [x, half, tone] of [[-0.85, 0.36, 'pale'], [0, 0.36, 'amber'], [0.85, 0.36, 'walnut']] as const) {
    c.board(half * 2 + 0.06, 0.19, kz * 2 - 0.16, tone, x, 0.02, 0, { edge: 0 });
    c.fleece(x, Array.from({ length: 10 }, (_, i) => {
      const k = 1 - (2 * i) / 9;
      return [0.205 + 0.05 * (1 - k * k) + (i % 2 ? 0.035 : 0), k * (kz - 0.13), half] as const;
    }), 0.05, 7, tone);
  }
  // The shovel stands in the dark malt and leans on the kerb.
  c.at([0.95, 0.1, 0.42], [0.42, 0, -0.1], 1, () => {
    c.sawn([[-0.13, 0.1], [0, 0], [0.13, 0.1], [0.14, 0.4], [0.05, 0.47], [-0.05, 0.47], [-0.14, 0.4]], 0.055, 'honey', 0, 0, 0, { edge: 0.018 });
    c.board(0.065, 0.72, 0.06, 'honey', 0, 0.42, 0, { edge: 0.018, grain: 'y' });
    c.board(0.22, 0.065, 0.07, 'oak', 0, 1.12, 0, { edge: 0.02 });
  });
  c.finish(g);
}

/** An open stave vat full of white foam, two iron hoops, a stool of two steps in front of it. 2 x 2 cells, 1.4 high (chin of a doll). */
function fermentingVat(g: THREE.Group): void {
  const c = new Craft();
  const n = 18;
  c.at([0, 0, -0.21], [0, 0, 0], 1, () => {
    c.turn([[0, 0], [0.68, 0], [0.77, 1.14], [0.69, 1.14], [0.68, 1.04], [0, 1.04]], n, 'vatOak', 0, 0, 0, { staves: true });
    c.band(0.697, 0.17, 0.3, 0.03, n, 'ironDark', 0, 0, 0, 0.707);
    c.band(0.756, 0.88, 1.01, 0.03, n, 'ironDark', 0, 0, 0, 0.766);
    // The foam: one soft crown of a few big domes that run into each other and stay inside the rim.
    c.turn([[0.67, 1.05], [0.6, 1.17], [0.35, 1.24], [0, 1.26]], 14, 'foam');
    for (const [i, [r, h]] of ([[0.42, 0.13], [0.46, 0.09], [0.4, 0.15], [0.45, 0.1], [0.42, 0.13], [0.46, 0.08], [0.08, 0.2]] as const).entries()) {
      const a = i * 1.047 + 0.2;
      const k = 0.27 + (i % 3) * 0.02;
      c.turn([[k, 0], [k * 0.88, 0.045], [k * 0.5, 0.1], [0, 0.115]], 10, 'foam', Math.cos(a) * r * 0.86, 1.06 + h, Math.sin(a) * r);
    }
  });
  // The stool: from its top step you look over the rim.
  for (const s of [-1, 1]) {
    c.board(0.09, 0.4, 0.15, 'chestnut', s * 0.25, 0, 0.61, { edge: 0.02, grain: 'y' });
    c.board(0.09, 0.19, 0.15, 'chestnut', s * 0.25, 0, 0.86, { edge: 0.02, grain: 'y' });
  }
  c.board(0.66, 0.08, 0.22, 'oak', 0, 0.39, 0.62, { edge: 0.024, streaks: 2 });
  c.board(0.66, 0.08, 0.24, 'oak', 0, 0.18, 0.86, { edge: 0.024, streaks: 2 });
  c.finish(g);
}

/** The press: a slatted basket of grapes between two posts, an iron screw through the crossbeam, a long handle with ball ends. 1 cell, 1.6 high. */
function winePress(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) {
    c.board(0.17, 0.13, 0.9, 'chestnut', s * 0.37, 0, 0, { edge: 0.03 });
    c.board(0.15, 1.1, 0.17, 'oak', s * 0.38, 0.12, 0, { edge: 0.025, grain: 'y' });
    c.board(0.19, 0.13, 0.22, 'chestnut', s * 0.38, 1.02, 0, { edge: 0.025 });
  }
  c.board(0.92, 0.1, 0.66, 'oak', 0, 0.13, 0, { edge: 0.025, streaks: 3 });
  c.board(0.94, 0.17, 0.2, 'oak', 0, 1.13, 0, { edge: 0.035, streaks: 2 });
  // The basket: a stave tub with dark gaps, two hoops.
  c.turn([[0, 0.22], [0.27, 0.22], [0.27, 0.6], [0, 0.6]], 12, 'dark');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.at([Math.cos(a) * 0.285, 0.21, Math.sin(a) * 0.285], [0, Math.PI / 2 - a, 0], 1, () => c.board(0.112, 0.43, 0.04, i % 3 ? 'vatOak' : 'oak', 0, 0, 0, { edge: 0, grain: 'y' }));
  }
  for (const y of [0.29, 0.5]) c.band(0.303, y, y + 0.055, 0.018, 12, 'ironDark');
  // Grapes heaped over the rim, pressed under a round board.
  const grapes: readonly Tone[] = ['plum', 'beet', 'plum'];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = 0.06 + 0.17 * Math.sqrt((i + 0.5) / 11);
    c.turn([[0, 0], [0.066, 0.035], [0.066, 0.075], [0, 0.115]], 6, grapes[i % 3]!, Math.cos(a) * r, 0.6 + (0.24 - r) * 0.12, Math.sin(a) * r);
  }
  c.turn([[0, 0.69], [0.17, 0.69], [0.17, 0.755], [0, 0.755]], 10, 'chestnut');
  // The screw with its thread, and the handle on top.
  c.turn([[0.045, 0.75], [0.06, 0.8], [0.045, 0.85], [0.06, 0.9], [0.045, 0.95], [0.06, 1.0], [0.045, 1.05], [0.06, 1.1], [0.045, 1.14]], 8, 'ironDark', 0, 0, 0);
  c.turn([[0.055, 1.29], [0.055, 1.42], [0.095, 1.44], [0.095, 1.58], [0.05, 1.61], [0, 1.61]], 8, 'iron', 0, 0, 0, { tones: ['ironDark', 'chestnut', 'chestnut', 'chestnut', 'chestnut'] });
  c.at([0, 1.51, 0], [0, 0.5, 0], 1, () => {
    c.beam([-0.38, 0, 0], [0.38, 0, 0], 0.065, 0.065, 'oak', { edge: 0.02 });
    for (const s of [-1, 1]) c.turn([[0, -0.06], [0.055, -0.035], [0.055, 0.035], [0, 0.06]], 7, 'chestnut', s * 0.39, 0, 0, { rot: [0, 0, Math.PI / 2] });
  });
  c.finish(g);
}

/** Radius and height of a great cask's belly along its length (1.72 long). */
const GREAT: readonly (readonly [number, number])[] = [[0.6, 0], [0.69, 0.38], [0.72, 0.86], [0.69, 1.34], [0.6, 1.72]];
/** The two great ageing casks: 1.45 thick, on a heavy cradle, heads and taps to the room (-x), the far head to the wall. 2 x 3 cells, 2.04 high. */
function greatCasks(g: THREE.Group): void {
  const c = new Craft();
  const n = 18;
  const cy = 1.1;
  // The cradle: two thick beams under both casks, sawn saddles, wedges between and outside.
  for (const x of [-0.5, 0.5]) {
    c.board(0.26, 0.24, 2.96, 'chestnut', x, 0, 0, { edge: 0.035, streaks: 2 });
    for (const s of [-1, 1]) {
      const bow = Array.from({ length: 7 }, (_, i) => {
        const a = -Math.PI / 2 + ((i - 3) / 3) * 0.78;
        return [Math.cos(a) * 0.695, cy + Math.sin(a) * 0.695] as const;
      });
      c.sawn([[-0.66, 0.2], [0.66, 0.2], [0.66, 0.68], ...bow.reverse(), [-0.66, 0.68]], 0.22, 'oak', x, 0, s * 0.735, { rot: [0, -Math.PI / 2, 0], edge: 0.03, grain: 'x' });
    }
  }
  // The frame of the sheet: a post at each end, a heavy beam over the casks with keyed ends.
  for (const z of [-1.4, 1.4]) c.board(0.24, 1.72, 0.17, 'chestnut', 0.05, 0.2, z, { edge: 0.03, grain: 'y' });
  c.board(0.24, 0.17, 2.98, 'oak', 0.05, 1.84, 0, { edge: 0.035, streaks: 2 });
  for (const z of [-1.4, 1.4]) c.board(0.32, 0.23, 0.19, 'chestnut', 0.05, 1.81, z, { edge: 0.035 });
  for (const [s, tone] of [[-1, 'vatOak'], [1, 'oak']] as const) {
    c.at([0.96, cy, s * 0.735], [0, 0, Math.PI / 2], 1, () => {
      c.turn([[0, 0.05], [0.56, 0.05], [0.56, 0], ...GREAT, [0.55, 1.72], [0.55, 1.65], [0, 1.65]], n, tone, 0, 0, 0, { staves: true, tones: ['oak', 'chestnut', 'chestnut', tone, tone, tone, tone, 'chestnut', 'chestnut', 'honey'] });
      for (const [y0, y1, r0, r1] of [[0.05, 0.17, 0.612, 0.64], [0.44, 0.56, 0.694, 0.702], [1.16, 1.28, 0.702, 0.694], [1.55, 1.67, 0.64, 0.612]] as const) c.band(r0 + 0.004, y0, y1, 0.028, n, 'ironDark', 0, 0, 0, r1 + 0.004);
      // The bung on top (up = +x of this lying frame).
      c.turn([[0.085, 0], [0.07, 0.09], [0, 0.09]], 8, 'chestnut', 0.71, 0.86, 0, { rot: [0, 0, -Math.PI / 2] });
      // The head: a cross board, a thick copper tap low on it.
      c.board(0.16, 0.05, 0.96, 'chestnut', 0, 1.64, 0, { edge: 0.016 });
    });
    const z = s * 0.735;
    c.tube([[-0.66, cy - 0.34, z], [-0.81, cy - 0.34, z], [-0.85, cy - 0.38, z], [-0.85, cy - 0.48, z]], 0.045, 'copperLit', 7);
    c.board(0.05, 0.12, 0.05, 'copper', -0.77, cy - 0.32, z, { edge: 0.012 });
    c.board(0.055, 0.045, 0.18, 'copperLit', -0.77, cy - 0.21, z, { edge: 0.014 });
    // The stone drip tray under the tap.
    c.board(0.28, 0.13, 0.46, 'stone', -0.84, 0, z, { edge: 0.03 });
    c.board(0.17, 0.012, 0.34, 'dark', -0.84, 0.128, z, { edge: 0, trim: true });
  }
  c.finish(g);
}

/** A waiting place for a cask: two low oak sleepers with a hollow worn in the middle of each. One cell, 0.08 high: the player walks over it. */
function caskBed(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) {
    c.board(0.84, 0.05, 0.16, 'chestnut', 0, 0, s * 0.24, { edge: 0.015 });
    for (const k of [-1, 1]) c.board(0.2, 0.035, 0.16, 'oak', k * 0.32, 0.048, s * 0.24, { edge: 0.01 });
  }
  c.finish(g);
}

const BUILD: Record<CellarFixtureId, (g: THREE.Group) => void> = { malting_floor: maltingFloor, fermenting_vat: fermentingVat, wine_press: winePress, great_casks: greatCasks, cask_bed: caskBed };

/** One piece of the cellar's scenery, standing at the origin. */
export function cellarWorkModel(id: CellarFixtureId): THREE.Group {
  const g = new THREE.Group();
  BUILD[id](g);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.geometry.userData.noShadow !== true; o.receiveShadow = true; } });
  g.userData.typeId = id;
  return g;
}
