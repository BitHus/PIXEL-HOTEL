// Blocky hats: rounded-square hats that follow the blocky head, one per hat id (clothing.json plus the role-only ones).
// Colours are the clothing icon colours (a, b). 'front' / 'all' (hides) is kept as data; since NO HAIR (owner 3 Dec late)
// every hat sits on the bare head.
// Brims sit high and tip back so the face stays readable from the 30 degree camera.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder, BoxOpts } from './builder.ts';
import { HEAD_BOTTOM } from './proportions.ts';
import { glintGeo } from './rarityFx.ts';
import { flatPoly, oval, prism } from './shapes.ts';

type F = BlockyBuilder;
export interface HatDef {
  /** `accent` (a dyed NPC hat only, look3d Dye): the straw hat's band, the cap's feather. */
  build: (f: F, a: PaletteName, b: PaletteName, accent?: PaletteName) => void;
  hides: 'front' | 'all';
  fallback: [PaletteName, PaletteName];
  /** r3: head bone y of the hat's lower edge (the hair tucks under it). Default: just over the hat seat. */
  low?: (f: F) => number;
  /** r3: a ring that rests on the head (flowers, a thin circlet). Since NO HAIR (3 Dec late) it hugs the bare head. */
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
/** NO HAIR (owner 3 Dec late): how far the bare head's side stands in from its full half width at head bone y (the head's
 *  top bevel is about headR * 1.05, body.ts). A ring that rests ON the head (flower crown, circlet) uses it to hug it. */
export function headInsetAt(f: F, y: number): number {
  const { t, r } = dims(f);
  const tr = r * 1.05;
  const below = t - y;
  if (below >= tr) return 0;
  const dy = tr - below;
  return tr - Math.sqrt(Math.max(0, tr * tr - dy * dy));
}
/** A ring resting on the bare head: its band runs from y0 to y1 and stands `gap` off the head at its middle. */
const ringGrow = (f: F, y0: number, y1: number, gap: number): number => gap - headInsetAt(f, (y0 + y1) / 2);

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
  straw_hat: { hides: 'front', fallback: ['tan', 'sand'], build: (f, a, b, accent = 'crimson') => {
    const y = seat(f) + 0.035;
    brim(f, a, 0.15);
    slab(f, b, -0.022, y, y + 0.21, { top: 0.1, taperTop: 0.86 }, -0.015);
    slab(f, accent, -0.008, y + 0.025, y + 0.082, { taperTop: 0.965 }, -0.015);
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
  feather_cap: { hides: 'front', fallback: ['forest', 'green'], build: (f, a, b, accent) => {
    const { hd, hw } = dims(f);
    const y = seat(f) + 0.015;
    slab(f, a, 0.018, y, y + 0.18, { r: 0.16, top: 0.1, bot: 0.024, s: 2, taperTop: 0.72, rx: -0.08 }, -0.01);
    slab(f, b, 0.036, y, y + 0.056, {}, -0.01);
    f.box('head', hw * 1.25, 0.036, 0.15, a, 0, y + 0.032, hd + 0.075, { r: 0.018, s: 2, rx: 0.1 });
    feather(f, accent ?? 'red', accent ?? 'crimson', -hw - 0.045, y + 0.2, -0.05, 0.5);
    f.ball('head', 0.034, 'gold', -hw - 0.04, y + 0.045, 0.02, 0.8, 1, 1, 1, { kind: 'metal' });
  } },
  // EI-A2: the hidden back panel and the cowl one segment, the thin face rims plain (budget room for the new slots, same look).
  hood_coif: { hides: 'all', fallback: ['green', 'pine'], build: (f, a, b) => {
    const { hw, hd, t, d } = dims(f);
    const P = f.P;
    // EI-A2 r3 (it read as a green box with a square hole): a soft HOOD that rises to a rounded peak over the crown, round cheeks,
    // one thin darker brow roll over the face, a long LIRIPIPE tail drooping from the peak down the back, and the cowl.
    slab(f, a, 0.05, t - 0.13, t + 0.12, { r: P.headR + 0.08, top: 0.2, bot: 0.03, s: 2, taperTop: 0.62 }, -0.03);
    f.span('head', P.headW + 0.09, -0.01, t - 0.05, hd + 0.05, a, 0, -hd / 2 - 0.032, { r: 0.18, top: 0.08, bot: 0.06, s: 1 });
    for (const sx of [-1, 1]) f.span('head', 0.11, -0.005, t - 0.08, d + 0.052, a, sx * (hw - 0.006), 0.002, { r: 0.055, top: 0.05, bot: 0.05, s: 1 });
    f.box('head', P.headW - 0.08, 0.032, 0.05, b, 0, t - 0.125, hd + 0.03, { s: 0, rx: -0.15 });
    f.span('head', P.torsoW + 0.12, -0.115, 0.03, P.torsoD + 0.13, a, 0, -0.012, { r: 0.15, top: 0.07, bot: 0.02, s: 1, taperTop: 0.8 });
    f.box('head', 0.1, 0.34, 0.06, a, 0, t - 0.3, -hd - 0.06, { s: 0, rx: -0.18 });
    f.spike('head', 0.1, 0.12, 0.06, a, 0, t - 0.47, -hd - 0.03, { rx: Math.PI - 0.18 });
  } },
  tavern_keeper_hat: { hides: 'front', fallback: ['walnut', 'gold'], build: (f, a, b) => {
    const y = seat(f) + 0.035;
    brim(f, a, 0.12, 0.05, -0.13); // 21 Dec set silhouette (Brewmaster): a wider brim and ONE tall gold feather out of the band
    f.box('head', 0.045, 0.34, 0.07, b, dims(f).hw + 0.01, y + 0.2, -0.02, { r: 0.02, s: 1, rz: -0.42 });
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
    const { hw, hd } = dims(f);
    // r3: a ring of flowers (the solid green slab read as a bald green cap), on a thin green band hugging it. NO HAIR
    // (3 Dec late): the ring rests on the bare head at the hat seat (was on the hair cap at the very top, where the bare
    // head is rounded in and the ring floated) and hugs it (grow from the head's inset there).
    const y0 = seat(f) + 0.005;
    const y1 = y0 + 0.028;
    const g0 = ringGrow(f, y0, y1, 0.014);
    slab(f, a, g0, y0, y1, {}, 0);
    const cols: PaletteName[] = [b, 'butter', 'rose', 'white'];
    const n = 6;
    const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.7;
    const out = g0 - 0.004;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * Math.PI * 2;
      const x = sq(Math.sin(g)) * (hw + out);
      const z = sq(Math.cos(g)) * (hd + out);
      const y = y1 - 0.004 + (i % 2) * 0.016;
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
    f.box('head', 0.07, 0.11, hd * 1.7, b, 0, t + 0.055, -0.02, { r: 0.035, s: 0, kind: 'metal' }); // EI-A2: s1; 21 Dec s0 (budget room for the horns)
    for (const sx of [-1, 1]) {
      f.ball('head', 0.034, b, sx * (hw + 0.045), 0.245 * k, 0.07, 0.7, 1, 1, 1, { kind: 'metal' });
      f.add('head', oval(0.022, 0.022, 6), 'ink', sx * 0.09, 0.1 * k, front + 0.006);
    }
    f.box('head', 0.09, 0.3, 0.1, 'crimson', 0, t + 0.12, -hd * 0.85, { r: 0.044, s: 1, rx: -0.75, taperTop: 0.6 });
    // 21 Dec set silhouette (Crypt Knight): two swept horns
    for (const sx of [-1, 1]) f.spike('head', 0.07, 0.2, 0.07, b, sx * (hw + 0.04), 0.31 * k, 0.0, { rz: -sx * 0.95, kind: 'metal' });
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
    f.box('head', 0.055, 0.05, hd * 1.75, 'walnut', 0, y + 0.215, -0.01, { r: 0.02, s: 1 }); // 21 Dec set silhouette (Deep Miner): a ridge rib over the crown
    f.box('head', 0.2, 0.16, 0.11, 'slate', 0, y + 0.095, hd + 0.06, { r: 0.04, flat: true, kind: 'metal' });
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
    // NO HAIR (3 Dec late): the band hugs the bare head (was grown 0.058 round the hair); the gem sits on its front.
    const g = ringGrow(f, y, y + 0.034, 0.012);
    slab(f, a, g, y, y + 0.034, { kind: 'metal' }, 0);
    f.spike('head', 0.09, 0.08, 0.03, a, 0, y + 0.026, hd + g + 0.005, { kind: 'metal' });
    f.ball('head', 0.036, b, 0, y + 0.02, hd + g + 0.012, 1, 1.15, 0.6, 2, { kind: 'glow' });
  } },
};

// EI-R2, EI-A2 redo (artist 9 Dec): the pointed hat, rare (dusk + gold). A wide drooping brim, a tall crown BENT in three
// sections (back and to the side, the witch-hat point that leaves the doll outline far above the head), a gold band with a SHEEN
// and a square buckle, a gold star charm hanging at the tip.
const hatStar = (s: number) => flatPoly([[0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): [number, number] => {
  const t = (i / 8) * Math.PI * 2 + Math.PI / 2;
  const r = i % 2 ? s * 0.42 : s;
  return [Math.cos(t) * r, Math.sin(t) * r];
})]);
HATS.pointed_hat = { hides: 'front', fallback: ['dusk', 'gold'], build: (f, a, b) => {
  const { hd } = dims(f);
  const y = seat(f) + 0.03;
  brim(f, a, 0.17, 0.04, -0.1);
  slab(f, a, -0.1, y, y + 0.17, { top: 0.02, taperTop: 0.68 }, -0.02);
  f.box('head', 0.37, 0.2, 0.33, a, 0.015, y + 0.25, -0.05, { r: 0.07, top: 0.02, bot: 0.02, s: 1, taperTop: 0.56, rx: -0.22, rz: -0.1 });
  f.spike('head', 0.22, 0.27, 0.2, a, 0.04, y + 0.33, -0.08, { rx: -0.7, rz: -0.55 });
  slab(f, b, -0.095, y + 0.012, y + 0.062, { taperTop: 0.97, kind: 'sheen' }, -0.02);
  f.box('head', 0.1, 0.075, 0.02, b, 0, y + 0.037, hd - 0.09, { s: 0, kind: 'sheen' });
  f.box('head', 0.05, 0.035, 0.024, a, 0, y + 0.037, hd - 0.09, { s: 0 });
  for (const ry of [0, Math.PI]) f.add('head', hatStar(0.06), b, 0.2, y + 0.45, -0.24, { ry, kind: 'metal' });
} };

// ---------- MI-10 FOUR OUTFITS (docs/PLAN-MORE-ITEMS-10DEC.md) ----------
// rare (Woodsman, rust + tan, SHEEN): a TRAPPER cap: a round rust wool crown, a thick tan fur brim turned up all round and two fur
// EAR FLAPS hanging past the cheeks (the outline), a brass badge on the front (sheen).
HATS.woodsman_cap = { hides: 'front', fallback: ['rust', 'tan'], build: (f, a, b) => {
  const { hw, hd } = dims(f);
  const y = seat(f) + 0.012;
  slab(f, a, 0.02, y + 0.05, y + 0.25, { r: dims(f).r + 0.03, top: 0.15, bot: 0.02, s: 2 }, -0.012);
  slab(f, b, 0.065, y, y + 0.1, { r: dims(f).r + 0.06, top: 0.04, bot: 0.03, s: 1 }, -0.01);
  for (const sx of [-1, 1]) f.box('head', 0.1, 0.26, 0.2, b, sx * (hw + 0.07), y - 0.1, -0.01, { r: 0.045, s: 1, rz: sx * 0.12 });
  f.box('head', 0.09, 0.07, 0.02, 'gold', 0, y + 0.05, hd + 0.075, { s: 0, kind: 'sheen' });
  f.ball('head', 0.05, a, 0, y + 0.27, -0.03, 1, 0.8, 1, 1);
} };
// rare (Wandering Bard, plum + gold, SHEEN): a wide soft BERET slouched to one side and a long white PLUME sweeping back past the
// head (the outline), held by a gold brooch (sheen).
HATS.plumed_beret = { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
  const { hw } = dims(f);
  const y = seat(f) + 0.04;
  slab(f, a, 0.012, y - 0.01, y + 0.06, {}, -0.012);
  f.box('head', dims(f).w + 0.24, 0.1, dims(f).d + 0.16, a, 0.06, y + 0.11, -0.03, { r: 0.2, top: 0.05, bot: 0.03, s: 2, rz: -0.16 });
  f.ball('head', 0.04, a, 0.06, y + 0.17, -0.03, 1, 0.8, 1, 1);
  feather(f, 'white', 'silver', hw + 0.12, y + 0.24, -0.12, -0.75);
  feather(f, 'cream', 'sand', hw + 0.06, y + 0.2, -0.16, -0.45);
  f.ball('head', 0.045, b, hw - 0.02, y + 0.1, 0.06, 1, 1, 0.6, 1, { kind: 'sheen' });
} };
// common (Market Peddler, oak + sand): a broad FLOPPY travelling hat with a sand band, a red price tag and a small feather tucked
// in it; the brim droops a little at the front.
HATS.peddler_hat = { hides: 'front', fallback: ['oak', 'sand'], build: (f, a, b) => {
  const { hw, hd } = dims(f);
  const y = seat(f) + 0.035;
  brim(f, a, 0.17, 0.04, -0.05);
  slab(f, a, -0.02, y, y + 0.19, { top: 0.08, taperTop: 0.8 }, -0.015);
  slab(f, b, -0.008, y + 0.02, y + 0.075, { taperTop: 0.97 }, -0.015);
  f.box('head', 0.07, 0.09, 0.012, 'red', hw * 0.55, y + 0.1, hd - 0.02, { s: 0, rz: -0.25 });
  feather(f, 'green', 'forest', -hw * 0.7, y + 0.16, -0.02, 0.45);
} };

