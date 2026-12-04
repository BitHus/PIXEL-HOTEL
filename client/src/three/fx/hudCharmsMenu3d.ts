// HUD ICONS R15 (4 Dec, owner: every HUD / Menu icon in ONE smooth style): the remaining pixel HUD and Menu glyphs as baked ICON CHARMS,
// the same family as hudCharms3d.ts (chunky rounded parts, matte, key light top-left, no outline). Each one is drawn to read as a
// black silhouette at 24 px: one big shape, at most one emblem on it. Also the R14 weak ones: the bag is now a tall BACKPACK (light body,
// dark flap, two buckles, a pocket) instead of a low briefcase, the workshop anvil is silver on an oak stump with a glowing bar, the house
// is taller and fills its tile.
import { C, arc, co, cy, ext, rb, sp, star, to, xf, type Part, type Shape } from './charmGeo.ts';

type P2 = readonly [number, number];

// BAG (fix R14): a tall backpack seen from the front. Body one step LIGHTER (oak) than the flap (walnut), so flap vs body reads at 24 px.
const PACK_FLAP: readonly P2[] = [[-0.56, 0.5], [0.56, 0.5], [0.56, 0.16], ...arc(0.3, 0.16, 0.26, 0, -Math.PI / 2, 5), ...arc(-0.3, 0.16, 0.26, -Math.PI / 2, -Math.PI, 5)];
function backpack(): Part[] {
  return [
    { geo: rb(1.16, 1.5, 0.66, 0.36), c: C.clay, p: [0, -0.12, 0] },
    // the shoulder straps showing at both sides
    { geo: rb(0.14, 1.36, 0.2, 0.06), c: C.ink, p: [-0.6, -0.04, -0.18] },
    { geo: rb(0.14, 1.36, 0.2, 0.06), c: C.ink, p: [0.6, -0.04, -0.18] },
    { geo: to(0.42, 0.07, Math.PI), c: C.ink, p: [0, 0.6, -0.22], s: [1.4, 0.5, 1] },
    // the dark flap over the top, folded down the front
    { geo: rb(1.2, 0.34, 0.7, 0.16), c: C.walnut, p: [0, 0.5, 0] },
    { geo: ext(PACK_FLAP, 0.08, 0.04), c: C.walnut, p: [0, 0.06, 0.34] },
    // two straps from the flap down onto the pocket, each with a brass buckle
    ...[-0.3, 0.3].flatMap((x): Part[] => [
      { geo: rb(0.13, 0.5, 0.05, 0.02), c: C.walnut, p: [x, -0.22, 0.43] },
      { geo: rb(0.22, 0.17, 0.07, 0.03), c: C.amber, p: [x, -0.14, 0.47] },
    ]),
    // the front pocket (lighter)
    { geo: rb(0.9, 0.44, 0.18, 0.1), c: C.oak, p: [0, -0.6, 0.32] },
    // the carry loop
    { geo: to(0.2, 0.07, Math.PI), c: C.walnut, p: [0, 0.66, 0] },
  ];
}

// WORKSHOP (fix R14): a SILVER anvil on an oak stump, a glowing orange bar on its face (warm, light, not grey on navy).
function anvil(): Part[] {
  return [
    { geo: cy(0.5, 0.56, 0.36, 24), c: C.oak, p: [0, -0.64, 0] },
    { geo: cy(0.48, 0.48, 0.04, 24), c: C.sand, p: [0, -0.45, 0] },
    { geo: to(0.3, 0.025), c: C.oak, p: [0, -0.425, 0], r: [Math.PI / 2, 0, 0] },
    { geo: rb(1.0, 0.26, 0.62, 0.06), c: C.steel, p: [0, -0.3, 0] },
    { geo: rb(0.52, 0.42, 0.42, 0.06), c: C.steel, p: [0, 0.0, 0] },
    { geo: rb(1.3, 0.4, 0.68, 0.08), c: C.silver, p: [-0.06, 0.38, 0] },
    { geo: co(0.34, 0.7, 16), c: C.silver, p: [0.92, 0.42, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.75] },
    { geo: rb(1.16, 0.04, 0.56, 0.02), c: C.white, p: [-0.1, 0.59, 0] },
    // the hot bar
    { geo: rb(0.6, 0.16, 0.24, 0.07), c: C.orange, p: [-0.16, 0.68, 0.04] },
    { geo: rb(0.44, 0.05, 0.14, 0.02), c: C.butter, p: [-0.18, 0.765, 0.04] },
  ];
}

