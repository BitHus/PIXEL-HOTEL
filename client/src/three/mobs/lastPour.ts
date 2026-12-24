// THE LAST POUR (boss look, 24 Dec; sheet: vault 'Bladen met Codex', cellar-golem): the old cellar keeper who still measures out a ration
// for the dead. A walking wine vat: a brass tap for a right arm, a broken shoulder of staves over the left, a wooden clamp fist, a beard of
// candle wax, a barrel lid for a hat. He is DRAWN in the Bone King's place (crypt/bossLook.ts): same rules, same moves, same joints for the
// armour that falls (armor_*: the cask's hoops, the broken staves, then the two hoops round the vat).
// Walk = a heavy waddle, the cup swings. Idle = he breathes and the tap drips. MELEE = the clamp comes round; SLAM = up on his toes, both
// arms high; RAIN = the tap goes up to the ceiling and the handle spins. STUCK = slumped over his own hoops. Death = he sits down, comes
// apart and the last of the brew runs out.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { anticipate, ease, fall, fling, lash, lerp, span, tremble, type MobBuilder, type PartOpts, type Tone } from './mobKit.ts';
import type { BossFinish } from './mobTypes.ts';

const c0 = (a: PaletteName): THREE.Color => new THREE.Color(hex(a));
const blend = (a: PaletteName | THREE.Color, b: PaletteName | THREE.Color, s: number): THREE.Color => (a instanceof THREE.Color ? a.clone() : c0(a)).lerp(b instanceof THREE.Color ? b : c0(b), s);
/** Wood and iron from dark to light; the wine stain; the studs. In-between shades of the palette (hammered iron is a warm grey, not blue). */
interface Finish { wood: THREE.Color; woodHi: THREE.Color; stain: THREE.Color; iron: THREE.Color; ironHi: THREE.Color; stud: THREE.Color }
const WARM_GREY = blend('slate', 'tan', 0.34);
const IRON = { iron: blend('ink', WARM_GREY, 0.3), ironHi: blend('ink', WARM_GREY, 0.66), stud: blend(WARM_GREY, 'cream', 0.3) };
/** The sheet's own finish and its three colour variants. Brass, wax, cork and the dark red handle stay the same. */
const FINISH: Record<BossFinish, Finish> = {
  oak: { wood: blend('outline', 'walnut', 0.75), woodHi: blend('walnut', 'oak', 0.62), stain: blend('outline', 'crimson', 0.32), ...IRON },
  claret: { wood: blend('outline', 'crimson', 0.42), woodHi: blend('crimson', 'walnut', 0.35), stain: blend('outline', 'crimson', 0.15), ...IRON },
  patina: { wood: blend('pine', 'walnut', 0.12), woodHi: blend('forest', 'sand', 0.24), stain: blend('walnut', 'oak', 0.35), iron: blend('pine', 'ink', 0.3), ironHi: blend('forest', 'steel', 0.35), stud: blend('tan', 'sand', 0.3) },
  reserve: { wood: blend('ink', 'night', 0.6), woodHi: blend('dusk', 'slate', 0.25), stain: blend('ink', 'plum', 0.3), iron: blend('walnut', 'gold', 0.18), ironHi: blend('tan', 'gold', 0.6), stud: c0('butter') },
};
const BRASS = blend('walnut', 'gold', 0.16);
const BRASS_HI = blend('tan', 'gold', 0.55);
const GLINT = blend('butter', 'white', 0.25);
const WAX = blend('sand', 'cream', 0.45);

type P3 = readonly [number, number, number];
const TAU = Math.PI * 2;
/** The vat: [height, radius] from the foot up (units, body space); its depth is DEEP of its width; its middle lies at z VZ. */
const VAT = [[0.49, 0.585], [0.74, 0.67], [1.0, 0.72], [1.46, 0.75], [1.68, 0.67], [2.0, 0.42]] as const;
const DEEP = 0.83;
const VZ = -0.13;
const STAVES = 14;
function vatR(y: number): number {
  for (let i = 1; i < VAT.length; i++) {
    const [[y0, r0], [y1, r1]] = [VAT[i - 1]!, VAT[i]!];
    if (y <= y1) return lerp(r0, r1, Math.max(0, (y - y0) / (y1 - y0)));
  }
  return VAT[VAT.length - 1]![1];
}
/** A point on the vat: angle 0 = his front (+z), a quarter turn = his left (+x); `out` = off the wood. */
const onVat = (a: number, y: number, out = 0): P3 => [Math.sin(a) * (vatR(y) + out), y, Math.cos(a) * (vatR(y) * DEEP + out) + VZ];

