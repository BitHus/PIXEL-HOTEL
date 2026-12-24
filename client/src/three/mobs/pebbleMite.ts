// PEBBLE MITE (mine), rebuilt 24 Dec 2026 from the owner's second sheet (Desktop/Bladen/pebble-mite-2.png): a sly brown creature under a
// cracked stone with a low mossy tail and three violet crystals; it hugs the ore it took. All sizes are SHEET PIXELS (205 px = 1 unit; the
// measurements stand in miteStone.ts) and were fitted to the front, side and back outlines (art-src/mobs/sheetCompare.mjs). On purpose NOT as
// the sheet: bigger eyes, claws and ore, and paws and face a little further out, or they are hidden under the rim from the game's camera.
import * as THREE from 'three';
import type { P3 } from './facets.ts';
import { chip, crackPieces, crystal, drape, moss, stone } from './miteStone.ts';
import type { MiteStone } from './mobTypes.ts';
import { anticipate, clamp01, ease, fling, HULL, span, tint, type MobBuilder, type Paint, type Tint } from './mobKit.ts';

const PX = 1 / 205;
/** The stones it can wear: the shaded colour, the lit colour, and the crack. */
const STONES: Record<MiteStone, { dark: Tint; light: Tint; crack: Tint }> = {
  shale: { dark: ['slate', 'walnut', 0.3], light: ['steel', 'tan', 0.22], crack: ['skin', 'white', 0.25] },
  clay: { dark: ['walnut', 'oak', 0.5], light: ['tan', 'clay', 0.3], crack: ['skin', 'white', 0.35] },
  frost: { dark: ['steel', 'slate', 0.25], light: ['silver', 'white', 0.3], crack: ['skin', 'white', 0.45] },
};
const BODY: Tint = ['walnut', 'outline', 0.55];
const BODY_LIT: Tint = [['walnut', 'outline', 0.1], 'tan', 0.45];
const CLAW: Tint = ['sand', 'steel', 0.4];
const MOSS: Tint = ['forest', 'oak', 0.14];
const MOSS_LIT: Tint = [['green', 'gold', 0.24], 'lime', 0.15];
const ORE: Tint = ['oak', 'orange', 0.35];
const ORE_LIT: Tint = ['gold', 'butter', 0.55];
const EYE: Tint = ['butter', 'white', 0.45];
const INK: Tint = ['outline', 'ink', 0.6];
const VIOLET: Tint = 'violet';
const VIOLET_LIT: Tint = [VIOLET, 'white', 0.45];
const VIOLET_DEEP: Tint = [VIOLET, 'plum', 0.25];

const s = (p: P3): P3 => [p[0] * PX, p[1] * PX, p[2] * PX];
const all = (faces: readonly (readonly P3[])[]): P3[][] => faces.map((f) => f.map(s));

/** Dark to light by the way a point faces and how high it is (baked: the mine's one lantern is too weak to show the form). */
const form = (dark: Tint, light: Tint, y0: number, y1: number, floor = 0.62): Paint => {
  const [d, l] = [tint(dark), tint(light)];
  return (c, p, n) => {
    const up = 0.5 + 0.5 * n[1];
    const high = clamp01((p[1] / PX - y0) / (y1 - y0));
    c.copy(d).lerp(l, clamp01(0.75 * up + 0.35 * high - 0.12)).multiplyScalar(floor + (1 - floor) * Math.sqrt(high));
  };
};

/** The face: one smooth lump; eyes and mouth are laid on its skin. */
const HEAD = { x: -8, y: 39, z: 83, w: 126, h: 72, d: 82, n: 2.5 } as const;
const skin = (x: number, y: number): number => {
  const [u, v] = [Math.abs((2 * (x - HEAD.x)) / HEAD.w), Math.abs((2 * (y - HEAD.y)) / HEAD.h)];
  return HEAD.z + (Math.max(0, 1 - u ** HEAD.n - v ** HEAD.n) ** (1 / HEAD.n) * HEAD.d) / 2;
};
const EYE_Y = 33;
/** Eye outlines (x, y as on the sheet; they sit 3 px lower on the model), counter-clockwise from the front: the left one half open, the right one narrowed; both under a slanted lid. */
const EYES: readonly (readonly (readonly [number, number])[])[] = [
  [[-50, 37], [-47, 30], [-40, 26], [-30, 26], [-22, 30], [-19, 37], [-24, 41], [-36, 44], [-46, 43]],
  [[-2, 33], [7, 27], [18, 26], [27, 30], [31, 38], [31, 45], [20, 42], [9, 37]],
];
const PUPILS: readonly (readonly (readonly [number, number])[])[] = [
  [[-31, 34], [-28, 28], [-23, 29.5], [-20, 35], [-22, 39], [-28, 41.5]],
  [[17, 33], [20, 28], [26, 30], [29, 36], [28, 43], [20, 40.5]],
];

