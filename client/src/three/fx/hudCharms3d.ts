// HUD ICONS R13 (owner 4 Dec: 'Worlds, Catalog, the pickaxe and Build are still ugly'): the corner stack (Worlds / Catalog / Build) and the
// hotbar punch disc (pickaxe) as ICON CHARMS, the same baked 3D family as the drink, dish, tab and tool icons (fx/iconCharms3d.ts):
// chunky rounded parts, matte, one key light from the top-left, no outline. Baked by the dev page with ?set=hud
// (node e2e/tools/icon-bake.mjs --set=hud --live) to client/src/assets/ui/icons/<name>.png, 64 px smooth (ui/pixelIcons.ts RENDERED).
// The pickaxe is the SHARED T-head of iconCharms3d.ts toolPickaxe (SKILL ICONS R3): one drawing for the skills panel and the HUD disc.
import * as THREE from 'three';
import { C, arc, cy, ext, rb, sp, to, xf, type Part, type Shape, type V3 } from './charmGeo.ts';
import { TAB_CHARMS, type BakeItem } from './iconBakeList.ts';
import { HUD_SHAPES_R15 } from './hudCharmsMenu3d.ts';
import { MAIL_SHAPES } from './mailCharms3d.ts';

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

// HUD ICONS R14 (4 Dec): the hotbar BAG and the GUIDE disc, then the worst pixel Menu tiles (settings, account), same family.
// BAG: a leather satchel seen from the front, a dark flap folded over its top with a brass buckle, a carry loop on top.
const FLAP: readonly [number, number][] = [[0.7, 0.42], [-0.7, 0.42], ...arc(-0.4, 0.06, 0.3, Math.PI, Math.PI * 1.5, 6), ...arc(0.4, 0.06, 0.3, Math.PI * 1.5, Math.PI * 2, 6)];
function satchel(): Part[] {
  return [
    { geo: rb(1.36, 1.24, 0.76, 0.4), c: C.clay, p: [0, -0.22, 0] },
    { geo: rb(1.4, 0.16, 0.8, 0.07), c: C.walnut, p: [0, 0.36, 0] },
    { geo: ext(FLAP, 0.1, 0.05), c: C.walnut, p: [0, 0.0, 0.42] },
    // the strap below the flap and the buckle on it (frame, dark hole, prong)
    { geo: rb(0.2, 0.42, 0.06, 0.02), c: C.walnut, p: [0, -0.52, 0.38] },
    { geo: rb(0.36, 0.3, 0.1, 0.05), c: C.amber, p: [0, -0.26, 0.5] },
    { geo: rb(0.18, 0.13, 0.06, 0.02), c: C.walnut, p: [0, -0.26, 0.54] },
    { geo: rb(0.05, 0.17, 0.05, 0.02), c: C.butter, p: [0, -0.26, 0.57] },
    // the carry loop on top
    { geo: to(0.3, 0.08, Math.PI), c: C.walnut, p: [0, 0.44, 0] },
  ];
}

// GUIDE A: a signpost, one fat golden arrow pointing right, on a little stone with grass.
const ARROW: readonly [number, number][] = [[-0.62, -0.2], [0.32, -0.2], [0.32, -0.4], [0.84, 0], [0.32, 0.4], [0.32, 0.2], [-0.62, 0.2]];
function signpost(): Part[] {
  return [
    { geo: sp(0.5), c: C.steel, p: [0, -0.92, 0], s: [1.35, 0.42, 1.05] },
    { geo: sp(0.17), c: C.green, p: [-0.5, -0.86, 0.3] },
    { geo: sp(0.14), c: C.lime, p: [0.48, -0.88, 0.32] },
    { geo: rb(0.22, 1.6, 0.22, 0.07), c: C.walnut, p: [0, -0.12, 0] },
    { geo: rb(0.3, 0.12, 0.3, 0.05), c: C.oak, p: [0, 0.72, 0] },
    { geo: ext(ARROW, 0.14, 0.06), c: C.amber, p: [0.08, 0.32, 0.16] },
    { geo: sp(0.06), c: C.walnut, p: [0, 0.32, 0.3] },
  ];
}