// ROOM (fix R14): a taller cottage (two-storey walls, steep roof, lit window, door, chimney): fills the tile.
function house(): Part[] {
  return [
    { geo: rb(1.12, 1.06, 0.98, 0.08), c: C.cream, p: [0, -0.36, 0] },
    { geo: cy(0.01, 0.98, 0.98, 4), c: C.rust, p: [0, 0.66, 0], s: [1.12, 1, 0.98], r: [0, Math.PI / 4, 0], flat: true },
    { geo: rb(0.2, 0.5, 0.2, 0.04), c: C.walnut, p: [0.34, 0.78, -0.18] },
    { geo: rb(0.34, 0.56, 0.08, 0.05), c: C.walnut, p: [0.2, -0.6, 0.5] },
    { geo: sp(0.035), c: C.amber, p: [0.31, -0.6, 0.55] },
    { geo: rb(0.3, 0.3, 0.06, 0.04), c: C.amber, p: [-0.28, -0.24, 0.5] },
    { geo: rb(0.06, 0.32, 0.08, 0.02), c: C.walnut, p: [-0.28, -0.24, 0.53] },
    { geo: rb(0.32, 0.06, 0.08, 0.02), c: C.walnut, p: [-0.28, -0.24, 0.53] },
  ];
}

// AVATAR (wardrobe): a green tunic on a wooden hanger, belt with a brass buckle, cream collar.
const TUNIC: readonly P2[] = [[0, 0.44], [0.22, 0.6], [0.62, 0.54], [0.98, 0.2], [0.74, -0.02], [0.5, 0.16], [0.54, -0.9], [-0.54, -0.9], [-0.5, 0.16], [-0.74, -0.02], [-0.98, 0.2], [-0.62, 0.54], [-0.22, 0.6]];
function tunic(): Part[] {
  return [
    { geo: to(0.16, 0.045, Math.PI * 1.3), c: C.steel, p: [0.0, 0.84, -0.04], r: [0, 0, -0.2] },
    { geo: cy(0.06, 0.06, 1.3, 10), c: C.walnut, p: [0, 0.6, -0.02], r: [0, 0, Math.PI / 2] },
    { geo: ext(TUNIC, 0.18, 0.06), c: C.green, p: [0, -0.02, 0.06] },
    { geo: ext([[0, 0.28], [0.24, 0.58], [-0.24, 0.58]], 0.06, 0.03), c: C.cream, p: [0, 0, 0.2] },
    { geo: rb(1.12, 0.18, 0.08, 0.04), c: C.walnut, p: [0, -0.4, 0.2] },
    { geo: rb(0.22, 0.24, 0.1, 0.04), c: C.amber, p: [0, -0.4, 0.25] },
    // hem band
    { geo: rb(1.06, 0.1, 0.06, 0.03), c: C.forest, p: [0, -0.84, 0.18] },
  ];
}

// PHOTO: an old box camera (walnut leather body, silver top plate, a big lens, a brass flash cup).
function camera(): Part[] {
  return [
    { geo: rb(1.7, 0.82, 0.62, 0.14), c: C.walnut, p: [0, -0.16, 0] },
    { geo: rb(1.7, 0.32, 0.64, 0.12), c: C.silver, p: [0, 0.36, 0] },
    { geo: rb(0.5, 0.3, 0.46, 0.08), c: C.steel, p: [-0.12, 0.6, 0] },
    { geo: cy(0.16, 0.1, 0.26, 16), c: C.amber, p: [-0.58, 0.62, 0] },
    { geo: rb(0.2, 0.1, 0.2, 0.04), c: C.red, p: [0.56, 0.56, 0] },
    { geo: cy(0.5, 0.5, 0.3, 32), c: C.steel, p: [0.08, -0.06, 0.4], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.38, 0.38, 0.1, 32), c: C.black, p: [0.08, -0.06, 0.58], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.28, 0.28, 0.06, 32), c: C.sky, p: [0.08, -0.06, 0.62], r: [Math.PI / 2, 0, 0] },
    { geo: sp(0.08), c: C.white, p: [-0.02, 0.06, 0.66], s: [1.3, 1, 0.4] },
  ];
}