/** Loose triangles with a colour each (kit.raw): the staved vat, bands, studs, stains. */
class Chips {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  constructor(private readonly o: P3) {}
  tri(a: P3, b: P3, c: P3, color: THREE.Color, out: P3): void {
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const flip = n[0]! * out[0] + n[1]! * out[1] + n[2]! * out[2] < 0;
    for (const p of flip ? [a, c, b] : [a, b, c]) {
      this.pos.push(p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]);
      this.col.push(color.r, color.g, color.b);
    }
  }
  quad(a: P3, b: P3, c: P3, d: P3, color: THREE.Color, out: P3): void {
    this.tri(a, b, c, color, out);
    this.tri(a, c, d, color, out);
  }
  /** A four-sided stud standing on a face (normal n). */
  stud(p: P3, n: P3, r: number, color: THREE.Color): void {
    const N = new THREE.Vector3(...n).normalize();
    const u = new THREE.Vector3(0, 1, 0).addScaledVector(N, -N.y);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    const v = N.clone().cross(u);
    const at = (a: number, b: number, c: number): P3 => [p[0] + u.x * a + v.x * b + N.x * c, p[1] + u.y * a + v.y * b + N.y * c, p[2] + u.z * a + v.z * b + N.z * c];
    const ring = [at(r, 0, 0), at(0, r, 0), at(-r, 0, 0), at(0, -r, 0)];
    ring.forEach((q, i) => this.tri(q, ring[(i + 1) % 4]!, at(0, 0, r * 0.75), color, n));
  }
  /** An iron band laid on the vat through [angle, height] points. */
  band(pts: readonly (readonly [number, number])[], h: number, t: number, face: THREE.Color, edge: THREE.Color): void {
    for (let i = 1; i < pts.length; i++) {
      const [[a0, y0], [a1, y1]] = [pts[i - 1]!, pts[i]!];
      const m = onVat((a0 + a1) / 2, (y0 + y1) / 2, 1);
      const out: P3 = [m[0], 0, m[2] - VZ];
      const [l0, h0, l1, h1] = [onVat(a0, y0 - h / 2, t), onVat(a0, y0 + h / 2, t), onVat(a1, y1 - h / 2, t), onVat(a1, y1 + h / 2, t)];
      this.quad(l0, l1, h1, h0, face, out);
      this.quad(h0, h1, onVat(a1, y1 + h / 2, -0.03), onVat(a0, y0 + h / 2, -0.03), edge, [0, 1, 0]);
      this.quad(l0, l1, onVat(a1, y1 - h / 2, -0.03), onVat(a0, y0 - h / 2, -0.03), edge, [0, -1, 0]);
    }
  }
  /** A broken stave: a plank from `foot` to `top` (middle of its ends), `w` wide along `side`, `t` thick, three uneven teeth; wine up top. */
  stave(foot: P3, top: P3, side: P3, w: number, t: number, teeth: readonly [number, number, number], wood: THREE.Color, wine: THREE.Color): void {
    const up = new THREE.Vector3(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
    const len = up.length();
    up.normalize();
    const s = new THREE.Vector3(...side).addScaledVector(up, -new THREE.Vector3(...side).dot(up)).normalize();
    const n = s.clone().cross(up);
    const at = (x: number, y: number, z: number): P3 => [foot[0] + s.x * x * w + up.x * y + n.x * z * t, foot[1] + s.y * x * w + up.y * y + n.y * z * t, foot[2] + s.z * x * w + up.z * y + n.z * z * t];
    const line = [[-0.5, teeth[0]], [-0.18, teeth[0] - 0.03], [-0.16, teeth[1]], [0.18, teeth[1] - 0.04], [0.2, teeth[2]], [0.5, teeth[2] - 0.02]] as const;
    const mid = [0.5, 0.34, 0.6, 0.42, 0.66, 0.5];
    const N: P3 = [n.x, n.y, n.z];
    const back: P3 = [-n.x, -n.y, -n.z];
    const dark = wood.clone().multiplyScalar(0.62);
    for (let i = 0; i < 5; i++) {
      const [[x0, d0], [x1, d1]] = [line[i]!, line[i + 1]!];
      const [m0, m1] = [mid[i]! * len, mid[i + 1]! * len];
      for (const [z, dir] of [[0.5, N], [-0.5, back]] as const) {
        this.quad(at(x0, m0, z), at(x1, m1, z), at(x1, len + d1, z), at(x0, len + d0, z), wine, dir);
        if (i % 2 === 0) this.quad(at(x0, 0, z), at(i === 4 ? 0.5 : line[i + 2]![0], 0, z), at(i === 4 ? 0.5 : line[i + 2]![0], mid[Math.min(5, i + 2)]! * len, z), at(x0, m0, z), wood, dir);
        if (i % 2 === 0 && i < 4) this.tri(at(x0, m0, z), at(x1, m1, z), at(line[i + 2]![0], mid[i + 2]! * len, z), wood, dir);
      }
      this.quad(at(x0, len + d0, 0.5), at(x1, len + d1, 0.5), at(x1, len + d1, -0.5), at(x0, len + d0, -0.5), dark, [up.x, up.y, up.z]);
    }
    for (const x of [-0.5, 0.5]) this.quad(at(x, 0, 0.5), at(x, len + (x < 0 ? teeth[0] : teeth[2]), 0.5), at(x, len + (x < 0 ? teeth[0] : teeth[2]), -0.5), at(x, 0, -0.5), dark, [s.x * x, s.y * x, s.z * x]);
  }
}

/** One drip of the tap, seconds. */
const DRIP_S = 2.3;
const DEATH = 1.9;
/** The sheet draws him five dolls tall; in the crypt he is as big as the Bone King, or he would hide the player. */
const POUR_SCALE = 0.94;