// GUIDE B: two boot prints on a round path stone.
function footsteps(): Part[] {
  const foot = (x: number, y: number, r: number): Part[] => [
    { geo: sp(0.24), c: C.cream, p: [x, y + 0.1, 0.13], s: [0.78, 1.25, 0.3], r: [0, 0, r] },
    { geo: sp(0.15), c: C.cream, p: [x + Math.sin(r) * 0.36, y - 0.3, 0.13], s: [0.95, 0.85, 0.3] },
  ];
  return [
    { geo: cy(0.92, 0.92, 0.18, 32), c: C.slate, p: [0, 0, -0.06], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.82, 0.82, 0.16, 32), c: C.steel, p: [0, 0.03, 0.02], r: [Math.PI / 2, 0, 0] },
    ...foot(-0.28, -0.18, 0.12),
    ...foot(0.28, 0.2, -0.12),
  ];
}

// SETTINGS: one chunky iron cog with a round hole (the hole shows the disc behind it).
function cogGeo(): THREE.BufferGeometry {
  const n = 8, ro = 0.86, ri = 0.64, sh = new THREE.Shape();
  for (let i = 0; i < n * 4; i++) {
    const a = (i / (n * 4)) * Math.PI * 2 + Math.PI / n / 4;
    const r = i % 4 === 1 || i % 4 === 2 ? ro : ri;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.26, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -0.09);
  return g;
}
function cog(): Part[] {
  return [
    { geo: cogGeo(), c: C.steel },
    { geo: to(0.42, 0.07), c: C.silver, p: [0, 0, 0.16] },
    { geo: to(0.27, 0.05), c: C.slate, p: [0, 0, 0.14] },
    // a small glint on the upper-left of the face (the key light's side)
    { geo: sp(0.07), c: C.white, p: [-0.48, 0.3, 0.17], s: [1.4, 1, 0.4] },
  ];
}

// ACCOUNT: our own plain doll, head and shoulders (26 Dec: the shield with a figure on it was an emblem).
function account(): Part[] {
  return [
    { geo: rb(1.12, 1.0, 0.8, 0.3), c: C.cream, p: [0, 0.38, 0] },
    { geo: rb(1.5, 0.66, 0.74, 0.24), c: C.sky, p: [0, -0.62, 0] },
    { geo: rb(0.62, 0.14, 0.78, 0.05), c: C.navy, p: [0, -0.32, 0.02] },
    { geo: sp(0.1), c: C.ink, p: [-0.24, 0.36, 0.4], s: [0.8, 1.4, 0.5] },
    { geo: sp(0.1), c: C.ink, p: [0.24, 0.36, 0.4], s: [0.8, 1.4, 0.5] },
  ];
}

/** The HUD charm shapes (ids prefixed hud_ so they never clash with the shared library). */
export const HUD_SHAPES: Readonly<Record<string, Shape>> = {
  hud_globe: { pose: 'stand', turn: 0.12, parts: () => globe() },
  hud_catalog: { pose: 'face', roll: 0.08, parts: () => catalog() },
  hud_build: { pose: 'face', parts: () => build() },
  hud_bag: { pose: 'stand', turn: 0.55, parts: () => satchel() },
  hud_signpost: { pose: 'stand', turn: 0.55, parts: () => signpost() },
  hud_steps: { pose: 'face', parts: () => footsteps() },
  hud_cog: { pose: 'face', roll: 0.1, parts: () => cog() },
  hud_account: { pose: 'face', parts: () => account() },
  ...HUD_SHAPES_R15,
  ...MAIL_SHAPES,
};

const IRON = R(C.slate, C.steel, C.silver);
const NONE = R(C.walnut, C.oak, C.sand);
/** 26 Dec (owner: real pixel pictures in the whole UI): the HUD pictures ship as 32 px pixel art made from the 128 px bake (or the sheet) by
 *  art-src/ui-icons/knoppen-26dec/build.py. Run that script after `icon-bake.mjs --set=hud --live`, or the smooth bake is back. */
