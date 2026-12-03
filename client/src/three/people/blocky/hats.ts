// Blocky hats: rounded-square hats that follow the blocky head, one per hat id (clothing.json plus the role-only ones).
// Colours are the clothing icon colours (a, b). 'front' hats keep the lower hair; 'all' hats hide it.
// Brims sit high and tip back so the face stays readable from the 30 degree camera.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder, BoxOpts } from './builder.ts';
import { HEAD_BOTTOM } from './proportions.ts';
import { flatPoly, oval, prism } from './shapes.ts';

type F = BlockyBuilder;
export interface HatDef {
  build: (f: F, a: PaletteName, b: PaletteName) => void;
  hides: 'front' | 'all';
  fallback: [PaletteName, PaletteName];
  /** r3: head bone y of the hat's lower edge (the hair tucks under it). Default: just over the hat seat. */
  low?: (f: F) => number;
  /** r3: the hat sits ON the full hair (a ring of flowers, a thin circlet): the hair is drawn as without a hat. */
  onHair?: boolean;
}

function dims(f: F): { w: number; d: number; hw: number; hd: number; t: number; r: number; k: number } {
  const P = f.P;
  return { w: P.headW, d: P.headD, hw: P.headW / 2, hd: P.headD / 2, t: HEAD_BOTTOM + P.headH, r: P.headR, k: P.headH / 0.5 };
}
/** The height where a hat sits (just over the brows). */
const seat = (f: F): number => dims(f).t - 0.105 * dims(f).k;
/** The head bone y where this hat's lower edge sits (figure.ts sets it as the builder's hatBand). */
export function hatLow(f: F, h: HatDef): number {
  return h.low ? h.low(f) : seat(f) + 0.015;
}
/** Crowns sit high on the head: their band starts here. */
const crownLow = (f: F): number => dims(f).t - 0.045;

/** A rounded-square slab centred over the head, from y0 to y1, `grow` wider than the head on every side. */
function slab(f: F, c: PaletteName, grow: number, y0: number, y1: number, o: BoxOpts = {}, z = 0): void {
  const { w, d, r } = dims(f);
  f.span('head', w + grow * 2, y0, y1, d + grow * 2, c, 0, z, { r: r + grow * 0.5, top: 0.016, bot: 0.016, s: 2, ...o });
}
const brims = new Map<string, ReturnType<typeof prism>>();
function brimGeo(key: string, make: () => ReturnType<typeof prism>): ReturnType<typeof prism> {
  let g = brims.get(key);
  if (!g) brims.set(key, (g = make()));
  return g;
}
/** A wide brim, tipped back a little. */
function brim(f: F, c: PaletteName, grow: number, thick = 0.045, tip = -0.12, y = seat(f) + 0.03): void {
  const { w, d, r } = dims(f);
  const key = `brim${w}:${grow}:${thick}`;
  f.add('head', brimGeo(key, () => prism(w + grow * 2, thick, d + grow * 2 - 0.02, r + grow * 0.75, 1, 1, 3)), c, 0, y, -0.012, { rx: tip });
}
/** A feather: a long soft blade with a darker quill. */
function feather(f: F, c: PaletteName, quill: PaletteName, x: number, y: number, z: number, rz: number): void {
  f.box('head', 0.085, 0.3, 0.03, c, x, y, z, { r: 0.014, s: 1, rz, rx: -0.28, taperTop: 0.35 });
  f.box('head', 0.018, 0.3, 0.036, quill, x, y - 0.012, z, { s: 0, rz, rx: -0.28 });
}