export const lastPour: MobBuilder = (k, opts) => {
  k.grade = true;
  // The crypt's camera looks down on him: there he lifts his chin and the lid lies flat on the vat, or his eyes hide under the brow (the sheet is
  // drawn from the front, where the lid sits low).
  const LOOK_UP = opts.standout ? 1 : 0;
  const F = FINISH[opts.finish ?? 'oak'];
  const wood = (i: number): THREE.Color => blend(F.wood, F.woodHi, [0.7, 0.4, 0.85, 0.55, 0.3, 0.75, 0.48][i % 7]!);
  const wine = F.stain;
  const iron = blend(F.iron, F.ironHi, 0.5);
  const seam = blend('ink', F.wood, 0.45);
  const studC = F.stud;
  // Everything is written in BODY space (floor = 0, the sheet's own measures); a joint's place is taken off again here.
  const spot = (j: THREE.Object3D): P3 => {
    const v = new THREE.Vector3();
    for (let o: THREE.Object3D | null = j; o && o !== k.pose; o = o.parent) v.add(o.position);
    return [v.x, v.y, v.z];
  };
  const sub = (parent: THREE.Group, name: string, x: number, y: number, z: number): THREE.Group => {
    const o = spot(parent);
    return k.joint(parent, name, x - o[0], y - o[1], z - o[2]);
  };
  const box = (j: THREE.Group, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number, o: PartOpts = {}): void => {
    const s = spot(j);
    k.box(j, w, h, d, c, x - s[0], y - s[1], z - s[2], { outline: false, ...o });
  };
  const tube = (j: THREE.Group, pts: readonly P3[], r: readonly number[], c: Tone, o: PartOpts & { sides?: number } = {}): void => {
    const s = spot(j);
    k.tube(j, pts.map((p) => [p[0] - s[0], p[1] - s[1], p[2] - s[2]] as const), r, c, { outline: false, ...o });
  };
  const chips = (j: THREE.Group, draw: (c: Chips) => void): void => {
    const c = new Chips(spot(j));
    draw(c);
    k.raw(j, c.pos, c.col);
  };

  // ---- the vat
  const vat = k.joint(k.pose, 'vat', 0, 0.6, VZ);
  chips(vat, (c) => {
    const step = TAU / STAVES;
    for (let i = 0; i < STAVES; i++) {
      const [a0, a1] = [(i - 0.5) * step, (i + 0.5) * step];
      const lift = i % 2 ? 0.014 : -0.006;
      const next = i % 2 ? -0.006 : 0.014;
      const out: P3 = [Math.sin(i * step), 0, Math.cos(i * step)];
      for (let r = 1; r < VAT.length; r++) {
        const [y0, y1] = [VAT[r - 1]![0], VAT[r]![0]];
        c.quad(onVat(a0 + 0.02, y0, lift), onVat(a1 - 0.02, y0, lift), onVat(a1 - 0.02, y1, lift), onVat(a0 + 0.02, y1, lift), wood(i + (r > 3 ? 3 : 0)), out);
        c.quad(onVat(a1 - 0.02, y0, lift), onVat(a1 + 0.02, y0, next), onVat(a1 + 0.02, y1, next), onVat(a1 - 0.02, y1, lift), seam, out);
      }
      c.tri(onVat(a0, 2.0), onVat(a1, 2.0), [0, 2.0, VZ], seam, [0, 1, 0]);
      c.tri(onVat(a0, 0.49), onVat(a1, 0.49), [0, 0.5, VZ], seam, [0, -1, 0]);
      // Wine: ragged patches that ran down from the hoops, and one light split in the grain.
      const st = (s: number, y: number): P3 => onVat(a0 + 0.03 + (step - 0.06) * s, y, lift + 0.009);
      if (i % 3 !== 1) {
        const low = 1.02 + ((i * 5) % 7) * 0.035;
        c.quad(st(0, low + 0.1), st(0.36, low), st(0.36, 1.45), st(0, 1.45), wine, out);
        c.quad(st(0.36, low + 0.14), st(1, low + 0.06), st(1, 1.45), st(0.36, 1.45), wine, out);
      }
      if (i % 2 === 0) c.quad(st(0, 0.5), st(1, 0.5), st(0.7, 0.72), st(0.25, 0.64), wine, out);
      c.tri(st(0.52, 0.98), st(0.62, 0.98), st(0.56, 1.3), blend(F.woodHi, 'sand', 0.25), out);
    }
    // The diagonal repair brace on his back.
    const back = [[Math.PI - 0.28, 0.9], [Math.PI + 0.05, 1.04], [Math.PI + 0.4, 1.2], [Math.PI + 0.86, 1.42]] as const;
    c.band(back, 0.12, 0.045, iron, F.ironHi);
    for (const [a, y] of [back[0], back[2], back[3]]) c.stud(onVat(a + (y < 1 ? 0.08 : y > 1.4 ? -0.08 : 0), y, 0.045), onVat(a, y, 1).map((v, q) => (q === 1 ? 0 : v)) as unknown as P3, 0.034, studC);
  });
  // The bung.
  k.turn(vat, [[0.135, 0], [0.135, 0.06], [0.11, 0.08], [0, 0.08]], 'clay', -0.03, 1.4 - 0.6, -0.61, { sides: 9, outline: false, rot: [-Math.PI / 2, 0, 0], to: 'sand' });
  // The two hoops: they burst in his last phase.
  const hoop = (name: string, y: number, h: number, studs: readonly number[]): THREE.Group => {
    const j = sub(vat, name, 0, y, VZ);
    chips(j, (c) => {
      const step = TAU / STAVES;
      c.band(Array.from({ length: STAVES + 1 }, (_, i) => [(i - 0.5) * step, y] as const), h, 0.05, iron, F.ironHi);
      for (const a of studs) {
        const p = onVat(a, y, 0.045);
        c.stud(p, [p[0], 0, p[2] - VZ], 0.042, studC);
      }
    });
    return j;
  };
  hoop('armor_breastplate', 1.54, 0.15, [0.95, 1.6, 2.2, 2.8, 3.5, 4.1]);
  const belt = hoop('armor_belt', 0.87, 0.19, [-1.05, -0.62, 0.6, 1.1, 1.8, 2.5, 3.2, 4.0]);
  // How the fallen pieces come to lie (crypt/boss3d.ts): a hoop flat on the floor.
  for (const n of ['armor_breastplate', 'armor_belt']) vat.getObjectByName(n)!.userData.lies = 'y';
  // The dented measure on its two links.
  const cup = sub(belt, 'cup', -0.77, 0.84, 0.06);
  for (const [i, y] of [[0, 0.8], [1, 0.72], [2, 0.64]] as const) box(cup, i % 2 ? 0.02 : 0.055, 0.1, i % 2 ? 0.055 : 0.02, BRASS, -0.79 - i * 0.012, y, 0.07, { r: 0, to: BRASS_HI, sheen: GLINT });
  k.turn(cup, [[0, 0], [0.1, 0], [0.12, 0.24], [0, 0.19]], blend('outline', BRASS, 0.7), -0.05, 0.33 - 0.84, 0.02, { sides: 8, outline: false, to: blend('tan', 'sand', 0.2) });
  for (const i of [-1, 0, 1]) box(cup, 0.014, 0.075, 0.012, 'ink', -0.82 + i * 0.034, 0.46, 0.197, { r: 0, rot: [0, 0, -0.2] });

  // ---- head: under the lid, deep in the shadow
  const head = sub(vat, 'head', -0.04, 1.72, 0.16);
  {
    const s = spot(head);
    k.lump(head, 0.68, 0.36, 0.5, 'ink', -0.03 - s[0], 1.8 - s[1], 0.2 - s[2], { n: 3, seg: [8, 4], outline: false, to: 'outline' });
    // The lid: planks in an iron ring, tipped forward and to one side.
    const lid = sub(head, 'lid', -0.12, 2.0, 0.13);
    lid.rotation.set(0.25 + 0.22 * LOOK_UP, 0, 0.19 - 0.07 * LOOK_UP);
    lid.position.y += 0.12 * LOOK_UP;
    lid.position.z -= 0.02 * LOOK_UP;
    k.turn(lid, [[0.36, -0.055], [0.455, -0.05], [0.455, 0.055], [0.39, 0.05], [0.385, 0.01]], F.iron, 0, 0, 0, { sides: 14, outline: false, to: F.ironHi });
    k.turn(lid, [[0.41, 0.02], [0, 0.022]], seam, 0, 0, 0, { sides: 14, outline: false });
    for (const i of [-1.5, -0.5, 0.5, 1.5]) k.box(lid, 0.18, 0.02, Math.abs(i) > 1 ? 0.56 : 0.76, wood(i + 3.5), i * 0.192, 0.032, 0, { r: 0, outline: false });
    // One short candle, not lit, that once ran.
    k.turn(lid, [[0.09, 0], [0.085, 0.19], [0, 0.17]], WAX, -0.13, 0.03, 0.02, { sides: 7, outline: false, to: 'cream' });
    k.lump(lid, 0.3, 0.07, 0.26, WAX, -0.12, 0.045, 0.05, { seg: [7, 3], outline: false, to: 'cream' });
    k.tube(lid, [[-0.17, 0.05, 0.12], [-0.2, 0.05, 0.3], [-0.2, 0.045, 0.4]], [0.035, 0.03, 0.025], 'cream', { sides: 4, outline: false });
    k.tube(lid, [[-0.13, 0.19, 0.02], [-0.13, 0.26, 0.02], [-0.11, 0.3, 0.02]], [0.016, 0.018, 0.012], 'ink', { sides: 4, outline: false });
    // The brow: two iron slabs in a scowl, the eyes under it, the cork nose with his three cuts.
    box(head, 0.35, 0.1, 0.13, F.iron, -0.215, 1.825, 0.5, { rot: [0.15, -0.25, -0.12], r: 0.025, to: F.ironHi });
    box(head, 0.32, 0.1, 0.13, F.iron, 0.105, 1.845, 0.5, { rot: [0.15, 0.25, 0.33], r: 0.025, to: F.ironHi });
    for (const [x, y] of [[-0.175, 1.75], [0.13, 1.765]] as const) box(head, 0.12, 0.05, 0.04, 'orange', x, y, 0.45, { layer: 'glow', r: 0, rot: [0, 0, x < 0 ? -0.2 : 0.25], lid: y - s[1], to: 'butter' });
    box(head, 0.2, 0.19, 0.17, 'clay', -0.02, 1.665, 0.53, { r: 0.06, to: 'sand' });
    for (const i of [-1, 0, 1]) box(head, 0.014, 0.075, 0.01, 'outline', -0.02 + i * 0.038, 1.675, 0.617, { r: 0, rot: [0, 0, -0.2] });
    // Two boards beside the face.
    for (const q of [-1, 1]) box(head, 0.11, 0.42, 0.07, F.wood, q * 0.33 - 0.03, 1.72, 0.37, { rot: [-0.25, q * 0.5, q * 0.3], r: 0, to: F.woodHi });
  }

  // ---- the wax beard
  const beard = sub(vat, 'beard', 0, 1.6, 0.42);
  {
    const s = spot(beard);
    k.lump(beard, 0.72, 0.42, 0.34, WAX, 0 - s[0], 1.49 - s[1], 0.38 - s[2], { n: 2.4, seg: [8, 4], outline: false, to: 'cream', sheen: 'white' });
    const drip = (pts: readonly P3[], r: readonly number[]): void => tube(beard, pts, r, WAX, { sides: 6, to: 'cream', sheen: 'white' });
    drip([[-0.16, 1.64, 0.4], [-0.31, 1.46, 0.42], [-0.32, 1.35, 0.44]], [0.07, 0.1, 0.06]);
    drip([[-0.1, 1.58, 0.46], [-0.18, 1.32, 0.49], [-0.155, 1.09, 0.5], [-0.15, 1.02, 0.5]], [0.09, 0.08, 0.09, 0.05]);
    drip([[-0.02, 1.56, 0.5], [-0.05, 1.36, 0.55], [-0.05, 1.28, 0.55]], [0.08, 0.095, 0.055]);
    drip([[0.05, 1.56, 0.48], [0.09, 1.28, 0.52], [0.1, 0.95, 0.54], [0.06, 0.72, 0.57], [-0.02, 0.585, 0.6], [-0.095, 0.585, 0.61], [-0.11, 0.66, 0.61]], [0.1, 0.115, 0.1, 0.085, 0.062, 0.042, 0.02]);
    drip([[0.1, 1.58, 0.46], [0.2, 1.25, 0.49], [0.215, 0.99, 0.48], [0.215, 0.92, 0.48]], [0.09, 0.075, 0.088, 0.05]);
    drip([[0.16, 1.64, 0.4], [0.3, 1.38, 0.42], [0.32, 1.24, 0.4]], [0.07, 0.092, 0.06]);
  }

  // ---- the broken shoulder: staves higher than his hat
  const burst = sub(vat, 'armor_pauldron_r', 0.55, 1.5, -0.3);
  chips(burst, (c) => {
    c.stave([0.42, 1.4, -0.4], [0.5, 2.52, -0.49], [1, 0, 0.12], 0.2, 0.12, [0.0, 0.05, 0.08], wood(2), wine);
    c.stave([0.3, 1.5, -0.3], [0.31, 2.32, -0.38], [1, 0, 0], 0.17, 0.09, [0.02, -0.05, 0.05], wood(0), wine);
    c.stave([0.42, 1.5, -0.1], [0.46, 2.12, -0.16], [1, 0, -0.35], 0.17, 0.08, [-0.05, 0.08, -0.02], wood(5), wood(2));
    c.stave([0.62, 1.42, -0.05], [0.68, 2.18, -0.15], [0.5, 0, -1], 0.21, 0.1, [0.0, 0.07, 0.03], wood(0), wine);
    c.stave([0.7, 1.4, -0.26], [0.78, 2.27, -0.41], [0.1, 0, -1], 0.21, 0.1, [0.06, -0.02, 0.05], wood(3), wine);
    c.stave([0.64, 1.4, -0.52], [0.73, 2.24, -0.69], [-0.35, 0, -1], 0.21, 0.1, [0.07, 0.03, -0.12], wood(2), wine);
  });

  // ---- the pouring arm: a short cask on the right shoulder, the tap in its face (written along +z, turned 45 degrees out)
  const tap = sub(vat, 'tapArm', -0.65, 1.45, 0.48);
  tap.rotation.order = 'YXZ';
  tap.rotation.y = -0.68;
  const TURN: P3 = [Math.PI / 2, 0, 0];
  k.turn(tap, [[0, -0.27], [0.3, -0.24], [0.375, 0.0], [0.355, 0.15], [0.3, 0.25], [0, 0.22]], F.wood, 0, 0, 0, { sides: 11, outline: false, rot: TURN, to: F.woodHi });
  k.turn(tap, [[0.17, 0.23], [0.18, 0.33], [0.1, 0.35]], BRASS, 0, 0, 0, { sides: 6, outline: false, rot: TURN, to: BRASS_HI, sheen: GLINT });
  k.tube(tap, [[0, 0, 0.32], [0, 0, 0.5], [0, -0.03, 0.62], [0, -0.13, 0.71], [0, -0.28, 0.75], [0, -0.46, 0.76]], [0.1, 0.105, 0.118, 0.12, 0.112, 0.118], BRASS, { sides: 7, outline: false, to: BRASS_HI, sheen: GLINT });
  k.turn(tap, [[0.105, -0.06], [0.155, -0.05], [0.15, 0], [0.1, 0.05]], BRASS, 0, -0.56, 0.76, { sides: 9, outline: false, to: BRASS_HI, sheen: GLINT });
  k.turn(tap, [[0, -0.05], [0.115, -0.055]], 'outline', 0, -0.56, 0.76, { sides: 9, outline: false });
  k.turn(tap, [[0.115, 0.0], [0.118, 0.08], [0.055, 0.1], [0.052, 0.18]], BRASS, 0, 0.03, 0.62, { sides: 6, outline: false, to: BRASS_HI, sheen: GLINT });
  const valve = k.joint(tap, 'valve', 0, 0.19, 0.62);
  k.turn(valve, [[0.075, -0.02], [0.075, 0.05]], BRASS, 0, 0, 0, { sides: 6, outline: false, to: BRASS_HI, sheen: GLINT });
  k.box(valve, 0.58, 0.16, 0.16, blend('outline', 'crimson', 0.45), 0, 0.12, 0, { r: 0.04, outline: false, to: blend('crimson', 'outline', 0.2) });
  const casks = k.joint(tap, 'armor_pauldron_l', 0, 0, 0);
  casks.userData.lies = 'z';
  k.turn(casks, [[0.34, -0.2], [0.405, -0.19], [0.42, -0.07], [0.36, -0.06]], F.iron, 0, 0, 0, { sides: 11, outline: false, rot: TURN, to: F.ironHi });
  k.turn(casks, [[0.35, 0.07], [0.4, 0.08], [0.38, 0.17], [0.34, 0.17]], F.iron, 0, 0, 0, { sides: 11, outline: false, rot: TURN, to: F.ironHi });
  {
    const c = new Chips([0, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.35;
      c.stud([Math.sin(a) * 0.385, Math.cos(a) * 0.385, 0.125], [Math.sin(a), Math.cos(a), 0.2], 0.036, studC);
    }
    k.raw(casks, c.pos, c.col);
    // The seams between the cask's staves.
    const g = new Chips([0, 0, 0]);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      const q = (d: number, r: number, z: number): P3 => [Math.sin(a + d) * r, Math.cos(a + d) * r, z];
      g.quad(q(-0.035, 0.352, 0.17), q(0.035, 0.352, 0.17), q(0.035, 0.307, 0.255), q(-0.035, 0.307, 0.255), seam, [Math.sin(a), Math.cos(a), 0.4]);
      g.quad(q(-0.035, 0.38, -0.05), q(0.035, 0.38, -0.05), q(0.035, 0.37, 0.08), q(-0.035, 0.37, 0.08), seam, [Math.sin(a), Math.cos(a), 0]);
    }
    k.raw(tap, g.pos, g.col);
  }
  // The brew: a drop that stretches from the lip, and its little splash on the floor.
  const drop = k.joint(tap, 'drop', 0, -0.6, 0.76);
  k.tube(drop, [[0, 0.03, 0], [0, -0.1, 0], [0, -0.22, 0], [0, -0.3, 0], [0, -0.35, 0]], [0.045, 0.02, 0.045, 0.062, 0.035], 'orange', { layer: 'glow', sides: 5, outline: false, to: 'butter' });
  const pool = k.joint(k.pose, 'pool', -1.13, 0.012, 1.07);
  k.turn(pool, [[0, 0.02], [0.12, 0.016], [0.22, 0]].reverse() as [number, number][], 'orange', 0, 0, 0, { layer: 'glow', sides: 9, outline: false, to: 'gold' });
  k.spike(pool, 0.05, 0.1, 'gold', 0, 0.01, 0, { layer: 'glow', sides: 4, outline: false, to: 'butter' });

  // ---- the clamp fist
  const stained = blend(F.stain, F.woodHi, 0.25);
  const arm = sub(vat, 'arm', 0.76, 1.46, -0.12);
  box(arm, 0.15, 0.28, 0.32, F.wood, 0.8, 1.5, -0.12, { r: 0, rot: [0, 0, 0.15], to: F.woodHi });
  for (const [z, c] of [[-0.225, 0], [-0.01, 1]] as const) box(arm, 0.33, 0.48, 0.21, F.wood, 0.97, 1.3, z, { r: 0.035, rot: [0, 0, 0.62], to: c ? F.woodHi : stained });
  const fore = sub(arm, 'fore', 1.08, 1.14, -0.1);
  for (const [z, c] of [[-0.19, 1], [0.045, 0]] as const) box(fore, 0.44, 0.47, 0.23, wood(c + 3), 1.1, 0.96, z, { r: 0.045, taper: 0.9, rot: [0, 0, 0.18], to: c ? stained : F.woodHi });
  const claw = sub(fore, 'claw', 1.16, 0.77, -0.08);
  for (const z of [-0.18, 0.045]) {
    box(claw, 0.23, 0.29, 0.215, F.wood, 1.18, 0.64, z, { r: 0.03, rot: [0, 0, -0.18], to: F.woodHi });
    box(claw, 0.32, 0.21, 0.205, F.wood, 1.02, 0.47, z, { r: 0.03, rot: [0, 0, 0.42], to: F.woodHi });
  }
  const thumb = sub(fore, 'thumb', 0.88, 0.86, -0.04);
  box(thumb, 0.2, 0.18, 0.2, F.wood, 0.86, 0.83, -0.02, { r: 0.03, rot: [0, 0, 0.35], to: F.woodHi });
  box(thumb, 0.17, 0.25, 0.19, F.wood, 0.78, 0.7, 0.0, { r: 0.03, rot: [0, 0, -0.12], to: F.woodHi });

  // ---- legs: stave shins in iron boots
  const legs = [-1, 1].map((q) => {
    const leg = k.joint(k.pose, q < 0 ? 'legL' : 'legR', q * 0.42, 0.62, 0.0);
    box(leg, 0.46, 0.2, 0.46, F.wood, q * 0.4, 0.53, -0.02, { r: 0.04, rot: [0.06, 0, q * 0.14], to: stained });
    for (const x of [-1, 1]) box(leg, 0.215, 0.3, 0.4, wood(x + 4), q * 0.43 + x * 0.105, 0.36, 0, { r: 0, rot: [0, 0, q * 0.1], to: x > 0 ? F.woodHi : F.wood });
    const boot = sub(leg, q < 0 ? 'bootL' : 'bootR', q * 0.5, 0.2, 0);
    chips(boot, (c) => {
      // Cut from plate: an ankle cuff behind, a heavy toe with slanted planes in front.
      const slab = (r: readonly [number, number, number, number], h: number, front: number, cut: number): void => {
        const at = (y: number, inn: number, f: number): P3[] => [[r[0] + inn, y, r[2] + inn * 0.5], [r[1] - inn, y, r[2] + inn * 0.5], [r[1] - inn, y - front * (inn / 0.1), r[3] - f], [r[0] + inn, y - front * (inn / 0.1), r[3] - f]];
        const rings = [at(0, 0, 0), at(h * 0.58, 0.02, 0.03), at(h, 0.1, cut)];
        ([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as const).forEach((n, i) => {
          const o = (i + 1) % 4;
          for (const u of [0, 1]) c.quad(rings[u]![i]!, rings[u]![o]!, rings[u + 1]![o]!, rings[u + 1]![i]!, blend(F.iron, F.ironHi, u ? (i === 2 ? 0.95 : 0.7) : 0.35), [n[0], u * 0.4, n[2]]);
        });
        c.quad(...(rings[2] as [P3, P3, P3, P3]), F.ironHi, [0, 1, 0]);
        c.quad(...(rings[0] as [P3, P3, P3, P3]), F.iron, [0, -1, 0]);
      };
      const x = q * 0.52;
      slab([x - 0.28, x + 0.28, -0.29, 0.14], 0.31, 0, 0);
      slab([x - 0.31, x + 0.31, 0.0, 0.52], 0.37, 0.02, 0.16);
      for (const x of [-0.12, 0.13]) c.stud([q * 0.52 + x, 0.11, 0.505], [0, 0.1, 1], 0.036, studC);
      c.stud([q * 0.82, 0.11, 0.27], [q, 0.15, 0], 0.036, studC);
      c.stud([q * 0.79, 0.1, -0.12], [q, 0, 0], 0.03, studC);
    });
    return leg;
  });

  k.pose.scale.setScalar(POUR_SCALE);
  return {
    height: 2.18, radius: 0.72, tell: 'orange', deathS: DEATH, flinch: true,
    animate(p) {
      const beat = p.t * 4.6;
      const s = Math.sin(beat);
      const m = p.move;
      const hit = lash(p.strike);
      const w = anticipate(p.windup) * (1 - hit);
      const slam = p.act === 'slam' ? 1 : 0;
      const rain = p.act === 'rain' ? 1 : 0;
      const breath = Math.sin(p.t * 1.9);
      // Idle: a slow breath of an old vat; the lid and the beard come after.
      vat.scale.set(1 + breath * 0.012, 1 - breath * 0.012, 1 + breath * 0.012);
      vat.rotation.x = 0.04;
      head.rotation.x = -0.4 * LOOK_UP;
      head.rotation.z = Math.sin(p.t * 0.9) * 0.035;
      beard.rotation.x = Math.sin(p.t * 1.9 - 0.8) * 0.02;
      cup.rotation.z = Math.sin(p.t * 1.6) * 0.07;
      arm.rotation.x = Math.sin(p.t * 1.9 - 0.5) * 0.04;
      claw.rotation.z = Math.sin(p.t * 1.3) * 0.05;
      thumb.rotation.z = -Math.sin(p.t * 1.3) * 0.05;
      // Walk: a waddle from boot to boot; everything loose swings behind it.
      legs.forEach((leg, i) => {
        const k1 = i ? -s : s;
        leg.rotation.x = -k1 * 0.42 * m;
        leg.position.y += Math.max(0, i ? -Math.cos(beat) : Math.cos(beat)) * 0.09 * m;
      });
      vat.rotation.z = Math.cos(beat) * 0.075 * m;
      vat.rotation.y = s * 0.09 * m;
      vat.position.y += Math.abs(Math.cos(beat)) * 0.05 * m;
      vat.rotation.x += 0.07 * m;
      arm.rotation.x += s * 0.4 * m;
      fore.rotation.x = -0.12 * m;
      tap.rotation.x = -s * 0.1 * m;
      cup.rotation.x = Math.sin(beat - 0.8) * 0.4 * m;
      cup.rotation.z += Math.cos(beat - 0.8) * 0.18 * m;
      beard.rotation.z = -Math.cos(beat - 0.6) * 0.05 * m;
      head.rotation.z -= Math.cos(beat - 0.4) * 0.05 * m;
      if (w > 0 || hit > 0) {
        if (rain) {
          // The tap to the ceiling, the handle spinning open.
          tap.rotation.x = lerp(tap.rotation.x, -1.75, w) + 0.5 * hit;
          valve.rotation.y = w * 9;
          vat.rotation.x += -0.2 * w + 0.22 * hit;
          vat.rotation.y += 0.25 * w;
          arm.rotation.x = lerp(arm.rotation.x, 0.45, w);
          head.rotation.x -= 0.22 * w;
        } else if (slam) {
          // On his toes, both arms over the lid, then the whole vat comes down.
          tap.rotation.x = lerp(tap.rotation.x, -1.35, w) + 0.35 * hit;
          arm.rotation.x = lerp(arm.rotation.x, -2.6, w);
          arm.rotation.x = lerp(arm.rotation.x, -0.55, hit);
          arm.rotation.z = 0.25 * w;
          vat.rotation.x += -0.26 * w + 0.42 * hit;
          vat.position.y += 0.14 * w - 0.16 * hit;
          legs.forEach((leg) => {
            leg.position.y += 0.1 * w;
            leg.rotation.x += 0.12 * w;
          });
          k.pose.position.z += 0.12 * hit;
        } else {
          // The clamp goes back, opens, and comes round from his left.
          arm.rotation.x = lerp(arm.rotation.x, -1.2, w);
          arm.rotation.z = 0.75 * w;
          fore.rotation.x = lerp(fore.rotation.x, -0.75, w);
          claw.rotation.z += 0.5 * w - 0.3 * hit;
          thumb.rotation.z -= 0.6 * w - 0.2 * hit;
          vat.rotation.y += 0.6 * w - 0.75 * hit;
          vat.rotation.x += -0.14 * w + 0.24 * hit;
          arm.rotation.x = lerp(arm.rotation.x, -1.45, hit);
          arm.rotation.z = lerp(arm.rotation.z, -0.25, hit);
          tap.rotation.x += 0.18 * w;
          legs[0]!.rotation.x -= 0.4 * hit;
          k.pose.position.z += 0.16 * hit;
        }
        beard.rotation.x += -0.12 * w + 0.16 * hit;
        cup.rotation.x += 0.5 * w - 0.6 * hit;
      }
      vat.rotation.x += tremble(p.windup, p.t, 0.018);
      // STUCK: slumped over his hoops, the clamp on the floor, the lid over his eyes.
      const stuck = p.dazed * (1 - w) * (1 - hit);
      if (stuck > 0) {
        vat.rotation.x += 0.34 * stuck;
        vat.rotation.z += Math.sin(p.t * 3.5) * 0.06 * stuck;
        vat.position.y -= 0.1 * stuck;
        head.rotation.x += 0.2 * stuck;
        head.rotation.z += Math.sin(p.t * 4) * 0.1 * stuck;
        arm.rotation.x = lerp(arm.rotation.x, -0.5, stuck);
        tap.rotation.x = lerp(tap.rotation.x, 0.25, stuck);
      }
      vat.rotation.z += Math.sin(p.hurt * 11) * 0.09 * p.hurt;
      head.rotation.z += Math.sin(p.hurt * 11) * 0.16 * p.hurt;
      cup.rotation.x += 0.5 * p.hurt;
      // The drip: it swells and stretches, lets go, and makes a small ring on the floor.
      const d = ((p.t / DRIP_S) % 1 + 1) % 1;
      const busy = Math.max(w, hit, p.death > 0 ? 1 : 0);
      const grow = ease(d / 0.62);
      const drops = d > 0.62 ? ((d - 0.62) / 0.13) ** 2 : 0;
      drop.scale.set(0.35 + 0.65 * grow, 0.12 + 0.88 * grow, 0.35 + 0.65 * grow);
      drop.position.y -= 0.6 * Math.min(1, drops);
      drop.visible = busy < 0.15 && drops < 1;
      const ring = d > 0.75 ? (d - 0.75) / 0.25 : 0;
      pool.visible = ring > 0 && busy < 0.15;
      pool.scale.set(0.4 + ring * 0.9, Math.max(0.05, 1.3 * (1 - ring)), 0.4 + ring * 0.9);
      if (p.death > 0) {
        const g = p.death;
        // He sits down with a thud, then the hoops give and he comes apart in his own brew.
        const sit = ease(g / 0.22);
        vat.position.y -= 0.46 * sit;
        vat.rotation.x = lerp(vat.rotation.x, -0.12, sit);
        legs.forEach((leg, i) => {
          leg.rotation.x = lerp(leg.rotation.x, -1.25, sit);
          leg.position.y -= 0.24 * sit;
          leg.rotation.y = (i ? 0.35 : -0.35) * sit;
        });
        const a = Math.max(0, (g - 0.24) / 0.76);
        fling(head, a, DEATH * 0.76, { x: -0.3, y: 2.4, z: 0.9 }, -0.42, { x: 2.2, z: 1.3 });
        fall(tap, a, { x: -1.0, y: 0.22, z: 0.7, rx: 0.9 });
        fall(arm, a, { x: 1.05, y: 0.35, z: 0.25, rx: -1.3, rz: 0.4 });
        fall(beard, a, { y: 0.45, z: 0.85, rx: -1.2 });
        vat.rotation.z += 0.16 * span(a, 0.1, 0.6);
        vat.scale.set(1 + 0.12 * ease(a / 0.4), 1 - 0.22 * ease(a / 0.5), 1 + 0.12 * ease(a / 0.4));
        pool.visible = a > 0;
        pool.position.set(-0.4, 0.012, 0.5);
        const wide = 0.3 + 5.2 * ease(a / 0.7);
        pool.scale.set(wide, 0.5, wide);
      }
    },
  };
};
