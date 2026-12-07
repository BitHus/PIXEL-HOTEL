// ICON AUDIT 4 DEC, SEED POD CHARMS R1: the 70 block / splice seeds and the 5 saplings (pixel) are baked charms beside the FV4 seed
// sacks. ONE plump seed in the item's two icon colours (materials.ts seed icon), and the SILHOUETTE says what it grows:
//   block seed     = the seed leaning on a little cube of its block      furniture seed = an acorn (nut + scaled cap)
//   clothes seed   = a flat bean with a stitched seam                    drink seed     = a round seed wearing a drop
//   crop seed      = a seed splitting open with two green sprout leaves  sapling        = a small tree in a burlap root ball
// Dev bake only (fx/iconBake.ts, obj 'seed:<id>', `node e2e/tools/icon-bake.mjs --set=seedpod --live <port>`).
import * as THREE from 'three';
import { BLOCK_TYPES, CLOTHING, FURNITURE_TYPES, getMaterialType, isDrinkId, paletteColor, type MaterialId, type PaletteName } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { C, ca, co, cy, rb, sp, to, type Part, type V3 } from './charmGeo.ts';
import { meshes } from './dishCharms3d.ts';

const PI = Math.PI;
const FRONT = new THREE.Vector3(Math.sin(ISO_YAW0 + 0.12), 0, Math.cos(ISO_YAW0 + 0.12));
const RIGHT = new THREE.Vector3(FRONT.z, 0, -FRONT.x);
const at = (f: number, r: number, y: number): V3 => [FRONT.x * f + RIGHT.x * r, y, FRONT.z * f + RIGHT.z * r];
const hex = (c: string): string => (c.startsWith('#') ? c : paletteColor(c as PaletteName));
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);

export type SeedKind = 'block' | 'furniture' | 'clothes' | 'drink' | 'crop' | 'sapling';
/** What a seed id grows, by the id of its grown thing. */
export function seedKind(id: string): SeedKind {
  if (id.endsWith('_sapling')) return 'sapling';
  const base = id.replace(/_seed$/, '');
  if (BLOCK_TYPES.some((b) => b.id === base)) return 'block';
  if (FURNITURE_TYPES.some((t) => t.id === base)) return 'furniture';
  if (CLOTHING.some((c) => c.id === base)) return 'clothes';
  if (isDrinkId(base)) return 'drink';
  return 'crop';
}

/** The plump seed body (a lit cheek top-left, a dark hilum line), leaning a little. */
function seedBody(a: string, b: string, p: V3 = [0, 0, 0], s = 1, lean = -0.3): Part[] {
  return [
    { geo: sp(0.6 * s), c: a, p, s: [0.78, 1, 0.66], r: [0, 0, lean] },
    { geo: ca(0.04 * s, 0.6 * s), c: b, p: [p[0] + FRONT.x * 0.36 * s, p[1], p[2] + FRONT.z * 0.36 * s], r: [0, 0, lean] },
    { geo: sp(0.14 * s), c: C.white, p: at(0.25 * s, -0.22 * s, p[1] + 0.28 * s), s: [0.8, 1.3, 0.5] },
  ];
}

/** ICON AUDIT R5: one step lighter for the very dark block colours (obsidian, cinder, rich soil sank into the dark bag slot). */
const LIFT: Readonly<Record<string, string>> = { [C.ink]: C.plum, [C.night]: C.dusk, [C.black]: C.night, [C.pine]: C.forest, [C.walnut]: C.oak, [C.dusk]: C.slate, [C.plum]: C.orchid, [C.forest]: C.green, [C.oak]: C.sand, [C.wine]: C.red, [C.slate]: C.steel, [C.red]: C.rose, [C.green]: C.lime, [C.steel]: C.silver };
const lift = (c: string): string => LIFT[c] ?? c;
const lum = (c: string): number => {
  const v = new THREE.Color(c);
  return 0.2126 * v.r + 0.7152 * v.g + 0.0722 * v.b;
};
/** A pod that sinks into the dark slot (linear luminance): a near-black main colour (obsidian, cinder) or two dark ones (rich soil, rune). */
export const isDarkPod = (a: string, b: string): boolean => lum(a) < 0.035 || Math.max(lum(a), lum(b)) < 0.08;