// EMOTES: a round butter face, two eyes, a wide smile, rosy cheeks.
function smile(): Part[] {
  return [
    { geo: sp(0.9), c: C.butter, s: [1, 1, 0.55] },
    { geo: sp(0.14), c: C.black, p: [-0.3, 0.22, 0.45], s: [0.85, 1.4, 0.5] },
    { geo: sp(0.14), c: C.black, p: [0.3, 0.22, 0.45], s: [0.85, 1.4, 0.5] },
    { geo: sp(0.04), c: C.white, p: [-0.33, 0.3, 0.52] },
    { geo: sp(0.04), c: C.white, p: [0.27, 0.3, 0.52] },
    { geo: to(0.4, 0.085, Math.PI), c: C.walnut, p: [0, -0.06, 0.44], r: [0, 0, Math.PI], s: [1, 0.9, 1] },
    { geo: sp(0.15), c: C.rose, p: [-0.56, -0.12, 0.38], s: [1.1, 0.7, 0.4] },
    { geo: sp(0.15), c: C.rose, p: [0.56, -0.12, 0.38], s: [1.1, 0.7, 0.4] },
    { geo: sp(0.12), c: C.white, p: [-0.42, 0.52, 0.38], s: [1.4, 1, 0.4] },
  ];
}

// EMOTE WHEEL (dance / laugh): the same face, happy closed eyes (two arcs) and a wide OPEN mouth with a red tongue.
const MOUTH: readonly P2[] = [[-0.46, 0.0], [0.46, 0.0], ...arc(0, 0.0, 0.46, 0, -Math.PI, 14).slice(1, -1)];
function bigSmile(): Part[] {
  return [
    { geo: sp(0.9), c: C.butter, s: [1, 1, 0.55] },
    { geo: to(0.13, 0.05, Math.PI), c: C.black, p: [-0.3, 0.18, 0.46] },
    { geo: to(0.13, 0.05, Math.PI), c: C.black, p: [0.3, 0.18, 0.46] },
    { geo: ext(MOUTH, 0.06, 0.03), c: C.walnut, p: [0, -0.08, 0.46] },
    { geo: sp(0.2), c: C.red, p: [0, -0.4, 0.47], s: [1.1, 0.5, 0.3] },
    { geo: sp(0.15), c: C.rose, p: [-0.6, -0.1, 0.38], s: [1.1, 0.7, 0.4] },
    { geo: sp(0.15), c: C.rose, p: [0.6, -0.1, 0.38], s: [1.1, 0.7, 0.4] },
    { geo: sp(0.12), c: C.white, p: [-0.42, 0.52, 0.38], s: [1.4, 1, 0.4] },
  ];
}

// EMOTE WHEEL (sleep): a butter crescent moon with two small stars.
const MOON: readonly P2[] = [...arc(0, 0, 0.82, Math.PI * 0.32, Math.PI * 1.68, 22), ...arc(0.36, 0.06, 0.62, Math.PI * 1.55, Math.PI * 0.45, 18).slice(1, -1)];
function moon(): Part[] {
  return [
    { geo: ext(MOON, 0.26, 0.08), c: C.butter, p: [-0.12, 0, 0] },
    { geo: ext(star(4, 0.26, 0.09), 0.1, 0.03), c: C.white, p: [0.56, 0.48, 0.05] },
    { geo: ext(star(4, 0.17, 0.06), 0.1, 0.03), c: C.cream, p: [0.66, -0.2, 0.05] },
    { geo: sp(0.06), c: C.cream, p: [0.3, 0.86, 0.05] },
  ];
}

