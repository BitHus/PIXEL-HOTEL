// THE CELLAR'S OWN PIECES (24 Dec, owner's sheet kelder): the malting floor, the fermenting vat and the wine press in the middle of the vault.
// Scenery (shared cellarFixtures.ts): no item, no work, no save. Same bench as the tavern furniture (craft.ts), so they join its one batch.
// Origin = the middle of the footprint, front = +z.
import * as THREE from 'three';
import type { CellarFixtureId } from '@pixel-hotel/shared';
import { Craft, type Tone } from './craft.ts';

/** A low oak box on the floor full of sprouting barley, a rake left in it. 2.8 x 1.8, 0.45 high. */
function maltingFloor(g: THREE.Group): void {
  const c = new Craft();
  const [kx, kz] = [1.3, 0.8];
  for (const s of [-1, 1]) {
    for (const [y, t] of [[0.04, 'chestnut'], [0.21, 'oak']] as const) {
      c.board(kx * 2, 0.165, 0.09, t, 0, y, s * kz, { edge: 0.02, streaks: 2 });
      c.board(0.09, 0.165, kz * 2, t, s * kx, y, 0, { edge: 0.02, streaks: 2 });
    }
    for (const t of [-1, 1]) {
      c.board(0.24, 0.46, 0.24, 'chestnut', s * kx, 0, t * kz, { edge: 0.035, grain: 'y' });
      c.stud([s * kx, 0.3, t * (kz + 0.12)], [0, 0, t], 0.035, 'ironPale');
      c.stud([s * (kx + 0.12), 0.3, t * kz], [s, 0, 0], 0.035, 'ironPale');
    }
  }
  c.board(kx * 2 - 0.06, 0.24, kz * 2 - 0.06, 'patch', 0, 0.03, 0, { edge: 0 });
  // The barley: one bed raked into soft furrows, higher in the middle.
  const rows = 11;
  c.fleece(0, Array.from({ length: rows }, (_, i) => {
    const k = 1 - (2 * i) / (rows - 1);
    return [0.265 + 0.05 * (1 - k * k) + (i % 2 ? 0.04 : 0), k * (kz - 0.05), kx - 0.12] as const;
  }), 0.055, 16, 'patch');
  // The rake lies with its head in the bed and its shaft over the edge.
  c.beam([0.42, 0.42, 0.12], [1.02, 1.1, -0.42], 0.055, 0.055, 'oak', { edge: 0.015 });
  c.at([0.42, 0.42, 0.12], [0, -0.73, 0], 1, () => {
    c.board(0.5, 0.075, 0.075, 'chestnut', 0, -0.04, 0, { edge: 0.018 });
    for (let i = 0; i < 5; i++) c.board(0.04, 0.12, 0.035, 'iron', (i - 2) * 0.105, -0.14, 0.02, { edge: 0, trim: true });
  });
  c.finish(g);
}

/** A big stave vat on block feet: two iron hoops, a copper lid with a knob, a copper tap in front. 1.6 wide, 1.9 high. */
function fermentingVat(g: THREE.Group): void {
  const c = new Craft();
  const n = 18;
  for (const a of [0.25, 0.75, 1.25, 1.75]) c.at([Math.cos(a * Math.PI) * 0.52, 0, Math.sin(a * Math.PI) * 0.52], [0, -a * Math.PI, 0], 1, () => c.board(0.3, 0.24, 0.3, 'chestnut', 0, 0, 0, { edge: 0.035, grain: 'y' }));
  c.turn([[0, 0.17], [0.7, 0.17], [0.745, 0.62], [0.72, 1.42], [0, 1.42]], n, 'vatOak', 0, 0, 0, { staves: true });
  for (const [y, r, r2] of [[0.27, 0.71, 0.726], [1.14, 0.733, 0.729]] as const) {
    c.band(r, y, y + 0.13, 0.03, n, 'ironDark', 0, 0, 0, r2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      c.stud([Math.cos(a) * (r + 0.024), y + 0.065, Math.sin(a) * (r + 0.024)], [Math.cos(a), 0, Math.sin(a)], 0.032, 'ironPale');
    }
  }
  c.turn([[0.7, 1.38], [0.785, 1.38], [0.8, 1.43], [0.785, 1.48], [0.7, 1.5], [0.53, 1.61], [0.27, 1.7], [0.09, 1.72], [0.075, 1.78], [0.13, 1.82], [0.12, 1.88], [0, 1.91]], n, 'copper', 0, 0, 0, { tones: ['copper', 'copperLit', 'copperLit', 'copper', 'copper', 'copper', 'copper', 'copper', 'copper', 'copperLit', 'copperLit'] });
  // The tap: a plate on the staves, a thick spout bent down, a cross handle.
  c.board(0.24, 0.24, 0.06, 'chestnut', 0, 0.47, 0.735, { edge: 0.02 });
  c.tube([[0, 0.59, 0.74], [0, 0.59, 0.9], [0, 0.56, 0.95], [0, 0.45, 0.96]], 0.05, 'copperLit', 7);
  c.turn([[0, 0], [0.028, 0], [0.028, 0.1], [0, 0.1]], 6, 'copper', 0, 0.62, 0.86);
  c.board(0.2, 0.05, 0.06, 'copperLit', 0, 0.71, 0.86, { edge: 0.018 });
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

const BUILD: Record<CellarFixtureId, (g: THREE.Group) => void> = { malting_floor: maltingFloor, fermenting_vat: fermentingVat, wine_press: winePress };

/** One piece of the cellar's scenery, standing at the origin. */
export function cellarWorkModel(id: CellarFixtureId): THREE.Group {
  const g = new THREE.Group();
  BUILD[id](g);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.geometry.userData.noShadow !== true; o.receiveShadow = true; } });
  g.userData.typeId = id;
  return g;
}
