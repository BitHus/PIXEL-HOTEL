// HUD ICONS R13 (owner 4 Dec: 'Worlds, Catalog, the pickaxe and Build are still ugly'): the corner stack (Worlds / Catalog / Build) and the
// hotbar punch disc (pickaxe) as ICON CHARMS, the same baked 3D family as the drink, dish, tab and tool icons (fx/iconCharms3d.ts):
// chunky rounded parts, matte, one key light from the top-left, no outline. Baked by the dev page with ?set=hud
// (node e2e/tools/icon-bake.mjs --set=hud --live) to client/src/assets/ui/icons/<name>.png, 64 px smooth (ui/pixelIcons.ts RENDERED).
// The pickaxe is the SHARED T-head of iconCharms3d.ts toolPickaxe (SKILL ICONS R3): one drawing for the skills panel and the HUD disc.
import * as THREE from 'three';
import { C, cy, ext, rb, sp, to, xf, type Part, type Shape, type V3 } from './charmGeo.ts';
import type { BakeItem } from './iconBakeList.ts';

const R = (d: string, m: string, l: string): { d: string; m: string; l: string } => ({ d, m, l });

/** A point on the unit sphere from yaw / pitch (radians), times r: continents sit on the side the camera sees (+x +z). */
const onBall = (yaw: number, pitch: number, r: number, cy0: number): V3 =>
  [Math.sin(yaw) * Math.cos(pitch) * r, cy0 + Math.sin(pitch) * r, Math.cos(yaw) * Math.cos(pitch) * r];

// WORLDS: a chunky globe (sea + two fat continents + an ice cap) in a brass half ring on a walnut stand.
function globe(): Part[] {
  const y = 0.2;
  const land: [number, number, number, string][] = [
    // [yaw, pitch, radius, colour]: a big continent left, a smaller one right, a little island, the north cap
    [0.15, 0.22, 0.3, C.green], [0.38, 0.38, 0.24, C.green], [-0.05, -0.05, 0.22, C.green], [0.2, 0.3, 0.17, C.lime],
    [1.05, -0.15, 0.25, C.green], [1.2, -0.38, 0.2, C.green], [1.0, 0.0, 0.14, C.lime],
    [0.55, -0.55, 0.12, C.green], [1.45, 0.35, 0.2, C.green], [1.6, 0.18, 0.15, C.green],
  ];
  const out: Part[] = [{ geo: sp(0.7), c: C.sky, p: [0, y, 0] }];
  for (const [a, b, r, c] of land) out.push({ geo: sp(r), c, p: onBall(a, b, 0.7 - r * 0.62, y) });
  out.push(
    { geo: sp(0.24), c: C.white, p: [0, y + 0.56, 0], s: [1.25, 0.6, 1.25] },
    // the brass meridian half ring and its pins
    { geo: to(0.86, 0.075, Math.PI), c: C.amber, p: [0, y, 0], r: [0, Math.PI / 4, Math.PI / 2] },
    { geo: sp(0.1), c: C.butter, p: [0, y + 0.86, 0] },
    { geo: sp(0.1), c: C.amber, p: [0, y - 0.86, 0] },
    // stand
    { geo: cy(0.1, 0.13, 0.3, 12), c: C.walnut, p: [0, -0.78, 0] },
    { geo: cy(0.46, 0.52, 0.16, 28), c: C.walnut, p: [0, -0.96, 0] },
    { geo: cy(0.4, 0.46, 0.05, 28), c: C.oak, p: [0, -0.86, 0] },
  );
  return out;
}

// CATALOG: an open book (red cover, two cream pages with lines, a ribbon) and a gold price tag on a string at its corner.
const TAG: readonly [number, number][] = [[-0.2, 0.2], [0.26, 0.2], [0.36, 0], [0.26, -0.2], [-0.2, -0.2]];
function catalog(): Part[] {
  const out: Part[] = [
    { geo: rb(1.86, 1.62, 0.1, 0.05), c: C.wine, p: [0, 0, -0.12] },
    { geo: rb(0.86, 1.46, 0.1, 0.04), c: C.cream, p: [-0.45, 0.02, 0], r: [0, 0.22, 0] },
    { geo: rb(0.86, 1.46, 0.1, 0.04), c: C.cream, p: [0.45, 0.02, 0], r: [0, -0.22, 0] },
    { geo: cy(0.07, 0.07, 1.5, 10), c: C.red, p: [0, 0.0, -0.06] },
    // the ribbon hanging out at the bottom
    { geo: rb(0.1, 0.42, 0.03, 0.01), c: C.red, p: [0.1, -0.86, 0.04] },
  ];
  // text lines (left: 4, right: a picture box + 2 lines)
  for (const [i, w] of [0.56, 0.62, 0.48, 0.58, 0.5].entries()) out.push({ geo: rb(w, 0.08, 0.03, 0.015), c: C.tan, p: [-0.47 - (0.6 - w) / 2, 0.48 - i * 0.22, 0.09], r: [0, 0.22, 0] });
  out.push({ geo: rb(0.52, 0.42, 0.03, 0.03), c: C.sky, p: [0.45, 0.38, 0.09], r: [0, -0.22, 0] });
  for (const [i, w] of [0.56, 0.42].entries()) out.push({ geo: rb(w, 0.07, 0.03, 0.015), c: C.tan, p: [0.45 - (0.56 - w) / 2, -0.04 - i * 0.22, 0.09], r: [0, -0.22, 0] });
  // the price tag: string from the page corner, the tag tipped down-right, its hole, a coin stamped on it
  out.push(
    { geo: cy(0.022, 0.022, 0.4, 6), c: C.walnut, p: [0.74, -0.42, 0.14], r: [0, 0, 0.75] },
    { geo: ext(xf(TAG, 1.35), 0.1, 0.04), c: C.amber, p: [0.88, -0.7, 0.18], r: [0, 0, -0.62] },
    { geo: cy(0.05, 0.05, 0.12, 10), c: C.walnut, p: [0.78, -0.55, 0.22], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.13, 0.13, 0.05, 16), c: C.butter, p: [0.97, -0.77, 0.27], r: [Math.PI / 2, 0, 0] },
  );
  return out;
}