/** Hip height, and the paws (x, z): the front two reach out from under the rim. */
const LEG_H = 44;
const PAWS: readonly (readonly [number, number])[] = [[-68, 90], [90, 58], [-42, -30], [68, -70]];
/** As a stone it lies this deep: the rim closes on the floor. */
const BURY = 38 * PX;
const CRYSTALS = 122;

export const pebbleMite: MobBuilder = (k, opts) => {
  const look = STONES[opts.stone ?? 'shale'];
  const shadow = k.shade(0.58, 0.5);
  const body = k.joint(k.pose, 'body', 0, 0, 0);
  const rock = stone();

  // ---- the stone
  const glow = tint(VIOLET);
  const [stoneDark, stoneLight] = [tint(look.dark), tint(look.light)];
  const paintStone: Paint = (c, p, n) => {
    const y = p[1] / PX;
    // Every face its own tone: that is what makes it read as broken stone.
    const own = chip(Math.round(n[0] * 40), Math.round(n[2] * 40)) * 0.24;
    const low = clamp01((y - 8) / 60);
    c.copy(stoneDark).lerp(stoneLight, clamp01(0.12 + 0.75 * Math.max(0, n[1]) + 0.18 * n[2] + own)).multiplyScalar(0.55 + 0.45 * Math.sqrt(low));
    const near = Math.hypot(p[0] / PX + 32, y - 130, p[2] / PX - 42);
    c.lerp(glow, 0.55 * clamp01(1 - near / 48));
  };
  const grown = rock.outer.map((t) => t.map(([x, y, z]): P3 => {
    const l = Math.hypot(x, y - 55, z);
    const g = 1 + HULL / PX / l;
    return s([x * g, 55 + (y - 55) * g, z * g]);
  }));
  k.facets(body, all(rock.outer), look.dark, 0, 0, 0, { paint: paintStone, hull: grown });
  k.facets(body, all(rock.under), look.dark, 0, 0, 0, { paint: (c) => c.multiplyScalar(0.3) });
  k.facets(body, all(drape(rock.outer, crackPieces(), 'z', 0.7)), look.crack, 0, 0, 0, { layer: 'glow', paint: (c, p) => c.multiplyScalar(0.3 + 0.22 * clamp01(p[1] / PX / 110)) });

  // ---- moss: one soft carpet down the tail, every tuft its own green
  const paintMoss = form(MOSS, MOSS_LIT, 0, 110, 0.7);
  k.facets(body, all(moss(rock.outer)), MOSS, 0, 0, 0, { paint: (c, p, n) => { paintMoss(c, p, n); c.multiplyScalar(1 + 0.16 * chip(Math.round(n[0] * 30), Math.round(n[2] * 30))); } });

  // ---- the body that fills the hollow, and the face
  const paintBody = form(BODY, BODY_LIT, 0, 62, 0.72);
  k.lump(body, 160 * PX, 52 * PX, 176 * PX, BODY, 12 * PX, 34 * PX, 2 * PX, { n: 2.8, seg: [12, 6], outline: false, paint: (c, p, n) => { paintBody(c, p, n); c.multiplyScalar(0.55); } });
  const head = k.joint(body, 'head', 0, 0, 0);
  // Dark right under the rim, warm on the cheeks.
  k.lump(head, HEAD.w * PX, HEAD.h * PX, HEAD.d * PX, BODY, HEAD.x * PX, HEAD.y * PX, HEAD.z * PX, {
    n: HEAD.n, seg: [14, 8], layer: 'glow',
    paint: (c, p, n) => { paintBody(c, p, n); c.multiplyScalar(0.62 - 0.34 * clamp01((p[1] / PX - 40) / 24)); },
  });
  const eyes = k.joint(head, 'eyes', 0, EYE_Y * PX, 0);
  const onFace = (q: readonly (readonly [number, number])[], lift: number): P3[][] => {
    const pts = q.map(([x, y]): P3 => s([x, y - 36, skin(x, y - 3) + lift]));
    const [mx, my] = [0, 1].map((i) => q.reduce((a, p) => a + p[i]!, 0) / q.length) as [number, number];
    const mid = s([mx, my - 36, skin(mx, my - 3) + lift + 1.5]);
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]!, mid]);
  };
  for (const e of EYES) k.facets(eyes, onFace(e, 1.2), EYE, 0, 0, 0, { layer: 'glow', paint: (c, p) => c.multiplyScalar(0.66 + 0.012 * Math.min(0, p[1] / PX)) });
  for (const e of PUPILS) k.facets(eyes, onFace(e, 3.2), INK, 0, 0, 0, { layer: 'glow' });
  k.tube(head, ([[-20, 17], [-8, 14.5], [6, 16.5], [16, 22]] as const).map(([x, y]) => s([x, y, skin(x, y) + 0.6])), [0.8, 1.7, 1.7, 0.7].map((r) => r * PX), INK, { sides: 4, layer: 'glow' });

  // ---- the crystals: their own soft light, bright edges at the tip, deep at the foot
  const crystals = k.joint(body, 'crystal', 0, CRYSTALS * PX, 0);
  const [mid, lit, deep] = [tint(VIOLET), tint(VIOLET_LIT), tint(VIOLET_DEEP)];
  for (const [foot, tip, r, turn] of [[[-49, 120, 50], [-89, 185, 57], 17.5, 0.3], [[-29, 121, 33], [-30, 166, 32], 9.5, 0.5], [[-15, 119, 21], [-8, 147, 16], 9, 0.2]] as const) {
    k.facets(crystals, all(crystal(foot, tip, r, turn).map((t) => t.map(([x, y, z]): P3 => [x, y - CRYSTALS, z]))), VIOLET, 0, 0, 0, {
      layer: 'glow',
      paint: (c, p, n) => {
        const up = clamp01((p[1] / PX + CRYSTALS - foot[1]) / (tip[1] - foot[1]));
        const face = n[1] * 0.55 + n[2] * 0.25 - n[0] * 0.3;
        c.copy(face > 0 ? mid : deep).lerp(lit, clamp01(face * 0.9 + 0.35 * up - 0.1)).multiplyScalar(0.8 + 0.2 * up);
      },
    });
  }
  const halo = k.halo(crystals, 0.34, VIOLET, 0.12, -50 * PX, 26 * PX, 48 * PX);

  // ---- paws, and the arm round its ore
  const claw = (j: THREE.Group, from: P3, to: P3, r: number): void =>
    k.tube(j, [s(from), s(to)], [r * PX, r * 0.5 * PX], CLAW, { sides: 5, outline: false, paint: (c, _p, n) => c.multiplyScalar(0.72 + 0.28 * n[1]) });
  const paintPaw = form(BODY, BODY_LIT, -LEG_H, 0, 0.7);
  const legs = PAWS.map(([x, z]) => {
    const leg = k.joint(k.pose, `leg${x}${z}`, x * PX, LEG_H * PX, z * PX);
    k.lump(leg, 44 * PX, 44 * PX, 46 * PX, BODY, 0, (22 - LEG_H) * PX, 0, { n: 2.4, seg: [8, 5], outline: false, paint: paintPaw });
    for (const c of [-9, 9]) claw(leg, [c, 12 - LEG_H, 17], [c * 1.2, 4 - LEG_H, 28], 6.5);
    return leg;
  });
  const ore = k.joint(body, 'ore', 40 * PX, 21 * PX, 112 * PX);
  const nugget = new THREE.IcosahedronGeometry(1, 0).attributes.position!;
  const lump = Array.from({ length: nugget.count / 3 }, (_, f) => [0, 1, 2].map((i): P3 => {
    const [x, y, z] = [nugget.getX(f * 3 + i), nugget.getY(f * 3 + i), nugget.getZ(f * 3 + i)];
    const r = 18 + 2.2 * chip(Math.round(x * 9 + y * 5), Math.round(z * 9));
    return [x * r, y * r, z * r];
  }));
  const [oreDark, oreLit] = [tint(ORE), tint(ORE_LIT)];
  k.facets(ore, all(lump), ORE, 0, 0, 0, { layer: 'glow', paint: (c, _p, n) => { c.copy(oreDark).lerp(oreLit, clamp01(0.4 + 0.5 * n[1] + 0.2 * n[2] - 0.15 * n[0])).multiplyScalar(0.72); } });
  const arm = k.joint(body, 'arm', 66 * PX, 31 * PX, 98 * PX);
  k.lump(arm, 40 * PX, 40 * PX, 50 * PX, BODY, 0, 0, 0, { n: 2.3, seg: [8, 5], outline: false, rot: [0, -0.5, 0], paint: (c, p, n) => paintBody(c, [p[0], p[1] + 34 * PX, p[2]], n) });
  for (const y of [6, -6]) claw(arm, [-10, y, 20], [-21, y - 3, 32], 6);

  return {
    height: 0.9, radius: 0.5, tell: 'orange',
    animate(p) {
      // A dead mite is a stone again: paws and face go in; its crystals and its ore jump off.
      const hide = p.death > 0 ? ease(p.death / 0.3) : p.hidden;
      const out = 1 - hide;
      const w = anticipate(p.windup) * out;
      const run = p.t * 18;
      const step = p.move * ease(out);
      // Waking: the paws push the stone up first, a little too far, and settle; the face comes out last.
      const reach = span(out, 0, 0.6) + 0.4 * Math.sin(Math.PI * span(out, 0.25, 1));
      const face = span(out, 0.35, 0.85);
      const bob = Math.abs(Math.sin(run)) * 0.035 * step;
      const drop = BURY * (reach - 1);
      // Short legs, quick trot: the diagonal pairs swing together.
      legs.forEach((leg, i) => {
        const beat = run + (i === 0 || i === 3 ? 0 : Math.PI);
        leg.rotation.x = Math.sin(beat) * 0.55 * step;
        leg.position.y += drop + bob * 0.8 + Math.max(0, Math.cos(beat)) * 0.03 * step;
        leg.scale.y = Math.max(0.001, 1 + drop / (LEG_H * PX));
        // Hidden they are pulled in under the rim.
        leg.position.x *= 0.7 + 0.3 * span(out, 0, 0.5);
        leg.position.z *= 0.7 + 0.3 * span(out, 0, 0.5);
        leg.visible = hide < 0.99;
      });
      body.scale.y = 1 + Math.sin(p.t * 2.6) * 0.014 * out;
      body.position.y += drop + bob + 0.02 * w;
      body.rotation.z = Math.sin(run) * 0.06 * step + Math.sin(p.t * 47) * 0.05 * span(p.windup, 0, 0.35);
      body.rotation.x = 0.05 * step - 0.2 * w;
      // At rest it looks about, slowly.
      head.rotation.y = Math.sin(p.t * 0.9) * 0.06 * (1 - p.move) * face;
      head.position.z -= 0.24 * (1 - face);
      head.position.y += 0.06 * (1 - face);
      head.visible = hide < 0.99;
      // It holds its ore tight: a small squeeze now and then.
      const hug = 1 + 0.05 * Math.sin(p.t * 1.7);
      arm.position.z -= 0.24 * (1 - face);
      arm.scale.setScalar(hug);
      arm.visible = head.visible;
      if (p.death <= 0) ore.position.z -= 0.24 * (1 - face);
      ore.visible = p.death > 0 || head.visible;
      // A blink now and then; wide eyes while it runs.
      const b = (p.t * 0.31) % 1;
      eyes.scale.y = b < 0.045 ? Math.max(0.12, Math.abs(b / 0.0225 - 1)) : 1 + 0.12 * p.move;
      // As a stone only the tips of the crystals show: the glint.
      crystals.position.y -= 0.2 * (p.death > 0 ? 0 : 1 - span(out, 0, 0.7));
      halo.scale.setScalar((1 + 0.06 * Math.sin(p.t * 2.2)) * (p.death > 0 ? 1 : 0.55 + 0.45 * out));
      shadow.scale.setScalar(1 - 1.5 * bob);
      fling(crystals, p.death, 0.45, { x: 1.5, y: 1.5, z: 0.5 }, 0.12, { z: -5 });
      fling(ore, p.death, 0.45, { x: -0.7, y: 1.2, z: 1.1 }, 0.09, { x: 6 });
    },
  };
};