// COMMISSIONS: a cork notice board in a walnut frame with three pinned notes.
function board(): Part[] {
  return [
    { geo: rb(1.84, 1.5, 0.18, 0.08), c: C.walnut },
    { geo: rb(1.56, 1.22, 0.08, 0.04), c: C.tan, p: [0, 0, 0.08] },
    { geo: rb(0.6, 0.74, 0.04, 0.02), c: C.cream, p: [-0.38, 0.08, 0.14], r: [0, 0, 0.08] },
    ...[0.26, 0.1, -0.06, -0.22].map((y, i): Part => ({ geo: rb(i === 3 ? 0.26 : 0.4, 0.06, 0.03, 0.015), c: C.oak, p: [-0.38 + y * 0.08 - (i === 3 ? 0.07 : 0), y, 0.17], r: [0, 0, 0.08] })),
    { geo: rb(0.56, 0.46, 0.04, 0.02), c: C.cream, p: [0.4, 0.26, 0.14], r: [0, 0, -0.12] },
    { geo: rb(0.5, 0.36, 0.04, 0.02), c: C.butter, p: [0.42, -0.34, 0.14], r: [0, 0, 0.06] },
    { geo: sp(0.08), c: C.red, p: [-0.38, 0.4, 0.2] },
    { geo: sp(0.08), c: C.sky, p: [0.4, 0.42, 0.2] },
    { geo: sp(0.08), c: C.green, p: [0.42, -0.2, 0.2] },
  ];
}

// MIDWINTER: a hanging iron lantern with a warm glowing body and a flame.
function lantern(): Part[] {
  return [
    { geo: to(0.2, 0.06), c: C.slate, p: [0, 0.94, 0] },
    { geo: co(0.68, 0.4, 4), c: C.slate, p: [0, 0.6, 0], r: [0, Math.PI / 4, 0], flat: true },
    { geo: rb(0.98, 0.1, 0.98, 0.04), c: C.dusk, p: [0, 0.4, 0] },
    { geo: rb(0.82, 0.9, 0.82, 0.06), c: C.amber, p: [0, -0.06, 0] },
    { geo: sp(0.24), c: C.butter, p: [0, -0.14, 0.38], s: [0.9, 1.3, 0.4] },
    { geo: co(0.12, 0.3, 10), c: C.white, p: [0, 0.12, 0.42] },
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]): Part => ({ geo: rb(0.1, 0.9, 0.1, 0.03), c: C.dusk, p: [a! * 0.42, -0.06, b! * 0.42] })),
    { geo: rb(1.0, 0.16, 1.0, 0.05), c: C.slate, p: [0, -0.56, 0] },
  ];
}

// OPEN / SHUT: the hanging tavern sign (bar, two cords, a board); OPEN = green board with a foaming mug, SHUT = wine board with a padlock.
function sign(open: boolean): Part[] {
  const out: Part[] = [
    { geo: cy(0.07, 0.07, 1.9, 10), c: C.walnut, p: [0, 0.78, -0.04], r: [0, 0, Math.PI / 2] },
    { geo: sp(0.1), c: C.amber, p: [-0.95, 0.78, -0.04] },
    { geo: sp(0.1), c: C.amber, p: [0.95, 0.78, -0.04] },
    { geo: cy(0.03, 0.03, 0.34, 6), c: C.steel, p: [-0.56, 0.6, 0] },
    { geo: cy(0.03, 0.03, 0.34, 6), c: C.steel, p: [0.56, 0.6, 0] },
    { geo: rb(1.8, 1.1, 0.16, 0.1), c: C.walnut, p: [0, -0.1, 0] },
    { geo: rb(1.56, 0.86, 0.06, 0.05), c: open ? C.green : C.wine, p: [0, -0.1, 0.08] },
  ];
  if (open) {
    out.push(
      { geo: rb(0.44, 0.52, 0.12, 0.08), c: C.amber, p: [-0.04, -0.18, 0.16] },
      { geo: to(0.15, 0.05, Math.PI), c: C.amber, p: [0.19, -0.16, 0.16], r: [0, 0, -Math.PI / 2] },
      { geo: rb(0.44, 0.04, 0.13, 0.02), c: C.clay, p: [-0.04, -0.3, 0.17] },
      { geo: sp(0.14), c: C.cream, p: [-0.16, 0.12, 0.18], s: [1, 0.8, 0.5] },
      { geo: sp(0.15), c: C.cream, p: [0.04, 0.15, 0.18], s: [1, 0.8, 0.5] },
      { geo: sp(0.11), c: C.white, p: [0.14, 0.1, 0.2], s: [1, 0.8, 0.5] },
    );
  } else {
    out.push(
      { geo: to(0.15, 0.06, Math.PI), c: C.silver, p: [0, 0.0, 0.14] },
      { geo: cy(0.06, 0.06, 0.1, 8), c: C.silver, p: [-0.15, -0.04, 0.14] },
      { geo: cy(0.06, 0.06, 0.1, 8), c: C.silver, p: [0.15, -0.04, 0.14] },
      { geo: rb(0.5, 0.4, 0.14, 0.08), c: C.amber, p: [0, -0.26, 0.17] },
      { geo: sp(0.05), c: C.ink, p: [0, -0.22, 0.25] },
      { geo: rb(0.04, 0.1, 0.04, 0.01), c: C.ink, p: [0, -0.3, 0.25] },
    );
  }
  return out;
}