export const HATS: Record<string, HatDef> = {
  straw_hat: { hides: 'front', fallback: ['tan', 'sand'], build: (f, a, b) => {
    const y = seat(f) + 0.035;
    brim(f, a, 0.15);
    slab(f, b, -0.022, y, y + 0.21, { top: 0.1, taperTop: 0.86 }, -0.015);
    slab(f, 'crimson', -0.008, y + 0.025, y + 0.082, { taperTop: 0.965 }, -0.015);
  } },
  wool_cap: { hides: 'front', fallback: ['crimson', 'clay'], build: (f, a, b) => {
    const y = seat(f) + 0.012;
    slab(f, a, 0.026, y + 0.04, y + 0.23, { r: dims(f).r + 0.03, top: 0.16, bot: 0.02, s: 2 }, -0.012);
    slab(f, b, 0.05, y, y + 0.085, { top: 0.036, bot: 0.03, s: 1 }, -0.008);
    f.ball('head', 0.1, b, 0, y + 0.285, -0.03, 1, 0.92, 1, 2);
  } },
  cook_cap: { hides: 'front', fallback: ['white', 'cream'], build: (f, a, b) => {
    const y = seat(f) + 0.02;
    slab(f, b, 0.012, y, y + 0.12, {}, -0.012);
    slab(f, a, 0.052, y + 0.11, y + 0.3, { r: 0.2, top: 0.11, bot: 0.075, s: 2, rz: -0.07 }, -0.015);
    f.ball('head', 0.12, a, 0.1, y + 0.29, -0.04, 1.15, 0.75, 1.1, 2);
  } },
  feather_cap: { hides: 'front', fallback: ['forest', 'green'], build: (f, a, b) => {
    const { hd, hw } = dims(f);
    const y = seat(f) + 0.015;
    slab(f, a, 0.018, y, y + 0.18, { r: 0.16, top: 0.1, bot: 0.024, s: 2, taperTop: 0.72, rx: -0.08 }, -0.01);
    slab(f, b, 0.036, y, y + 0.056, {}, -0.01);
    f.box('head', hw * 1.25, 0.036, 0.15, a, 0, y + 0.032, hd + 0.075, { r: 0.018, s: 2, rx: 0.1 });
    feather(f, 'red', 'crimson', -hw - 0.045, y + 0.2, -0.05, 0.5);
    f.ball('head', 0.034, 'gold', -hw - 0.04, y + 0.045, 0.02, 0.8, 1, 1, 1, { kind: 'metal' });
  } },
  hood_coif: { hides: 'all', fallback: ['green', 'pine'], build: (f, a, b) => {
    const { hw, hd, t, d } = dims(f);
    const P = f.P;
    // Top, back and two cheeks make the hood; a darker rim frames the face; a cowl lies over the shoulders.
    slab(f, a, 0.045, t - 0.115, t + 0.05, { r: P.headR + 0.045, top: 0.15, bot: 0.03, s: 2 }, -0.006);
    f.span('head', P.headW + 0.09, -0.01, t - 0.05, hd + 0.05, a, 0, -hd / 2 - 0.032, { r: 0.15, top: 0.05, bot: 0.06, s: 2 });
    for (const sx of [-1, 1]) f.span('head', 0.1, -0.005, t - 0.08, d + 0.052, a, sx * (hw - 0.004), 0.002, { r: 0.046, top: 0.02, bot: 0.046, s: 1 });
    f.box('head', P.headW - 0.1, 0.034, 0.05, b, 0, t - 0.115, hd + 0.028, { r: 0.016, s: 1 });
    for (const sx of [-1, 1]) f.box('head', 0.034, t - 0.14, 0.05, b, sx * (hw - 0.052), t / 2 - 0.045, hd + 0.016, { r: 0.016, s: 1 });
    f.span('head', P.torsoW + 0.1, -0.115, 0.03, P.torsoD + 0.12, b, 0, -0.012, { r: 0.15, top: 0.07, bot: 0.02, s: 2, taperTop: 0.82 });
    f.spike('head', 0.2, 0.2, 0.14, a, 0, t - 0.09, -hd - 0.05, { rx: -2.0 });
  } },
  tavern_keeper_hat: { hides: 'front', fallback: ['walnut', 'gold'], build: (f, a, b) => {
    const y = seat(f) + 0.035;
    brim(f, a, 0.095, 0.05, -0.13);
    slab(f, a, -0.025, y, y + 0.22, { r: 0.14, top: 0.075, taperTop: 0.9 }, -0.015);
    slab(f, b, -0.012, y + 0.028, y + 0.082, { kind: 'metal', taperTop: 0.98 }, -0.015);
    f.box('head', 0.085, 0.08, 0.03, 'butter', 0, y + 0.055, dims(f).hd - 0.02, { r: 0.014, s: 1, kind: 'metal' });
  } },
  fisher_hat: { hides: 'front', fallback: ['navy', 'sky'], build: (f, a, b) => {
    const { hw, hd } = dims(f);
    const y = seat(f) + 0.005;
    slab(f, a, 0.1, y, y + 0.085, { r: 0.24, taperTop: 0.82, rx: -0.1 }, -0.012);
    slab(f, a, 0.006, y + 0.06, y + 0.24, { r: 0.17, top: 0.1, taperTop: 0.82 }, -0.02);
    slab(f, b, 0.016, y + 0.085, y + 0.13, { taperTop: 0.97 }, -0.02);
    // A little lure hooked in the band.
    f.ball('head', 0.036, 'red', hw - 0.045, y + 0.13, hd * 0.8, 1, 1.35, 0.8, 1);
    f.box('head', 0.012, 0.05, 0.012, 'silver', hw - 0.045, y + 0.07, hd * 0.84, { s: 0, kind: 'metal' });
  } },
  skull_cap: { hides: 'front', fallback: ['night', 'slate'], build: (f, a, b) => {
    const { hd } = dims(f);
    const y = seat(f) + 0.022;
    slab(f, a, 0.022, y + 0.01, y + 0.17, { r: dims(f).r + 0.025, top: 0.12, bot: 0.016, s: 2 }, -0.008);
    slab(f, b, 0.034, y, y + 0.05, {}, -0.006);
    f.add('head', oval(0.1, 0.085, 8), 'cream', 0, y + 0.1, hd + 0.034);
    f.add('head', flatPoly([[-0.028, -0.025], [0.028, -0.025], [0.028, 0.012], [-0.028, 0.012]]), 'cream', 0, y + 0.058, hd + 0.037);
    for (const sx of [-1, 1]) f.add('head', oval(0.03, 0.032, 6), 'ink', sx * 0.022, y + 0.095, hd + 0.039);
  } },
  flower_crown: { hides: 'front', onHair: true, fallback: ['pine', 'orchid'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    // r3: a ring of flowers ON the hair (the solid green slab read as a bald green cap), on a thin green band hugging it.
    slab(f, a, 0.05, t - 0.03, t - 0.002, {}, 0);
    const cols: PaletteName[] = [b, 'butter', 'rose', 'white'];
    const n = 6;
    const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.7;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * Math.PI * 2;
      const x = sq(Math.sin(g)) * (hw + 0.025);
      const z = sq(Math.cos(g)) * (hd + 0.025);
      const y = t - 0.012 + (i % 2) * 0.016;
      f.ball('head', 0.072, cols[i % 4]!, x, y, z, 1, 0.66, 1, 1, { ry: g + Math.PI / 4 }); // r1: a soft blossom (8 tris, was a 28-tri block)
    }
  } },
  knight_helm: { hides: 'all', fallback: ['steel', 'silver'], build: (f, a, b) => {
    const { hw, hd, t, r, k } = dims(f);
    slab(f, a, 0.045, 0.0, t + 0.058, { r: r + 0.04, top: 0.19, bot: 0.07, s: 3, kind: 'metal' });
    const front = hd + 0.045;
    // The visor band, eye slit, breathing slit, crest ridge, rivets and a short red plume.
    f.box('head', hw * 1.5, 0.12, 0.03, b, 0, 0.245 * k, front - 0.008, { r: 0.014, s: 1, kind: 'metal' });
    f.box('head', hw * 1.25, 0.042, 0.02, 'ink', 0, 0.245 * k, front + 0.008, { s: 0 });
    f.box('head', 0.036, 0.15, 0.02, 'ink', 0, 0.12 * k, front + 0.002, { s: 0 });
    f.box('head', 0.07, 0.11, hd * 1.7, b, 0, t + 0.055, -0.02, { r: 0.035, s: 2, kind: 'metal' });
    for (const sx of [-1, 1]) {
      f.ball('head', 0.034, b, sx * (hw + 0.045), 0.245 * k, 0.07, 0.7, 1, 1, 1, { kind: 'metal' });
      f.add('head', oval(0.022, 0.022, 6), 'ink', sx * 0.09, 0.1 * k, front + 0.006);
    }
    f.box('head', 0.09, 0.22, 0.1, 'crimson', 0, t + 0.1, -hd * 0.85, { r: 0.044, s: 1, rx: -0.75, taperTop: 0.6 });
  } },
  gold_crown: { hides: 'front', low: crownLow, fallback: ['gold', 'butter'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const y = t - 0.045;
    slab(f, a, -0.015, y, y + 0.13, { r: 0.13, kind: 'metal', taperTop: 1.05 }, -0.01);
    // A velvet cushion inside the band, so the crown reads hollow.
    f.box('head', hw * 1.6, 0.02, hd * 1.6, 'crimson', 0, y + 0.13, -0.01, { r: 0.1, top: 0.008, bot: 0.008, s: 1 });
    const pts: [number, number][] = [[0, 1], [-0.82, 0.82], [0.82, 0.82], [-1, -0.2], [1, -0.2], [-0.5, -0.95], [0.5, -0.95]];
    for (const [x, z] of pts) {
      f.spike('head', 0.12, 0.14, 0.06, a, x * (hw - 0.01), y + 0.11, z * (hd - 0.01) - 0.01, { kind: 'metal', ry: Math.atan2(x, z) });
      f.ball('head', 0.027, b, x * (hw - 0.01), y + 0.25, z * (hd - 0.01) - 0.01, 1, 1, 1, 1, { kind: 'metal' });
    }
    f.ball('head', 0.042, 'red', 0, y + 0.065, hd - 0.002, 1, 1.15, 0.6, 2);
    for (const sx of [-1, 1]) f.ball('head', 0.026, 'sky', sx * 0.14, y + 0.062, hd - 0.004, 1, 1, 0.6, 1);
  } },
  sunken_crown_hat: { hides: 'front', low: crownLow, fallback: ['forest', 'silver'], build: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const y = t - 0.045;
    slab(f, a, -0.012, y, y + 0.115, { r: 0.13, kind: 'metal', rz: 0.08 }, -0.01);
    const pts: [number, number, number][] = [[0.05, 1, 0.17], [-0.85, 0.7, 0.11], [0.9, 0.6, 0.13], [-0.9, -0.5, 0.15], [0.55, -0.9, 0.1]];
    for (const [x, z, h] of pts) f.spike('head', 0.12, h, 0.065, b, x * (hw - 0.01), y + 0.095, z * (hd - 0.01) - 0.01, { kind: 'metal', ry: Math.atan2(x, z), rz: x * 0.15 });
    // Weed trailing down, a shell and a pale glowing pearl on the band.
    for (const [x, len, rz] of [[-0.78, 0.18, 0.14], [0.35, 0.09, -0.2], [0.8, 0.16, -0.1]] as const) f.box('head', 0.034, len, 0.02, 'green', x * hw, y + 0.06 - len / 2, hd + 0.014, { r: 0.01, s: 0, rz });
    f.ball('head', 0.045, 'rose', -0.11, y + 0.062, hd + 0.004, 1.1, 0.9, 0.55, 2);
    f.ball('head', 0.025, 'cyan', 0.13, y + 0.06, hd + 0.004, 1, 1, 0.6, 1, { kind: 'glow' });
  } },
  miner_lamp_cap: { hides: 'front', fallback: ['orange', 'butter'], build: (f, a, b) => {
    const { hd } = dims(f);
    const y = seat(f) + 0.025;
    slab(f, a, 0.03, y, y + 0.215, { r: dims(f).r + 0.03, top: 0.16, bot: 0.016, s: 2 }, -0.012);
    slab(f, a, 0.07, y - 0.004, y + 0.036, {}, -0.002);
    slab(f, 'walnut', 0.04, y + 0.045, y + 0.085, {}, -0.012);
    f.box('head', 0.16, 0.13, 0.085, 'slate', 0, y + 0.095, hd + 0.045, { r: 0.035, flat: true, kind: 'metal' });
    f.add('head', oval(0.11, 0.1, 10), b, 0, y + 0.095, hd + 0.09, { kind: 'glow' });
    f.add('head', oval(0.045, 0.042, 6), 'white', -0.012, y + 0.105, hd + 0.093, { kind: 'glow' });
  } },
  // 3D role-only hats (roles3d.ts).
  kettle_helm: { hides: 'front', fallback: ['steel', 'silver'], build: (f, a, b) => {
    const y = seat(f) + 0.04;
    brim(f, a, 0.115, 0.04, -0.12, y);
    slab(f, a, 0.014, y, y + 0.21, { r: dims(f).r + 0.02, top: 0.16, s: 2, kind: 'metal' }, -0.015);
    slab(f, b, 0.026, y + 0.02, y + 0.06, { kind: 'metal' }, -0.015);
    f.box('head', 0.05, 0.05, dims(f).d * 0.7, b, 0, y + 0.205, -0.03, { r: 0.022, s: 1, kind: 'metal' });
  } },
  merchant_hat: { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
    const y = seat(f) + 0.03;
    brim(f, a, 0.125, 0.065, -0.14, y);
    slab(f, a, 0.04, y + 0.03, y + 0.2, { r: 0.2, top: 0.1, bot: 0.07, s: 2, rz: -0.13 }, -0.02);
    slab(f, b, 0.014, y + 0.025, y + 0.07, { kind: 'metal' }, -0.015);
    feather(f, 'cream', 'sand', dims(f).hw + 0.03, y + 0.24, -0.09, -0.6);
  } },
  circlet: { hides: 'front', onHair: true, fallback: ['gold', 'sky'], build: (f, a, b) => {
    const { hd, t, k } = dims(f);
    const y = t - 0.1 * k;
    slab(f, a, 0.058, y, y + 0.034, { kind: 'metal' }, 0);
    f.spike('head', 0.09, 0.08, 0.03, a, 0, y + 0.026, hd + 0.063, { kind: 'metal' });
    f.ball('head', 0.036, b, 0, y + 0.02, hd + 0.07, 1, 1.15, 0.6, 2, { kind: 'glow' });
  } },
};