// Flared white sailor crown with a navy peak and a brass cockade on the band.
HATS.sailor_cap = { hides: 'front', fallback: ['white', 'navy'], build: (f, a, b) => {
  const { w, hd } = dims(f);
  const y = seat(f) + 0.02;
  slab(f, b, 0.016, y, y + 0.125, { s: 1 });
  f.box('head', w * 0.82, 0.033, 0.155, b, 0, y + 0.003, hd + 0.058,
    { r: 0.064, s: 2, rx: -0.07, flat: true });
  slab(f, a, 0.021, y + 0.112, y + 0.209, { taperTop: 1.14, s: 2 });
  slab(f, a, 0.078, y + 0.188, y + 0.248, { top: 0.032, bot: 0.012, s: 2 });
  f.add('head', oval(0.104, 0.094, 8), 'gold', 0, y + 0.067, hd + 0.021, { kind: 'metal' });
  f.add('head', oval(0.043, 0.043, 4), 'butter', 0, y + 0.069, hd + 0.024);
} };

// D24 Last Table cap.
HATS.last_table_cap = { hides: 'front', fallback: ['navy', 'cream'], build: (f, a, b) => {
  const { w, d, hw, hd, r } = dims(f);
  const y = seat(f) + 0.02;
  // Fitted band, shallow bill and a tilted folded crown.
  slab(f, 'dusk', 0.012, y, y + 0.116, { s: 1 });
  f.box('head', w * 0.79, 0.032, 0.15, a, 0, y - 0.002, hd + 0.055, { r: 0.066, s: 2, rx: -0.07, flat: true });
  slab(f, b, 0.02, y + 0.05, y + 0.074, { s: 1 });
  f.box('head', w + 0.075, 0.15, d + 0.054, a, -0.013, y + 0.167, -0.001,
    { r: r + 0.026, top: 0.071, bot: 0.02, s: 2, rz: -0.055, rx: -0.023, taperTop: 0.84 });
  // Two folds of a linen napkin, tucked into the band beside a brass pin.
  f.box('head', 0.054, 0.177, 0.087, b, hw + 0.026, y + 0.148, 0.041,
    { rx: -0.41, rz: -0.23, s: 0, taperTop: 0.2 });
  f.box('head', 0.048, 0.132, 0.072, 'sand', hw + 0.042, y + 0.124, 0.092,
    { rx: 0.24, rz: -0.35, s: 0, taperTop: 0.35 });
  f.ball('head', 0.042, 'gold', hw + 0.051, y + 0.067, 0.077, 0.68, 1, 1, 1, { kind: 'metal' });
  for (const sign of [-1, 1]) f.add('head', oval(0.033, 0.033, 6), 'gold', sign * w * 0.185, y + 0.033, hd + 0.017, { kind: 'metal' });
} };

