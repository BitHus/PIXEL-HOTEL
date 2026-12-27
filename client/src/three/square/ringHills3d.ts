// CS-1 OUTER RING C3: the mountains and the woods round the castle square (the mock's optionC3, e2e/_ring_scene.mjs, built for real).
// Three LOW ranges set far back (near green and wooded, middle blue-grey with snow caps, far pale blue), each range's feet fading into a
// blue-white MIST (the face colours themselves fade with height, plus one pale band lying between the ranges: no see-through material),
// green foothills behind the north wall, green flank ranges stepping down to the sea at both ends of the beach, pine woods and rocks on the
// open ground, a few goats. Midwinter: the snow line comes down, the meadows and slopes go white, the pines get white tips. Look only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { animalAt } from '../animals/animals3d.ts';
import { mix, pal, type RingBuilder } from './ringBuild.ts';
import { LEAF } from '../nature/foliage.ts';
import { openGround, ringRng } from './ringPlan.ts';

/** The ring's colours (summer / snow). */
export function ringTones(snow: boolean) {
  const BLUE = mix('sky', 'silver', 0.3);
  return {
    snow,
    BLUE,
    MIST: BLUE.clone().lerp(pal('white'), 0.45),
    HAZE: mix('silver', 'sky', 0.3),
    MEADOW: snow ? mix('white', 'silver', 0.25) : mix('green', 'lime', 0.25),
    leaf: (n: PaletteName): THREE.Color => (snow ? mix(n, 'white', 0.55) : pal(n)),
  };
}
export type RingTones = ReturnType<typeof ringTones>;

/** One pine: a three-sided trunk and two painted shelves (20 triangles); `y` lifts it onto a slope. Midwinter: the winter picture. */
export function pine(b: RingBuilder, t: RingTones, rnd: () => number, x: number, z: number, s: number, y = 0): void {
  const k = s * (0.85 + rnd() * 0.4);
  const turn = rnd() * 6;
  const dark = rnd() > 0.5;
  // 24 DEC: the palette's 'pine' is a blue grey; the boughs have the wood's own greens.
  const [deep, light] = [LEAF.pine.mid, LEAF.pine.hi];
  const a = t.snow ? pal('white') : dark ? deep.clone().lerp(light, 0.5) : light;
  b.at(x, z);
  b.tube(0.12 * k, 0.17 * k, 0.8 * k, 3, 'walnut', x, y - 0.1, z, turn);
  b.shelf(1.0 * k, 1.7 * k, a, x, y + 0.5 * k, z, turn, t.snow);
  b.shelf(0.7 * k, 1.75 * k, t.snow ? a : light, x, y + 1.4 * k, z, turn + 0.6, t.snow);
}

/** A rock on the grass: one or two flat gems. */
function rock(b: RingBuilder, rnd: () => number, x: number, z: number, s: number): void {
  b.at(x, z);
  const tones: PaletteName[] = ['steel', 'slate', 'silver'];
  b.gem(0.7 * s, tones[Math.floor(rnd() * 3)]!, x, 0.2 * s, z, 1.2, 0.75, 1, rnd() * 6);
  if (rnd() > 0.5) b.gem(0.4 * s, 'slate', x + 0.6 * s, 0.15 * s, z + 0.3 * s, 1, 1, 1, rnd() * 6);
}

function goat(b: RingBuilder, rnd: () => number, x: number, z: number): void {
  b.at(x, z, true);
  b.model(animalAt('goat', 2), new THREE.Matrix4().makeRotationY(rnd() * 6 + Math.PI / 2).setPosition(x, 0, z));
}

interface PeakLook {
  /** Haze share (0 near .. 1 gone) and the haze colour. */
  f: number;
  hz?: THREE.Color;
  /** Height shares: snow above, grass below `foot`, grass and rock mixed up to foot + mix. */
  snow: number;
  foot: number;
  mix?: number;
  grass: THREE.Color[];
  dark?: boolean;
  /** How much the foot fades into the mist (0 = none). */
  fog?: number;
  segs?: number;
  rings?: number;
  sz?: number;
}

