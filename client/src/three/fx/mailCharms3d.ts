// MAIL CHARMS (ui 13 Dec, FIXLIST MB-3): Quill the post-pigeon and his sealed letter as ICON CHARMS, the same baked 3D family as the HUD
// icons (chunky rounded parts, matte, key light top-left, no outline). Baked with the HUD set
// (node e2e/tools/icon-bake.mjs --set=hud --only=mail_ --live <port>) to client/src/assets/ui/icons/mail_*.png.
// The bird's WING is its own picture so the page can flap it (game/updateLetter3d.ts); body and wing share the 'face' pose.
// Drawn in the picture plane: x right, y up, z toward the camera; the bird is drawn looking right and MIRRORED (looks left), because the
// 'face' pose turns the -x side toward the camera: his face reads, and he flies in from the right toward the letter disc on the left.
import { C, co, cy, ext, line, rb, sp, star, to, type Part, type Shape } from './charmGeo.ts';

const PI = Math.PI;

/** Mirror parts across x = 0 (positions, rotations; every geometry here is symmetric about its own x except the wing outline). */
const mirror = (parts: Part[]): Part[] =>
  parts.map((q) => ({ ...q, p: q.p ? [-q.p[0], q.p[1], q.p[2]] : q.p, r: q.r ? [q.r[0], -q.r[1], -q.r[2]] : q.r }));

/** Quill without his near wing: a plump grey pigeon with a green neck ring, a navy post cap and a satchel with a letter peeking out. */
function bird(): Part[] {
  return mirror([
    // tail: two soft feathers
    { geo: sp(0.3), c: C.steel, p: [-0.82, 0.06, -0.06], s: [1.6, 0.42, 0.5], r: [0, 0, 0.32] },
    { geo: sp(0.28), c: C.silver, p: [-0.8, -0.06, 0.06], s: [1.5, 0.4, 0.5], r: [0, 0, 0.12] },
    // body and a soft cream belly
    { geo: sp(0.6), c: C.silver, p: [-0.1, -0.1, 0], s: [1.1, 0.95, 0.95] },
    { geo: sp(0.5), c: C.cream, p: [0.12, -0.24, 0.1], s: [0.95, 0.85, 0.9] },
    // neck ring (pigeon green) and a big round head
    { geo: to(0.28, 0.09), c: C.green, p: [0.38, 0.14, 0], r: [PI / 2, 0, -0.5] },
    { geo: sp(0.45), c: C.silver, p: [0.5, 0.44, 0.02] },
    // big eye with a glint, a rosy cheek
    { geo: sp(0.15), c: C.white, p: [0.68, 0.52, 0.32], s: [0.9, 1.1, 0.5] },
    { geo: sp(0.1), c: C.black, p: [0.72, 0.51, 0.38], s: [0.9, 1.1, 0.5] },
    { geo: sp(0.035), c: C.white, p: [0.69, 0.57, 0.44] },
    { geo: sp(0.08), c: C.rose, p: [0.6, 0.32, 0.38], s: [1.2, 0.75, 0.4] },
    // a short amber beak and the pale cere on top
    { geo: co(0.11, 0.22), c: C.amber, p: [0.98, 0.4, 0.02], r: [0, 0, -PI / 2] },
    { geo: sp(0.065), c: C.cream, p: [0.88, 0.47, 0.02] },
    // the post cap: navy crown tipped back, a forward brim, a brass badge
    { geo: cy(0.29, 0.33, 0.2), c: C.navy, p: [0.44, 0.84, 0.02], r: [0, 0, -0.16] },
    { geo: rb(0.34, 0.05, 0.44, 0.02), c: C.night, p: [0.74, 0.77, 0.02], r: [0, 0, -0.16] },
    { geo: sp(0.06), c: C.amber, p: [0.47, 0.84, 0.34], s: [1, 1, 0.45] },
    // the satchel on his side with its flap, buckle and a letter corner
    { geo: rb(0.46, 0.36, 0.2, 0.07), c: C.oak, p: [-0.28, -0.44, 0.48], r: [0, 0, 0.08] },
    { geo: rb(0.3, 0.1, 0.04, 0.02), c: C.cream, p: [-0.34, -0.24, 0.5], r: [0, 0, 0.18] },
    { geo: rb(0.48, 0.15, 0.22, 0.05), c: C.walnut, p: [-0.28, -0.3, 0.52], r: [0, 0, 0.08] },
    { geo: sp(0.045), c: C.butter, p: [-0.28, -0.38, 0.64] },
    // tucked feet
    { geo: rb(0.08, 0.2, 0.08, 0.03), c: C.amber, p: [0.06, -0.74, 0.14], r: [0, 0, 0.5] },
    { geo: rb(0.08, 0.2, 0.08, 0.03), c: C.amber, p: [-0.08, -0.74, -0.1], r: [0, 0, 0.5] },
  ]);
}

