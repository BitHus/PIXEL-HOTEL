// THE FISHMONGER'S BAIT (29 Dec 2026): the three shop baits as baked charms, the same family as the loot and materials (iconBake.ts, --set=material).
// Pose 'face': drawn in the x / y plane, z towards you. One object, three tones of one ramp and one accent.
import { C, ca, co, ic, sp, taper, type Part, type Ramp, type Shape } from './charmGeo.ts';

const PI = Math.PI;

/** CRUMB BALL: a pressed ball of bread dough, crusty lumps on it, two crumbs fallen off. */
function crumbs(k: Ramp): Part[] {
  const out: Part[] = [{ geo: sp(0.72), c: k.m, p: [0, 0.08, 0], s: [1.08, 0.96, 1] }];
  const bits: readonly [number, number, number, number, boolean][] = [
    [-0.42, 0.5, 0.42, 0.2, true], [0.05, 0.62, 0.4, 0.22, false], [0.46, 0.4, 0.42, 0.19, true], [-0.1, 0.18, 0.7, 0.21, true], [0.38, -0.06, 0.62, 0.2, false], [-0.52, 0.02, 0.52, 0.19, false],
    [-0.2, -0.34, 0.6, 0.2, true], [0.26, -0.46, 0.46, 0.17, true], [0.7, 0.08, 0.2, 0.18, true], [-0.7, 0.28, 0.12, 0.17, true],
  ];
  bits.forEach(([x, y, z, r, lit], i) => out.push({ geo: ic(r), c: lit ? k.l : k.d, p: [x, y, z], r: [i, i * 0.7, i * 0.4], s: [1.15, 0.9, 0.8], flat: true }));
  out.push({ geo: ic(0.17), c: k.l, p: [0.78, -0.62, 0.3], r: [0.4, 0.2, 0.9], flat: true }, { geo: ic(0.12), c: k.a ?? k.d, p: [-0.72, -0.66, 0.3], r: [0.9, 0.5, 0.1], flat: true });
  return out;
}

/** FAT RIVER GRUB: fat rings in a C, a shiny brown head, stubby feet on the inside. */
function grub(k: Ramp): Part[] {
  const out: Part[] = [];
  const at = (a: number): [number, number] => [Math.cos(a) * 0.56, Math.sin(a) * 0.56 - 0.05];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = 0.62 * PI + (i / (n - 1)) * 1.42 * PI;
    const [x, y] = at(a);
    out.push({ geo: sp(0.25 + 0.13 * Math.sin((i / (n - 1)) * PI * 0.92 + 0.22)), c: i % 2 ? k.m : k.l, p: [x, y, 0], r: [0, 0, a], s: [1.02, 0.74, 0.95] });
    if (i < 3) out.push({ geo: ca(0.055, 0.14), c: k.a ?? k.d, p: [x * 0.42, (y + 0.05) * 0.42 - 0.05, 0.2], r: [0, 0, a + PI / 2] });
  }
  const [hx, hy] = at(0.5 * PI);
  out.push(
    { geo: sp(0.27), c: k.a ?? k.d, p: [hx + 0.02, hy + 0.04, 0.02], s: [1, 0.95, 0.95] },
    { geo: sp(0.05), c: C.black, p: [hx + 0.1, hy + 0.1, 0.26] },
    { geo: co(0.05, 0.16, 8), c: C.black, p: [hx + 0.27, hy - 0.05, 0.12], r: [0, 0, -1.9] },
  );
  return out;
}

/** MOONLIT SHRIMP: a curled body of glassy rings, a fan tail, long feelers, one dark eye. */
function shrimp(k: Ramp): Part[] {
  const out: Part[] = [];
  const n = 7;
  const at = (a: number): [number, number] => [Math.cos(a) * 0.55, Math.sin(a) * 0.55];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = 0.72 * PI - t * 1.3 * PI;
    const [x, y] = at(a);
    out.push({ geo: sp(0.36 - 0.18 * t), c: i % 2 ? k.m : k.l, p: [x, y, 0], r: [0, 0, a], s: [1, 0.72, 0.85] });
    if (i > 0 && i < 6) out.push({ geo: ca(0.035, 0.2), c: k.d, p: [x * 0.45, y * 0.45, 0.12], r: [0, 0, a + PI / 2 + 0.3] });
  }
  const [hx, hy] = at(0.78 * PI);
  out.push(
    { geo: co(0.3, 0.62, 18), c: k.l, p: [hx - 0.24, hy - 0.2, 0], r: [0, 0, 2.55], s: [1, 1, 0.85] },
    { geo: sp(0.085), c: C.black, p: [hx - 0.22, hy - 0.02, 0.27] },
    { geo: sp(0.03), c: C.white, p: [hx - 0.25, hy + 0.02, 0.35] },
    { geo: taper([[hx - 0.35, hy - 0.2, 0.1, 0.05], [hx - 0.35, hy - 0.75, 0.15, 0.04], [hx + 0.1, hy - 1.15, 0.15, 0.03], [hx + 0.5, hy - 1.2, 0.1, 0.025]]), c: k.a ?? k.d },
    { geo: taper([[hx - 0.3, hy + 0.1, 0.1, 0.05], [hx - 0.1, hy + 0.55, 0.15, 0.04], [hx + 0.45, hy + 0.75, 0.15, 0.03], [hx + 0.95, hy + 0.68, 0.1, 0.025]]), c: k.a ?? k.d },
  );
  const [tx, ty] = at(-0.62 * PI);
  for (const r of [-1, 0, 1]) out.push({ geo: sp(0.24), c: r === 0 ? (k.a ?? k.d) : k.d, p: [tx - 0.22, ty + r * 0.18, r === 0 ? 0.05 : 0], r: [0, 0, r * -0.56], s: [1.25, 0.42, 0.35] });
  return out;
}

export const BAIT_SHAPES: Record<string, Shape> = {
  bt_crumbs: { pose: 'face', parts: crumbs },
  bt_grub: { pose: 'face', parts: grub },
  bt_shrimp: { pose: 'face', parts: shrimp },
};