function peak(b: RingBuilder, t: RingTones, rnd: () => number, x: number, z: number, r: number, h: number, o: PeakLook, snowRnd: () => number): void {
  const snowLine = t.snow ? Math.min(o.snow, o.foot > 0.45 ? 0.5 : 0.32) : o.snow;
  const snowGrass = [pal('white'), pal('silver'), pal('white'), mix('pine', 'white', 0.3)];
  const rocks = [pal('steel'), pal('steel'), pal('slate'), o.dark ? pal('dusk') : pal('steel')];
  const hz = o.hz ?? t.HAZE;
  const paint = (r0: () => number, line: number, grass: readonly THREE.Color[], y: number): THREE.Color => {
    const pick = <T>(l: readonly T[]): T => l[Math.floor(r0() * l.length)]!;
    if (y > line) return r0() < 0.8 ? pal('white') : pal('silver');
    if (y < o.foot) return pick(grass);
    if (y < o.foot + (o.mix ?? 0) && r0() < 0.55) return pick(grass);
    return pick(rocks);
  };
  b.at(x, z);
  b.peak(x, z, r, h, o.segs ?? 8, o.rings ?? 5, rnd, (y) => {
    // MIDWINTER BUDGET 19 DEC: the summer roll always runs on the hills' own stream, so every pine, rock and goat after a peak stands
    // where summer has it (the lower snow line used to change how many rolls a peak took and reshuffle the whole range in Midwinter);
    // the snow colours roll on a stream of their own.
    let c = paint(rnd, o.snow, o.grass, y);
    if (t.snow) c = paint(snowRnd, snowLine, snowGrass, y);
    const out = c.clone().lerp(hz, o.f);
    if (o.fog) out.lerp(t.MIST, Math.max(0, Math.min(1, 1 - y / 0.42)) * o.fog);
    return out;
  }, 1, o.sz ?? 1);
}

/** A green hill: a 20-face gem, mostly under the ground. */
function hill(b: RingBuilder, x: number, z: number, r: number, h: number, col: THREE.Color): void {
  b.at(x, z);
  b.gem(1, col, x, -h * 0.15, z, r, h, r * 0.8, 0, true);
}

/** Pines on the camera side of a peak, sunk a little so none float. */
function slopePines(b: RingBuilder, t: RingTones, rnd: () => number, x: number, z: number, r: number, h: number, n: number, d0 = 0.45, d1 = 0.9): void {
  for (let i = 0; i < n; i++) {
    const a = 0.15 + rnd() * (Math.PI - 0.3);
    const d = (d0 + rnd() * (d1 - d0)) * r;
    pine(b, t, rnd, x + Math.cos(a) * d, z + Math.sin(a) * d * 0.9, 0.9 + rnd() * 0.5, Math.max(0, h * (1 - d / r) * 0.8 - 0.4));
  }
}