// SKILLS: a small round tree with three golden skill beads in its crown.
function skillTree(): Part[] {
  return [
    { geo: sp(0.5), c: C.green, p: [0, -0.84, 0], s: [1.3, 0.3, 1.1] },
    { geo: cy(0.13, 0.2, 0.9, 12), c: C.walnut, p: [0, -0.38, 0] },
    { geo: sp(0.4), c: C.green, p: [-0.46, 0.22, 0] },
    { geo: sp(0.4), c: C.green, p: [0.46, 0.2, 0] },
    { geo: sp(0.56), c: C.green, p: [0, 0.4, 0] },
    { geo: sp(0.3), c: C.lime, p: [-0.16, 0.64, 0.22] },
    ...([[-0.48, 0.18], [0.4, 0.3], [0.02, 0.62]] as const).map(([x, y]): Part => ({ geo: sp(0.12), c: C.butter, p: [x, y, 0.42] })),
  ];
}

// LEAVE THE RUN: a stone arch with a wooden door and a green arrow stepping out to the right.
const ARCH_OUT: readonly P2[] = [[-0.62, -0.9], [0.62, -0.9], [0.62, 0.2], ...arc(0, 0.2, 0.62, 0, Math.PI, 14).slice(1, -1), [-0.62, 0.2]];
const ARROW: readonly P2[] = [[-0.5, -0.16], [0.14, -0.16], [0.14, -0.38], [0.6, 0], [0.14, 0.38], [0.14, 0.16], [-0.5, 0.16]];
function leave(): Part[] {
  return [
    { geo: ext(ARCH_OUT, 0.2, 0.06), c: C.steel, p: [-0.2, 0, 0] },
    { geo: ext(xf(ARCH_OUT, 0.76, 0, -0.2), 0.06, 0.04), c: C.walnut, p: [-0.2, 0, 0.12] },
    { geo: rb(0.05, 1.1, 0.04, 0.01), c: C.ink, p: [-0.2, -0.32, 0.17] },
    { geo: sp(0.06), c: C.amber, p: [0.04, -0.36, 0.18] },
    { geo: ext(ARROW, 0.18, 0.06), c: C.lime, p: [0.36, -0.42, 0.3] },
  ];
}

// PUNCH: the front-on fist (sk_fist drawing) in natural colours, no burst.
function fist(): Part[] {
  return [
    { geo: rb(1.04, 0.78, 0.6, 0.26), c: C.peach, p: [0, -0.02, 0] },
    ...[-0.39, -0.13, 0.13, 0.39].map((x, i): Part => ({ geo: rb(0.25, 0.42, 0.62, 0.12), c: C.peach, p: [x, 0.34 - (i === 0 || i === 3 ? 0.04 : 0), 0.06] })),
    ...[-0.26, 0, 0.26].map((x): Part => ({ geo: rb(0.025, 0.3, 0.05, 0.01), c: C.tan, p: [x, 0.36, 0.38] })),
    { geo: rb(0.66, 0.24, 0.3, 0.11), c: C.peach, p: [-0.1, -0.12, 0.34], r: [0, 0, 0.12] },
    { geo: rb(0.84, 0.34, 0.66, 0.14), c: C.navy, p: [0, -0.6, 0] },
    { geo: rb(0.9, 0.1, 0.7, 0.04), c: C.sky, p: [0, -0.44, 0] },
  ];
}