/** A dark block seed: the cube keeps its true dark tone but wears a LIGHT RIM (a lifted top cap and edge bands), the seed is one step
 *  lighter with a crack of the block's accent, so the pod stands off the dark slot (iconLuminance.test KNOWN_DARK). */
function darkBlock(a: string, b: string): Part[] {
  const cube: V3 = at(-0.35, 0.42, 0.55);
  const rim = lift(lift(b));
  const seed = lift(lift(a));
  const out: Part[] = [
    { geo: rb(0.6, 0.52, 0.6, 0.07), c: a, p: cube },
    { geo: rb(0.66, 0.12, 0.66, 0.05), c: rim, p: [cube[0], cube[1] + 0.27, cube[2]] },
    ...seedBody(seed, rim, at(0.15, -0.12, -0.05), 1.15, 0.35),
  ];
  // the seed's own light rim: a pale sheen on its lit (top-left) shoulder, two steps up from the seed (never the accent: a stain)
  out.push({ geo: sp(0.26), c: lift(lift(seed)), p: at(0.42, -0.28, 0.32), s: [0.8, 1.3, 0.4], r: [0, 0, 0.35] });
  return out;
}

function block(a: string, b: string, glassy: boolean): Part[] {
  if (!glassy && isDarkPod(a, b)) return darkBlock(a, b);
  // critic R1: the cube in front hid the seed (read as 'a ball and a box'); now a big seed in front, a small block cube behind it
  const cube: V3 = at(-0.35, 0.42, 0.55);
  return [
    { geo: rb(0.6, 0.52, 0.6, 0.07), c: glassy ? b : a, p: cube },
    { geo: rb(0.62, 0.1, 0.62, 0.04), c: glassy ? C.white : b, p: [cube[0], cube[1] + 0.26, cube[2]] },
    ...seedBody(a, b, at(0.15, -0.12, -0.05), 1.15, 0.35),
  ];
}
function acorn(a: string, b: string): Part[] {
  const out: Part[] = [
    { geo: sp(0.56), c: a, p: [0, -0.2, 0], s: [1, 1.18, 1] },
    { geo: co(0.12, 0.2, 12), c: a, p: [0, -0.96, 0], r: [PI, 0, 0] },
    { geo: cap(0.62, 1), c: b, p: [0, 0.16, 0], s: [1, 0.55, 1] },
    { geo: to(0.6, 0.07), c: b, p: [0, 0.17, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.07, 0.09, 0.3, 10), c: b, p: [0.05, 0.56, 0], r: [0, 0, -0.35] },
    { geo: sp(0.16), c: C.white, p: at(0.4, -0.25, -0.12), s: [0.7, 1.4, 0.5] },
  ];
  // the cap's scales: a ring of small bumps
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * PI * 2;
    out.push({ geo: sp(0.1), c: i % 2 ? b : C.walnut, p: [0.44 * Math.cos(t), 0.34, -0.44 * Math.sin(t)], s: [1, 0.6, 1] });
  }
  return out;
}
function bean(a: string, b: string): Part[] {
  // critic R1: the ring seam read as a planet's ring; now a long bean facing the camera with a straight stitched seam along it
  const T = ISO_YAW0 + 0.12;
  const tilt = 0.45;
  const along = (t: number, f: number): V3 => [FRONT.x * f + RIGHT.x * t * Math.cos(tilt), t * Math.sin(tilt), FRONT.z * f + RIGHT.z * t * Math.cos(tilt)];
  const out: Part[] = [
    { geo: sp(0.6), c: a, s: [1.45, 0.78, 0.6], r: [0, T, tilt] },
    { geo: ca(0.035, 1.1), c: b, p: along(0, 0.36), r: [0, T, tilt + PI / 2] },
    { geo: sp(0.14), c: C.white, p: [...along(-0.35, 0.3)].map((v, i) => (i === 1 ? v + 0.22 : v)) as unknown as V3, s: [1.4, 0.6, 0.5] },
  ];
  for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) out.push({ geo: ca(0.03, 0.12), c: b, p: along(t, 0.37), r: [0, T, tilt] });
  return out;
}
function drink(a: string, b: string): Part[] {
  return [
    { geo: sp(0.62), c: a, s: [1, 0.95, 0.85] },
    { geo: sp(0.24), c: b, p: at(0.48, 0.02, -0.1), s: [1, 1, 0.5] },
    { geo: co(0.22, 0.34, 20), c: b, p: at(0.48, 0.02, 0.17), s: [1, 1, 0.5] },
    { geo: sp(0.07), c: C.white, p: at(0.6, -0.08, -0.04) },
    { geo: sp(0.15), c: C.white, p: at(0.3, -0.4, 0.3), s: [0.8, 1.3, 0.5] },
  ];
}
function cropSeed(a: string, b: string): Part[] {
  return [
    ...seedBody(a, b, [0, -0.25, 0], 0.95, -0.25),
    { geo: ca(0.05, 0.32), c: C.green, p: [0.02, 0.48, 0] },
    { geo: sp(0.24), c: C.lime, p: [-0.24, 0.72, 0.02], s: [1.4, 0.5, 0.8], r: [0, 0.3, 0.4] },
    { geo: sp(0.24), c: C.green, p: [0.26, 0.76, -0.02], s: [1.4, 0.5, 0.8], r: [0, -0.3, -0.4] },
  ];
}
function sapling(id: string, a: string, b: string): Part[] {
  const out: Part[] = [
    { geo: sp(0.5), c: C.sand, p: [0, -0.62, 0], s: [1, 0.62, 1] },
    { geo: to(0.36, 0.06), c: C.oak, p: [0, -0.42, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.07, 0.1, 0.8, 10), c: b === C.white || b === C.red ? C.walnut : b, p: [0, -0.05, 0] },
  ];
  if (id.startsWith('birch')) out.push({ geo: cy(0.08, 0.11, 0.8, 10), c: C.white, p: [0, -0.05, 0] });
  if (id.startsWith('pine')) {
    out.push({ geo: co(0.56, 0.6, 9), c: a, p: [0, 0.3, 0] }, { geo: co(0.42, 0.5, 9), c: a, p: [0, 0.62, 0] }, { geo: co(0.26, 0.4, 9), c: C.green, p: [0, 0.9, 0] });
  } else if (id.startsWith('willow')) {
    out.push({ geo: cap(0.55, 1), c: a, p: [0, 0.45, 0], s: [1, 0.8, 1] });
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * PI * 2;
      out.push({ geo: ca(0.08, 0.4), c: i % 2 ? a : b, p: [0.45 * Math.cos(t), 0.32, -0.45 * Math.sin(t)] });
    }
  } else {
    out.push({ geo: sp(0.48), c: a, p: [0, 0.55, 0] }, { geo: sp(0.3), c: a, p: at(0.05, -0.32, 0.4) }, { geo: sp(0.3), c: a, p: at(-0.05, 0.34, 0.45) });
    out.push({ geo: sp(0.16), c: C.lime === a ? C.white : C.lime, p: at(0.3, -0.15, 0.72), s: [1.3, 0.8, 0.6] });
    if (id.startsWith('rowan')) for (const [f, r] of [[0.42, 0.1], [0.38, 0.25], [0.45, -0.12]] as const) out.push({ geo: sp(0.09), c: C.red, p: at(f, r, 0.35) });
  }
  return out;
}

/** The seed pod model for a seed item (not the crop seeds: those are FV4 sacks), or null. */
export function seedPodModel(id: string): THREE.Group | null {
  let icon: { colors: string[] };
  try {
    icon = getMaterialType(id as MaterialId).icon as { colors: string[] };
  } catch {
    return null;
  }
  const a = hex(icon.colors[0] ?? 'sand');
  const b = hex(icon.colors[1] ?? icon.colors[0] ?? 'oak');
  const kind = seedKind(id);
  const parts =
    kind === 'block' ? block(a, b, /glass|quartz/.test(id)) : kind === 'furniture' ? acorn(a, b) : kind === 'clothes' ? bean(a, b) : kind === 'drink' ? drink(a, b) : kind === 'sapling' ? sapling(id, a, b) : cropSeed(a, b);
  const g = meshes(parts);
  g.name = `seed:${id}`;
  return g;
}