/** One flight feather: a rounded stadium outline from the root (0, 0) back along -x, `len` long, `w` wide, tipped down by `a`. */
function featherOutline(len: number, w: number, a: number): [number, number][] {
  const r = w / 2;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) pts.push([-r + r * Math.cos(-PI / 2 + (PI * i) / 8), r * Math.sin(-PI / 2 + (PI * i) / 8)]);
  for (let i = 0; i <= 8; i++) pts.push([-len + r + r * Math.cos(PI / 2 + (PI * i) / 8), r * Math.sin(PI / 2 + (PI * i) / 8)]);
  const c = Math.cos(a);
  const sn = Math.sin(a);
  // mirrored in x like the body (see mirror): the tip points right, behind a bird that looks left
  return pts.map(([x, y]) => [-(x * c + y * sn), -x * sn + y * c]);
}

/** The near wing (sits on Quill's shoulder, root at the left): four fanned flight feathers with slate tips and a pale covert. */
function wing(): Part[] {
  const out: Part[] = [];
  const F = [[1.3, 0.05], [1.14, 0.27], [0.98, 0.49], [0.82, 0.71]] as const;
  F.forEach(([len, a], i) => {
    const z = 0.04 * (F.length - i);
    out.push({ geo: ext(featherOutline(len + 0.1, 0.33, a), 0.06, 0.03), c: C.slate, p: [0, 0, z - 0.03] });
    out.push({ geo: ext(featherOutline(len, 0.32, a), 0.07, 0.035), c: i % 2 ? C.silver : C.steel, p: [0, 0, z] });
  });
  out.push(...mirror([
    { geo: sp(0.36), c: C.silver, p: [-0.24, 0.06, 0.24], s: [1.35, 0.68, 0.3], r: [0, 0, 0.12] },
    { geo: sp(0.06), c: C.white, p: [-0.36, 0.2, 0.33], s: [1.6, 0.7, 0.4] },
  ]));
  return out;
}

const FLAP: readonly [number, number][] = [[-0.72, 0.47], [0.72, 0.47], [0, -0.1]];

/** The sealed letter: a cream envelope, its sand flap, a red wax seal with a gold star, a little blue stamp. */
function letter(): Part[] {
  return [
    { geo: rb(1.5, 1.0, 0.1, 0.05), c: C.cream, p: [0, 0, 0] },
    ...line(-0.7, -0.46, -0.05, 0.02, 0.025, C.tan, 0.06),
    ...line(0.7, -0.46, 0.05, 0.02, 0.025, C.tan, 0.06),
    { geo: ext(FLAP, 0.03, 0.02), c: C.sand, p: [0, 0, 0.07] },
    // the stamp, top right
    { geo: rb(0.28, 0.32, 0.03, 0.02), c: C.white, p: [0.52, 0.25, 0.1] },
    { geo: rb(0.2, 0.24, 0.03, 0.02), c: C.sky, p: [0.52, 0.25, 0.12] },
    // the wax seal
    { geo: cy(0.22, 0.22, 0.08), c: C.red, p: [0, -0.08, 0.14], r: [PI / 2, 0, 0] },
    { geo: to(0.21, 0.045), c: C.wine, p: [0, -0.08, 0.17] },
    { geo: ext(star(5, 0.12, 0.055), 0.03, 0.01), c: C.butter, p: [0, -0.08, 0.2] },
    { geo: sp(0.035), c: C.white, p: [-0.12, 0.03, 0.21] },
  ];
}

/** The mail charm shapes (merged into HUD_SHAPES; ids mail_ so they never clash). */
export const MAIL_SHAPES: Readonly<Record<string, Shape>> = {
  mail_bird: { pose: 'face', parts: () => bird() },
  mail_wing: { pose: 'face', parts: () => wing() },
  mail_letter: { pose: 'face', roll: -0.1, parts: () => letter() },
};