// JUMP: a fat green arrow up off a stone slab, two dust puffs.
const UP: readonly P2[] = [[-0.26, -0.5], [0.26, -0.5], [0.26, 0.12], [0.6, 0.12], [0, 0.82], [-0.6, 0.12], [-0.26, 0.12]];
function jump(): Part[] {
  return [
    { geo: rb(1.5, 0.24, 0.5, 0.1), c: C.steel, p: [0, -0.82, -0.1] },
    { geo: ext(UP, 0.22, 0.07), c: C.lime, p: [0, 0, 0.1] },
    { geo: sp(0.16), c: C.cream, p: [-0.56, -0.62, 0.1], s: [1.2, 0.8, 0.6] },
    { geo: sp(0.13), c: C.cream, p: [0.56, -0.64, 0.1], s: [1.2, 0.8, 0.6] },
  ];
}

// DODGE: a round blue arrow (a roll).
function dodge(): Part[] {
  const R0 = 0.6, len = Math.PI * 1.45, rot = Math.PI * 0.38;
  const end = rot + len;
  return [
    { geo: to(R0, 0.17, len), c: C.sky, r: [0, 0, rot] },
    // a lighter band along the front of the ring (the key light catches it)
    { geo: to(R0 + 0.04, 0.05, len * 0.8), c: C.cyan, p: [0, 0, 0.13], r: [0, 0, rot + len * 0.1] },
    // a glint on the upper-left of the ring
    { geo: sp(0.08), c: C.white, p: [Math.cos(2.4) * R0, Math.sin(2.4) * R0, 0.17], s: [1.4, 1, 0.4] },
    { geo: co(0.38, 0.5, 16), c: C.sky, p: [Math.cos(end) * R0 - Math.sin(end) * 0.16, Math.sin(end) * R0 + Math.cos(end) * 0.16, 0], r: [0, 0, end], s: [1, 1, 0.5] },
  ];
}

// MENU: three cream bars (no disc behind them: owner 30 Nov).
function more(): Part[] {
  return [0.52, 0, -0.52].flatMap((y): Part[] => [
    { geo: rb(1.6, 0.34, 0.16, 0.08), c: C.cream, p: [0, y, 0] },
    { geo: rb(1.3, 0.05, 0.04, 0.02), c: C.white, p: [-0.06, y + 0.09, 0.08] },
  ]);
}

/** The R15 HUD charm shapes (merged into HUD_SHAPES). */
export const HUD_SHAPES_R15: Readonly<Record<string, Shape>> = {
  hud_backpack: { pose: 'stand', turn: 0.55, parts: () => backpack() },
  hud_anvil: { pose: 'stand', turn: 0.25, parts: () => anvil() },
  hud_house: { pose: 'stand', turn: 0.35, parts: () => house() },
  hud_tunic: { pose: 'face', parts: () => tunic() },
  hud_camera: { pose: 'face', parts: () => camera() },
  hud_smile: { pose: 'face', parts: () => smile() },
  hud_board: { pose: 'face', parts: () => board() },
  hud_lantern: { pose: 'stand', parts: () => lantern() },
  hud_sign_open: { pose: 'face', parts: () => sign(true) },
  hud_sign_shut: { pose: 'face', parts: () => sign(false) },
  hud_skills: { pose: 'stand', parts: () => skillTree() },
  hud_leave: { pose: 'face', parts: () => leave() },
  hud_fist: { pose: 'face', parts: () => fist() },
  hud_jump: { pose: 'face', parts: () => jump() },
  hud_dodge: { pose: 'face', parts: () => dodge() },
  hud_more: { pose: 'face', parts: () => more() },
  hud_big_smile: { pose: 'face', parts: () => bigSmile() },
  hud_moon: { pose: 'face', parts: () => moon() },
};