export const HUD_SIZE = 32;
/** The letter and Quill (game/updateLetter3d.ts) are shown large and stay smooth bakes; the pickaxe's pixel picture is ui/pixel/icons/pickaxe.png
 *  (iconBakeList.ts TOOL_UI writes the same file at this size). */
const BAKE_SIZE = 128;
/** One HUD bake item: a 128 px action charm. */
const hud = (name: string, shape: string, ramp = NONE): BakeItem => ({ out: `ui/icons/${name}.png`, shape, ramp, size: HUD_SIZE, group: 'action' });
/** The bake list of ?set=hud: the corner stack, the punch disc, the hotbar bag, the guide disc, the Menu tiles and the action buttons. */
export const HUD_BAKE: readonly BakeItem[] = [
  { out: 'ui/icons/worlds.png', shape: 'hud_globe', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/catalog.png', shape: 'hud_catalog', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/build.png', shape: 'hud_build', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/pickaxe.png', shape: 'pickaxe', ramp: IRON, size: BAKE_SIZE, group: 'tool' },
  // R14: the hotbar bag, the guide disc (+ the Try next tile), the Settings and Account tiles
  { out: 'ui/icons/bag.png', shape: 'hud_backpack', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/firststeps.png', shape: 'hud_signpost', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/settings.png', shape: 'hud_cog', ramp: NONE, size: HUD_SIZE, group: 'action' },
  { out: 'ui/icons/account.png', shape: 'hud_account', ramp: NONE, size: HUD_SIZE, group: 'action' },
  // R14: Menu tiles that reuse the panel TAB charm of the same name (one drawing for the tab row and the Menu)
  ...(['quest', 'journal'] as const).map((n): BakeItem => hud(n, TAB_CHARMS[n]![0], TAB_CHARMS[n]![1])),
  // R15: the rest of the HUD and Menu glyphs. Menu tiles with a panel tab of the same meaning reuse its charm (packs, glass, pond fish,
  // run potion / food); the workshop anvil and the room house got their own lighter / taller HUD drawings (R14 critique).
  hud('workshop', 'hud_anvil'), hud('house', 'hud_house'),
  hud('packs', TAB_CHARMS.packs![0], TAB_CHARMS.packs![1]), hud('glass', TAB_CHARMS.glass![0], TAB_CHARMS.glass![1]),
  hud('fish', TAB_CHARMS.fish![0], TAB_CHARMS.fish![1]), hud('run_potion', TAB_CHARMS.potion![0], TAB_CHARMS.potion![1]),
  hud('run_food', TAB_CHARMS.food![0], TAB_CHARMS.food![1]),
  hud('avatar', 'hud_tunic'), hud('camera', 'hud_camera'), hud('smile', 'hud_smile'), hud('board', 'hud_board'), hud('lantern', 'hud_lantern'),
  hud('sign_open', 'hud_sign_open'), hud('sign_shut', 'hud_sign_shut'), hud('skills', 'hud_skills'), hud('run_leave', 'hud_leave'),
  hud('punch', 'hud_fist'), hud('jump', 'hud_jump'), hud('dodge', 'hud_dodge'), hud('more', 'hud_more'),
  // R15: the rest of the emote wheel, so its five discs match the smile
  hud('big_smile', 'hud_big_smile'), hud('sleep', 'hud_moon'), hud('heart', TAB_CHARMS.heart![0], TAB_CHARMS.heart![1]),
  // MB-3 (13 Dec): Quill the post-pigeon (body + a separate flapping wing) and the sealed letter (game/updateLetter3d.ts)
  { ...hud('mail_bird', 'mail_bird'), size: BAKE_SIZE }, { ...hud('mail_wing', 'mail_wing'), size: BAKE_SIZE }, { ...hud('mail_letter', 'mail_letter'), size: BAKE_SIZE },
];
/** R14 dev only (art-src, never shipped): the guide candidate that lost the 24 px silhouette test. */
export const HUD_CANDIDATES: readonly BakeItem[] = [{ out: 'ui/icons/firststeps_steps.png', shape: 'hud_steps', ramp: NONE, size: 64, group: 'action' }];