// EI-A3 piece 24 (ultra rare, TWINKLE; earned: 12 different tavern claw prizes). A JESTER'S CAP of two-tone felt: a snug crimson
// crown split down the middle by a gold seam, a dagged gold band, and two long floppy HORNS (one crimson, one gold) that rise and
// curl out and down past the head on both sides (the outline), each ending in a round gold BELL; glints wink on the bells.
HATS.jester_cap = { hides: 'front', fallback: ['crimson', 'gold'], build: (f, a, b) => {
  const { hw, hd, r } = dims(f);
  const y = seat(f) + 0.015;
  slab(f, a, 0.016, y + 0.04, y + 0.2, { r: r + 0.02, top: 0.12, bot: 0.02, s: 1 }, -0.012);
  f.box('head', 0.035, 0.17, dims(f).d + 0.05, b, 0, y + 0.14, -0.012, { r: 0.015, s: 0 });
  slab(f, b, 0.045, y, y + 0.07, { top: 0.025, bot: 0.025, s: 1 }, -0.01);
  // the dagged band: small points hanging over the brow
  for (const x of [-0.12, 0.0, 0.12]) f.spike('head', 0.09, 0.07, 0.03, b, x, y - 0.02, hd + 0.04, { rx: Math.PI });
  // two horns: three tapering segments each, up and out, then out and down; a bell at the tip
  for (const sx of [-1, 1]) {
    const c = sx < 0 ? a : b;
    const segs: [number, number, number, number, number][] = [
      // dx, dy, length, width, angle (radians from +y, toward the side)
      [hw * 0.45, 0.2, 0.2, 0.15, 0.55],
      [hw * 0.45 + 0.15, 0.33, 0.2, 0.12, 1.25],
      [hw * 0.45 + 0.33, 0.3, 0.18, 0.09, 2.15],
    ];
    for (const [dx, dy, len, w, ang] of segs) {
      f.box('head', w, len, w, c, sx * dx, y + dy, -0.04, { r: w * 0.3, s: 0, rz: -sx * ang, taperTop: 0.72 });
    }
    const bx = sx * (hw * 0.45 + 0.43);
    const by = y + 0.19;
    f.ball('head', 0.065, 'gold', bx, by, -0.04, 1, 1, 1, 1, { kind: 'metal' });
    f.box('head', 0.05, 0.012, 0.03, 'outline', bx, by - 0.035, -0.04 + 0.05, { s: 0 });
    f.add('head', glintGeo(0.05, sx < 0 ? 31 : 32), 'white', bx + sx * 0.05, by + 0.07, 0.0, { kind: 'spark' });
  }
  f.add('head', glintGeo(0.045, 33), 'white', 0, y + 0.27, hd - 0.05, { kind: 'spark' });
} };