// BUILD: a grass-topped dirt block, three faces showing, and an iron hammer laid across its top-right corner.
function build(): Part[] {
  const turn = new THREE.Euler(0.42, -0.62, 0);
  const at = (x: number, y: number, z: number, dx: number, dy: number): V3 => {
    const v = new THREE.Vector3(x, y, z).applyEuler(turn);
    return [v.x + dx, v.y + dy, v.z];
  };
  const r: V3 = [turn.x, turn.y, turn.z];
  const bx = -0.12, by = -0.18;
  const out: Part[] = [
    { geo: rb(1.2, 0.86, 1.2, 0.14), c: C.oak, p: at(0, -0.14, 0, bx, by), r },
    { geo: rb(1.26, 0.38, 1.26, 0.14), c: C.green, p: at(0, 0.44, 0, bx, by), r },
    { geo: rb(0.16, 0.1, 0.16, 0.04), c: C.walnut, p: at(-0.25, -0.2, 0.61, bx, by), r },
    { geo: rb(0.14, 0.1, 0.14, 0.04), c: C.walnut, p: at(0.28, -0.4, 0.61, bx, by), r },
    // grass tufts hanging over the front edge
    { geo: rb(0.22, 0.16, 0.08, 0.04), c: C.green, p: at(-0.34, 0.22, 0.63, bx, by), r },
    { geo: rb(0.18, 0.12, 0.08, 0.04), c: C.green, p: at(0.26, 0.22, 0.63, bx, by), r },
  ];
  // the hammer: handle from bottom-right up to the top-right, head across its tip (picture plane, in front of the block)
  const h0: [number, number] = [0.66, -0.66], h1: [number, number] = [0.16, 0.5];
  const ang = Math.atan2(h1[1] - h0[1], h1[0] - h0[0]);
  const len = Math.hypot(h1[0] - h0[0], h1[1] - h0[1]);
  const mid: V3 = [(h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2, 0.7];
  const rz = ang - Math.PI / 2;
  const along = (t: number, side = 0): V3 => [h0[0] + Math.cos(ang) * t + Math.cos(rz) * side, h0[1] + Math.sin(ang) * t + Math.sin(rz) * side, 0.7];
  const top = len + 0.02;
  out.push(
    { geo: rb(0.2, len, 0.2, 0.08), c: C.tan, p: mid, r: [0, 0, rz] },
    { geo: rb(0.26, 0.4, 0.26, 0.1), c: C.walnut, p: along(0.24), r: [0, 0, rz] },
    { geo: rb(0.8, 0.36, 0.36, 0.1), c: C.steel, p: along(top), r: [0, 0, rz] },
    // the striking face (left, toward the block) and the claw-less back end, one step lighter
    { geo: rb(0.12, 0.44, 0.44, 0.05), c: C.silver, p: along(top, -0.39), r: [0, 0, rz] },
    { geo: rb(0.1, 0.4, 0.4, 0.05), c: C.silver, p: along(top, 0.4), r: [0, 0, rz] },
    { geo: rb(0.3, 0.46, 0.44, 0.08), c: C.slate, p: along(top), r: [0, 0, rz] },
  );
  return out;
}

/** The HUD charm shapes (ids prefixed hud_ so they never clash with the shared library). */
export const HUD_SHAPES: Readonly<Record<string, Shape>> = {
  hud_globe: { pose: 'stand', turn: 0.12, parts: () => globe() },
  hud_catalog: { pose: 'face', roll: 0.08, parts: () => catalog() },
  hud_build: { pose: 'face', parts: () => build() },
};

const IRON = R(C.slate, C.steel, C.silver);
const NONE = R(C.walnut, C.oak, C.sand);
/** The bake list of ?set=hud: the corner stack and the punch disc, 64 px each (the HUD shows them at 28 to 34 CSS px). */
export const HUD_BAKE: readonly BakeItem[] = [
  { out: 'ui/icons/worlds.png', shape: 'hud_globe', ramp: NONE, size: 64, group: 'action' },
  { out: 'ui/icons/catalog.png', shape: 'hud_catalog', ramp: NONE, size: 64, group: 'action' },
  { out: 'ui/icons/build.png', shape: 'hud_build', ramp: NONE, size: 64, group: 'action' },
  { out: 'ui/icons/pickaxe.png', shape: 'pickaxe', ramp: IRON, size: 64, group: 'tool' },
];