/** The mountains, mist, foothills, flank ranges, woods, rocks and goats. `w` x `h` = the town. */
export function buildRingHills(b: RingBuilder, t: RingTones, w: number, h: number): void {
  const rnd = ringRng(7);
  /** MIDWINTER BUDGET 19 DEC: the snow colours on the peaks (never the summer stream: see peak()). */
  const snowRnd = ringRng(17);
  const GR = [pal('forest'), pal('green'), pal('green'), pal('pine'), pal('lime')];
  const GRfar = [pal('green'), pal('forest'), pal('pine')];
  const band = (z: number, width: number, y: number, col: THREE.Color): void => {
    const pts: [number, number][] = [];
    for (let x = -150; x <= 200; x += 10) pts.push([x, z + Math.sin(x * 0.05) * 1.2]);
    b.ribbon(pts, width, y, col, 5);
  };
  // FAR range: pale blue, snow from half way, feet in the mist.
  for (const [x, z, r, hh] of [[-62, -58, 17, 12], [-30, -62, 19, 14], [4, -64, 20, 15], [38, -64, 20, 14.5], [72, -60, 19, 13], [106, -56, 17, 12], [-94, -52, 16, 11], [138, -50, 16, 10]] as const)
    peak(b, t, rnd, x, z, r, hh, { f: 0.7, hz: t.BLUE, snow: 0.5, foot: 0, grass: GRfar, segs: 9, rings: 4, fog: 0.75 }, snowRnd);
  band(-49, 16, 2.0, t.MIST);
  // MIDDLE range: blue-grey, green feet, snow caps.
  for (const [x, z, r, hh] of [[-50, -42, 15, 10.5], [-18, -46, 16, 12], [16, -47, 16, 12.5], [48, -45, 16, 12], [80, -40, 15, 10.5], [-80, -36, 14, 9], [110, -34, 14, 9]] as const)
    peak(b, t, rnd, x, z, r, hh, { f: 0.42, hz: t.BLUE, snow: 0.66, foot: 0.3, mix: 0.15, grass: GRfar, segs: 9, fog: 0.6 }, snowRnd);
  band(-32, 12, 1.6, t.MIST.clone().lerp(t.BLUE, 0.15));
  // NEAR range: green and wooded, rocky tops, no snow (Midwinter: snow tops).
  const near3 = [[-36, -26, 12, 8], [-10, -30, 13, 9], [16, -32, 13, 9.5], [40, -30, 13, 9], [64, -26, 12, 8], [88, -20, 11, 7.5], [-60, -20, 11, 7]] as const;
  for (const [x, z, r, hh] of near3) {
    peak(b, t, rnd, x, z, r, hh, { f: 0.08, hz: t.BLUE, snow: 2, foot: 0.55, mix: 0.25, grass: GR, dark: true, fog: 0.25 }, snowRnd);
    slopePines(b, t, rnd, x, z, r, hh, 10);
  }
  // Green foothills straight behind the north wall, wooded.
  for (const [x, z, r, hh] of [[-22, -12, 8, 3.4], [-2, -15, 9, 4], [20, -16, 10, 4.4], [42, -15, 9, 4], [64, -11, 8, 3.6], [80, -4, 7, 3.4]] as const) {
    hill(b, x, z, r, hh, t.snow ? mix('white', 'silver', 0.3) : pal(rnd() < 0.5 ? 'green' : 'forest'));
    for (let i = 0; i < 9; i++) {
      const a = 0.2 + rnd() * (Math.PI - 0.4);
      const d = (0.2 + rnd() * 0.65) * r;
      pine(b, t, rnd, x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, 0.9 + rnd() * 0.4, Math.max(0, hh * 0.85 * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) - 0.9));
    }
  }
  // FLANK ranges, green, stepping down to the rocks of the shore at both ends of the beach.
  const flanks = [[-46, -10, 12, 13], [-44, 10, 11, 11], [-40, 24, 8, 9], [-50, 36, 9, 7.5], [-60, 46, 8, 5.5], [-56, 49, 5, 3.6], [90, -6, 12, 13], [88, 12, 11, 11], [86, 28, 9, 8.5], [96, 38, 9, 6.5], [106, 47, 7, 4.6], [102, 49.6, 4.4, 3.4]] as const;
  for (const [x, z, r, hh] of flanks) {
    peak(b, t, rnd, x, z, r, hh, { f: 0, snow: hh > 10 ? 0.85 : 2, foot: 0.5, mix: 0.25, grass: GR, dark: true, sz: 0.85 }, snowRnd);
    slopePines(b, t, rnd, x, z, r, hh, Math.round(r * 0.9));
  }
  // The rocky knolls behind the mine and the crypt.
  const knolls = [[66, 0.6, 6.6, 8], [68.4, 26, 6, 7.4], [72, 13, 7, 9]] as const;
  for (const [x, z, r, hh] of knolls) peak(b, t, rnd, x, z, r, hh, { f: 0, snow: 2, foot: 0.42, mix: 0.2, grass: GR, dark: true, segs: 7, rings: 4 }, snowRnd);
  // 27 DEC BUDGET: a pine or rock wholly INSIDE a mountain was drawn and never seen. Its rolls still run, so every other one stays where it was.
  const buried = (x: number, z: number, tall: number): boolean =>
    [...flanks.map(([px, pz, r, hh]) => [px, pz, r, hh, 0.85] as const), ...knolls.map(([px, pz, r, hh]) => [px, pz, r, hh, 1] as const)].some(([px, pz, r, hh, sz]) => hh * (1 - Math.hypot(x - px, (z - pz) / sz) / (r * 0.72)) > tall);
  // WOODS: clusters of pines on the open ground both sides of the town and along the top of the beach.
  const clusters: [number, number][] = [];
  for (let i = 0; i < 64; i++) clusters.push([rnd() < 0.5 ? -52 + rnd() * 43 : 57 + rnd() * 43, -20 + rnd() * 66]);
  clusters.push([-6, 46], [46, 46], [52, 45.4], [56, 44], [-24, 44], [-32, 42]);
  for (const [cx, cz] of clusters)
    for (let i = 0; i < 7; i++) {
      const x = cx + (rnd() - 0.5) * 6.4;
      const z = cz + (rnd() - 0.5) * 5.2;
      if (!openGround(x, z, w, h)) continue;
      const s = 0.9 + rnd() * 0.7;
      if (buried(x, z, 3.9 * s)) for (let k = 0; k < 3; k++) rnd();
      else pine(b, t, rnd, x, z, s);
    }
  for (let i = 0; i < 46; i++) {
    const x = -50 + rnd() * 148;
    const z = -12 + rnd() * 58;
    if (openGround(x, z, w, h)) rock(b, rnd, x, z, 0.6 + rnd() * 0.8);
  }
  for (const [x, z] of [[-4, 37.6], [52.4, 25], [51.8, 31], [52.6, 5], [-4.4, 30], [-3.6, 13], [51.6, 38.4]] as const) pine(b, t, rnd, x, z, 1.1);
  for (const [x, z] of [[-22, 42.6], [-19, 44], [56.4, 21], [57.6, 39], [54.6, 41.6], [74, 42]] as const) goat(b, rnd, x, z);
  // Flowers in the meadows (summer only).
  if (!t.snow) {
    const fl: PaletteName[] = ['white', 'butter', 'rose', 'gold', 'orchid'];
    const meadow = (x0: number, z0: number, x1: number, z1: number, n: number): void => {
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0);
        const z = z0 + rnd() * (z1 - z0);
        if (!openGround(x, z, w, h) && !(z > h + 7 && z < 47)) continue;
        b.at(x, z, true);
        b.box(0.16, 0.14, 0.16, fl[Math.floor(rnd() * fl.length)]!, x, 0, z);
      }
    };
    meadow(-24, 26, -6, 46, 50);
    meadow(50, 16, 58, 46, 40);
  }
}