// MI-15 HEARTH HOST (rare, forest + butter, SHEEN; the clothes packs' rare rows). A CANDLE CROWN for a winter supper: a ring of dark
// holly leaves resting on the head with red berries, four little cream candles standing up round it (the outline above the head),
// each with a small GLOWING butter flame, and a gold band under the leaves with one sheen accent at the front.
HATS.candle_crown = { hides: 'front', onHair: true, fallback: ['forest', 'butter'], build: (f, a, b) => {
  const { hw, hd } = dims(f);
  const y0 = seat(f) + 0.005;
  const y1 = y0 + 0.04;
  const g0 = ringGrow(f, y0, y1, 0.016);
  slab(f, 'gold', g0, y0, y0 + 0.022, {}, 0);
  f.box('head', 0.08, 0.03, 0.02, 'gold', 0, y0 + 0.012, hd + g0 + 0.006, { s: 0, kind: 'sheen' });
  const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.7;
  const out = g0 + 0.01;
  // eight holly leaves round the ring, a red berry between every second pair
  for (let i = 0; i < 8; i++) {
    const g = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = sq(Math.sin(g)) * (hw + out);
    const z = sq(Math.cos(g)) * (hd + out);
    f.box('head', 0.1, 0.03, 0.055, a, x, y1 - 0.006, z, { r: 0.012, s: 0, ry: g, taperTop: 0.6 });
    if (i % 2 === 0) f.ball('head', 0.028, 'red', x * 0.97, y1 + 0.012, z * 0.97, 1, 1, 1, 1);
  }
  // four candles (front left, front right, back left, back right) with glowing flames
  for (let i = 0; i < 4; i++) {
    const g = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = sq(Math.sin(g)) * (hw + out - 0.03);
    const z = sq(Math.cos(g)) * (hd + out - 0.03);
    f.box('head', 0.045, 0.13, 0.045, 'cream', x, y1 + 0.06, z, { r: 0.012, s: 0 });
    f.ball('head', 0.03, b, x, y1 + 0.15, z, 1, 1.5, 1, 1, { kind: 'glow' });
  }
} };

// ---------- M-E MINE GEAR (19 Dec): the glowcap helm (forge-made, shared/src/mineGear.ts) ----------
// rare (slate + cyan, SHEEN): a GLOWCAP HELM: a round slate steel miner's helmet with a wide brim all round (the outline), a raised
// ridge over the crown, and on the front a copper lamp cup (the sheen) holding a big glowing cyan CRYSTAL instead of a flame.
HATS.glowcap_helm = { hides: 'front', fallback: ['slate', 'cyan'], build: (f, a, b) => {
  const { hd } = dims(f);
  const y = seat(f) + 0.025;
  brim(f, a, 0.12, 0.04, -0.06, y);
  slab(f, a, 0.03, y, y + 0.23, { r: dims(f).r + 0.03, top: 0.17, bot: 0.016, s: 2, kind: 'metal' }, -0.012);
  f.box('head', 0.06, 0.05, dims(f).d * 0.75, a, 0, y + 0.225, -0.02, { r: 0.022, s: 1, kind: 'metal' });
  f.box('head', 0.2, 0.17, 0.07, 'orange', 0, y + 0.11, hd + 0.045, { r: 0.05, flat: true, kind: 'sheen' });
  f.spike('head', 0.14, 0.17, 0.07, b, 0, y + 0.07, hd + 0.09, { kind: 'glow' });
  f.add('head', oval(0.045, 0.045, 6), 'white', -0.02, y + 0.12, hd + 0.115, { kind: 'glow' });
} };

// ---------- SURPRISE LADDER V6 (22 Dec): the three set hats (the other set pieces: setPieces.ts) ----------
// gold (Old Mooring, navy + cyan, TWINKLE + GLOW): the LANTERNFISH HOOD: the head of a deep-sea fish worn as a hood, pale round eyes
// with a lit pupil, a row of teeth over the brow, a fin out past each cheek and a crest along the top, and its LURE: a stalk
// arching up and forward off the forehead with a glowing bulb high over the face (the outline); two glints beside the light.
HATS.lanternfish_hood = { hides: 'front', fallback: ['navy', 'cyan'], build: (f, a, b) => {
  const { hw, hd, t, d } = dims(f);
  const y = seat(f) + 0.01;
  slab(f, a, 0.045, y, t + 0.1, { r: dims(f).r + 0.05, top: 0.2, bot: 0.03, s: 2 }, -0.02);
  for (const sx of [-1, 1]) {
    f.span('head', 0.07, 0.2, y + 0.02, d * 0.62, a, sx * (hw + 0.012), -0.1, { r: 0.035, top: 0.02, bot: 0.035, s: 1 });
    f.ball('head', 0.085, 'white', sx * hw * 0.66, t - 0.015, hd * 0.82, 1, 1, 0.6, 1);
    f.ball('head', 0.042, b, sx * hw * 0.66, t - 0.015, hd * 0.82 + 0.045, 1, 1, 0.6, 1, { kind: 'glow' });
    f.spike('head', 0.07, 0.3, 0.2, 'sky', sx * (hw + 0.03), t * 0.5, -0.06, { rz: -sx * 1.2 });
  }
  for (let i = -2; i <= 2; i++) f.spike('head', 0.07, 0.075, 0.045, 'white', i * 0.115, y + 0.008, hd + 0.035, { rx: Math.PI });
  for (let i = 0; i < 3; i++) f.spike('head', 0.06, 0.17 - i * 0.03, 0.16, 'sky', 0, t + 0.075, -0.06 - i * 0.14, { rx: -0.35 });
  const lz = hd * 0.5;
  f.box('head', 0.034, 0.32, 0.034, a, 0, t + 0.23, lz, { s: 0, rx: 0.45 });
  f.box('head', 0.034, 0.16, 0.034, a, 0, t + 0.385, lz + 0.135, { s: 0, rx: 1.25 });
  f.ball('head', 0.085, b, 0, t + 0.39, lz + 0.26, 1, 1, 1, 2, { kind: 'glow' });
  for (const [x, yy, seed] of [[-0.16, 0.5, 84], [0.17, 0.44, 85]] as const) f.add('head', glintGeo(0.05, seed), 'white', x, t + yy, lz + 0.24, { kind: 'spark' });
} };
// silver (Lodestar, slate + butter, SHEEN): the CANDLE-BRIM HELM: an iron kettle helm pulled DOWN over the brow, a round dome that
// follows the head, a wide brim low round it (the outline) and three tallow candles standing on the brim (front and both sides),
// each with a lit flame; ONE brass band round the crown (sheen). ART PASS 22 Dec: the helm sat on top of the head like a tray.
HATS.candle_brim_helm = { hides: 'front', fallback: ['slate', 'butter'], low: (f) => seat(f) - 0.03, build: (f, a, b) => {
  const { hw, hd, t } = dims(f);
  const y = seat(f) - 0.04;
  // the brim slopes down and out like a kettle hat's (a flat one read as a tray)
  slab(f, a, 0.12, y, y + 0.075, { r: 0.27, taperTop: 0.8, s: 1, rx: -0.07 }, -0.012);
  slab(f, a, 0.022, y + 0.05, t + 0.16, { r: dims(f).r + 0.035, top: 0.26, bot: 0.016, s: 2, taperTop: 0.84, kind: 'metal' }, -0.012);
  slab(f, 'gold', 0.034, y + 0.075, y + 0.118, { kind: 'sheen', taperTop: 0.97 }, -0.012);
  for (const [x, z] of [[-(hw + 0.07), -0.02], [hw + 0.07, -0.02], [0, hd + 0.07]] as const) {
    const cy = y + 0.05 - z * 0.07;
    f.box('head', 0.07, 0.14, 0.07, 'cream', x, cy + 0.07, z, { r: 0.02, s: 0 });
    f.spike('head', 0.075, 0.12, 0.075, b, x, cy + 0.14, z, { kind: 'glow' });
  }
} };
// silver (Gravewarden, dusk + silver, SHEEN): the WARDEN'S COWL: a deep soft hood: a round dome over the crown that narrows to a
// point leaning back (the outline), round cheeks that close in toward the chin, a lip of cloth hanging over the brow, a mantle on
// the shoulders ending in two points on the chest; a silver brow band and a silver clasp at the throat (the sheen).
// ART PASS 22 Dec: it was a square box with a hole; every part is rounder and the opening is an arch.
HATS.wardens_cowl = { hides: 'all', fallback: ['dusk', 'silver'], build: (f, a, b) => {
  const { hd, t, w, d } = dims(f);
  const P = f.P;
  // ONE soft shell round the whole head that stops just behind the face: the face looks out of a dark frame (no panels, no seams)
  f.span('head', w + 0.12, -0.005, t + 0.11, d + 0.065, a, 0, -0.0475, { r: 0.2, top: 0.25, bot: 0.05, s: 2, taperTop: 0.88 });
  // the lip of cloth over the brow and the silver band under it
  f.box('head', w - 0.03, 0.085, 0.12, a, 0, t - 0.1, hd - 0.005, { r: 0.04, flat: true, rx: 0.28 });
  f.box('head', w - 0.14, 0.03, 0.03, b, 0, t - 0.165, hd + 0.022, { s: 0, kind: 'sheen' });
  // the point: a cone that rises out of the crown and leans back, its tip flopping down behind
  // (closed shapes: an open cone showed its hollow from behind)
  f.box('head', 0.5, 0.36, 0.46, a, 0, t + 0.1, -0.12, { s: 0, taperTop: 0.3, rx: -0.45 });
  f.box('head', 0.16, 0.3, 0.15, a, 0, t + 0.2, -0.33, { s: 0, taperTop: 0.12, rx: -2.1 });
  f.span('head', P.torsoW + 0.18, -0.13, 0.03, P.torsoD + 0.16, a, 0, -0.012, { r: 0.15, top: 0.07, bot: 0.02, s: 1, taperTop: 0.8 });
  for (const sx of [-1, 1]) f.spike('head', 0.17, 0.16, 0.04, a, sx * 0.12, -0.11, P.torsoD / 2 + 0.075, { rx: Math.PI });
  f.add('head', oval(0.085, 0.085, 6), b, 0, -0.06, (P.torsoD + 0.16) / 2 + 0.002, { kind: 'sheen' });
} };
