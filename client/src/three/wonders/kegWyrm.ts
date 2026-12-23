// THE KEG WYRM (wonder of the island; design sheet 'Ontwerpblad Wonder 1'): a sea dragon of verdigris and brass wound through and over the
// sea arch, guarding the very first barrel. It is built like a barrel: staves on the belly, hoops round the back. Its neck and head sway,
// whiskers and beard trail after, the tap drips gold. Its line is shared data (WYRM_PATH: the walk's solid cells follow it too).
import * as THREE from 'three';
import { splineAt, WYRM_PATH } from '@pixel-hotel/shared';
import { blend, Parts, type Rgb, rnd, type Station, smooth, tint, type V3 } from './wonderKit.ts';

const TEAL = [tint('forest', 'sky', 0.35, 1.25), tint('forest', 'cyan', 0.32), tint('green', 'sky', 0.4), tint('pine', 'cyan', 0.38)] as const;
const DEEP = tint('pine', 'navy', 0.4, 1.2);
const SPINE = tint('navy', 'dusk', 0.3);
const AQUA = tint('cyan', 'lime', 0.35);
const STAVE = tint('sand', 'cream', 0.45);
const STAVE2 = tint('sand', 'clay', 0.3);
const GAP = tint('walnut');
const BRASS = tint('gold', 'butter', 0.2);
const BRONZE = tint('clay', 'gold', 0.3);
const SAIL = tint('orange');
const SAIL2 = tint('red', 'orange', 0.35);
const BONE = tint('cream', 'white', 0.35);
const DARK = tint('outline', 'ink', 0.5);
const GOLDEN = tint('butter', 'gold', 0.3);

/** Where the back points, one per point of the line: away from the rock, on the neck away from where it looks. */
const BACK: readonly V3[] = [
  [-0.6, 1, 0.6], [-1, 0.6, 0.4], [-0.6, 1, -0.3], [0, 1, 0.5], [0, 1, 0.4], [-0.3, 1, 0], [0, 1, -0.6], [0, 1, -0.7], [0.8, 1, -0.2], [0.8, 1, 0.3], [0.1, 1, 0.8], [0, 1, 0.8], [-0.1, 1, 0.8],
  [-0.9, 1, 0.2], [-0.4, 1, -0.6], [0, 1, -0.4], [0, 1, -0.4], [0.4, 0.9, -0.7], [0.5, 0.3, -1], [-0.2, 0.3, -1], [-0.5, 0.9, -0.6],
];
/** From here on the body moves. */
const NECK = 0.83;

export function buildKegWyrm(d: Parts): void {
  const count = d.n(210, 90);
  const st = Parts.stations(count, (t) => {
    const [x, y, z, r] = splineAt(WYRM_PATH, t) as [number, number, number, number];
    return { p: [x, y, z], r };
  }, (t) => splineAt(BACK, t) as unknown as V3);
  // the length along the line, so staves and scales keep one size
  const len = [0];
  for (let i = 1; i < st.length; i++) len.push(len[i - 1]! + st[i]!.p.distanceTo(st[i - 1]!.p));
  const total = len[len.length - 1]!;
  const place = (s: number): Station => {
    let i = 1;
    while (i < len.length - 1 && len[i]! < s) i++;
    const k = Math.max(0, Math.min(1, (s - len[i - 1]!) / (len[i]! - len[i - 1]!)));
    const a = st[i - 1]!;
    const b = st[i]!;
    const mix = (p: THREE.Vector3, q: THREE.Vector3): THREE.Vector3 => p.clone().lerp(q, k);
    const t = mix(a.t, b.t).normalize();
    const n = mix(a.n, b.n).normalize();
    return { p: mix(a.p, b.p), r: a.r + (b.r - a.r) * k, t, n, b: new THREE.Vector3().crossVectors(t, n) };
  };
  const neckAt = NECK * count;
  const swayOf = (i: number): number => smooth(i, neckAt, count);
  /** Sway of a point on the neck: by its nearest station. */
  const neckSway = (x: number, y: number, z: number): number => {
    let best = Infinity;
    let at = 0;
    for (let i = Math.floor(neckAt) - 2; i <= count; i++) {
      const p = st[i]!.p;
      const q = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
      if (q < best) {
        best = q;
        at = i;
      }
    }
    return swayOf(at);
  };
  /** Puts parts in the moving mesh once they sit on the neck. */
  const on = (s: number, f: () => void): void => ((s / total) * count >= neckAt - 1 ? d.moves({ sway: neckSway }, f) : f());

  // ---------- the skin: teal above, staves below ----------
  const belly = (a: number): boolean => Math.abs(a - Math.PI) < 1.28;
  const skin = (i: number, a: number): Rgb => {
    if (belly(a)) return Math.floor(len[i]! / 0.27) % 3 === 0 ? GAP : Math.floor(len[i]! / 0.81) & 1 ? STAVE : STAVE2;
    return blend(DEEP, TEAL[1], 0.35 + 0.4 * Math.max(0, Math.cos(a)));
  };
  const cut = Math.floor(neckAt);
  const sides = d.n(18, 10);
  d.tube(st.slice(0, cut + 1), sides, skin);
  d.moves({ sway: neckSway }, () => d.tube(st.slice(cut), sides, (i, a) => skin(i + cut, a)));

  // ---------- scales on the back, rows like roof tiles, tips to the tail ----------
  if (d.hi) {
    let row = 0;
    for (let s = total - 0.5; s > 2.3; row++) {
      const q = place(s);
      const n = Math.max(3, Math.round((q.r * 3.74) / 0.42));
      on(s, () => {
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5 + (row & 1) * 0.5 - 0.25) / n - 0.5) * 3.74;
          const out = q.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(q.b, Math.sin(a));
          const back = q.t.clone().negate();
          const side = new THREE.Vector3().crossVectors(out, back);
          const w = ((q.r * 3.74) / n) * 1.12;
          const saddle = Math.max(0, 1 - Math.abs(a) / 0.75); // darker along the spine
          const c = blend(TEAL[Math.floor(rnd(i, row) * 4)]!, SPINE, saddle * 0.75);
          d.frame(q.p.clone().addScaledVector(out, q.r * 0.985), side, out, back, () => d.scale(w, w * 1.35, 0.1 * w + 0.05, c, blend(c, AQUA, 0.6 - 0.35 * saddle)));
        }
      });
      s -= Math.max(0.2, q.r * 0.44);
    }
  }

  // ---------- hoops with rivets ----------
  for (let s = 2.2; s < total - 1; s += 2.45) {
    const q = place(s);
    on(s, () =>
      d.frame(q.p, q.b, q.t, q.n, () => {
        const R = q.r * 1.09 + 0.03;
        d.lathe([[q.r * 0.96, -0.17], [R, -0.15], [R + 0.03, 0], [R, 0.15], [q.r * 0.96, 0.17]], d.n(20, 10), BRASS, { metal: 1 });
        if (d.hi) for (let i = 0; i < 8; i++) d.ball(0.055, [Math.cos((i / 8) * 6.283) * (R + 0.03), 0, Math.sin((i / 8) * 6.283) * (R + 0.03)], BRONZE, { seg: 5, metal: 1 });
      }));
  }

  // ---------- the crest: sails on spines ----------
  const step = d.n(0.62, 1.3);
  for (let s = 1.4, k = 0; s < total - 0.9; s += step, k++) {
    const q = place(s);
    const h = q.r * (0.62 + 0.16 * Math.sin(k * 1.3)) + 0.12;
    on(s, () =>
      d.frame(q.p.clone().addScaledVector(q.n, q.r * 0.93), q.t.clone().negate(), q.n, q.b.clone().negate(), () => {
        d.slab([[-step * 0.62, 0], [-step * 0.3, h * 0.55], [step * 0.62, h * 1.2], [step * 0.5, h * 0.55], [step * 0.66, 0]], 0.06, (x, y) => blend(GOLDEN, k & 1 ? SAIL : SAIL2, Math.min(1, y / h + 0.15)));
        if (d.hi) d.stick([-step * 0.35, 0, 0], [step * 0.66, h * 1.28, 0], 0.06, 0.02, 5, BRASS, { metal: 1 });
      }));
  }
  // side fins where the body bends free
  for (const s of [total * 0.16, total * 0.47, total * 0.7]) {
    const q = place(s);
    for (const e of [-1, 1]) {
      const out = q.b.clone().multiplyScalar(e).addScaledVector(q.n, 0.25).normalize();
      if (out.y < 0) continue; // none on the ground side
      d.frame(q.p.clone().addScaledVector(out, q.r * 0.9), out, q.t.clone().negate(), new THREE.Vector3().crossVectors(out, q.t.clone().negate()), () => d.fin([[-0.3, 0.9], [0.15, 1.15], [0.6, 1.2], [1.05, 1.0]], (x, y) => blend(GOLDEN, SAIL, Math.min(1, Math.hypot(x, y))), BRASS));
    }
  }

  // ---------- the tail fan ----------
  const tail = st[1]!;
  d.moves({ sway: 0.45 }, () =>
    d.frame(tail.p, tail.t.clone().negate(), tail.n, new THREE.Vector3().crossVectors(tail.t.clone().negate(), tail.n), () => {
      d.fin([[-1.25, 0.95], [-0.8, 1.35], [-0.35, 1.6], [0.1, 1.7], [0.55, 1.55], [1.0, 1.2]], (x, y) => blend(GOLDEN, SAIL2, Math.min(1, Math.hypot(x, y) * 0.65)), BRASS, 0.14, 0.07);
      d.ball(0.2, [0, 0, 0], BRASS, { metal: 1 });
    }));

  // ---------- legs that hold the rock and the barrel ----------
  const leg = (s: number, side: number, knee: V3, paw: V3, down: V3): void => {
    const q = place(s);
    const hip = q.p.clone().addScaledVector(q.b, side * q.r * 0.7);
    d.limb([hip.toArray() as unknown as V3, knee, paw], 0.52, 0.27, d.n(10, 6), d.n(10, 5), (k) => blend(TEAL[0], TEAL[2], k));
    d.ball([0.42, 0.42, 0.42], knee, TEAL[2], { seg: d.n(9, 6) });
    if (d.hi) {
      d.stick(knee, [knee[0] + (knee[0] - paw[0]) * 0.2, knee[1] + 0.55, knee[2] + (knee[2] - paw[2]) * 0.3], 0.12, 0.01, 6, BRASS, { metal: 1 });
    }
    d.ball([0.38, 0.3, 0.38], paw, TEAL[1], { seg: d.n(9, 6) });
    const D = new THREE.Vector3(...down).normalize();
    const f = new THREE.Vector3(paw[0] - knee[0], 0, paw[2] - knee[2]).normalize();
    f.addScaledVector(D, -f.dot(D)).normalize();
    const w = new THREE.Vector3().crossVectors(f, D);
    for (let i = 0; i < 4; i++) {
      const a = i === 3 ? Math.PI : (i - 1) * 0.6;
      const o = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      const P = new THREE.Vector3(...paw);
      const j = P.clone().addScaledVector(o, 0.42).addScaledVector(D, -0.02);
      const e = P.clone().addScaledVector(o, 0.66).addScaledVector(D, 0.34);
      d.stick(P.toArray() as unknown as V3, j.toArray() as unknown as V3, 0.15, 0.12, d.n(7, 4), TEAL[2]);
      d.stick(j.toArray() as unknown as V3, e.toArray() as unknown as V3, 0.11, 0.01, d.n(7, 4), BONE);
    }
  };
  leg(total * 0.735, 1, [-1.7, 9.5, 0.6], [-1.05, 9.25, 1.25], [1, -0.2, 0]);
  leg(total * 0.79, 1, [2.0, 9.6, 0.6], [1.25, 9.25, 1.2], [-1, -0.2, 0]);
  leg(total * 0.55, 1, [0.2, 5.2, 3.4], [-0.6, 5.4, 2.2], [0, 0, -1]);
  leg(total * 0.42, -1, [5.9, 5.9, 2.0], [4.6, 7.2, 1.2], [0, -1, 0]);

  // ---------- the first barrel, its tap and the gold that drips ----------
  d.at([0.1, 8, 1.05], [0, 0, 0], () => {
    d.barrel(1.02, 2.1, tint('oak', 'clay', 0.3), tint('oak', 'walnut', 0.35), BRASS, false);
    // the lid glows: whatever is in there is still working
    d.at([0, 1.98, 0], [0, 0, 0], () => d.lathe([[0, 0], [0.7, 0], [0.62, 0.1], [0, 0.16]], d.n(14, 8), GOLDEN, { glow: 0.8 }));
    for (let i = 0; i < d.n(9, 5); i++) d.ball(0.1 + 0.09 * rnd(i, 61), [Math.cos(i * 2.4) * 0.45 * rnd(i, 62), 2.1 + 0.05 * rnd(i, 63), Math.sin(i * 2.4) * 0.45], tint('white', 'butter', 0.25), { seg: 6 });
    d.at([0, 0.5, 0.98], [0, 0, 0], () => {
      d.stick([0, 0, -0.1], [0, 0, 0.36], 0.09, 0.07, 8, BRASS, { metal: 1 });
      d.stick([0, 0.02, 0.32], [0, -0.16, 0.36], 0.07, 0.06, 8, BRASS, { metal: 1 });
      d.stick([0, 0.05, 0.2], [0, 0.26, 0.2], 0.035, 0.035, 5, BRASS, { metal: 1 });
      d.box(0.3, 0.07, 0.08, [0, 0.27, 0.2], tint('red'), { bevel: 0.02 });
      for (let i = 0; i < 3; i++) d.moves({ flow: { at: [0, -0.2, 0.37], to: [0, -0.55, 0], rate: 0.7, phase: i / 3 } }, () => d.ball([0.055, 0.08, 0.055], [0, -0.2, 0.37], GOLDEN, { seg: 5, glow: 0.8 }));
    });
    for (let i = 0; i < 3; i++) {
      const a = 0.9 + i * 1.05;
      d.moves({ flow: { at: [Math.cos(a) * 0.3, 2.2, Math.sin(a) * 0.3], to: [0.1, 1.5, 0.1], rate: 0.25, phase: i / 3 } }, () => d.ball(0.1, [Math.cos(a) * 0.3, 2.2, Math.sin(a) * 0.3], GOLDEN, { seg: 6, glow: 1 }));
    }
  });

  // ---------- the head ----------
  const end = st[count]!;
  const fwd = new THREE.Vector3(0.62, -0.2, 0.76).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize();
  const right = new THREE.Vector3().crossVectors(up, fwd);
  const S = 1.42;
  const O = end.p.clone().addScaledVector(fwd, 0.35).addScaledVector(up, 0.12);
  d.frame(O, right, up, fwd, () => {
    d.moves({ sway: 1 }, () => {
      const seg = d.n(16, 9);
      d.ball([0.6, 0.5, 0.68], [0, 0.05, 0], TEAL[1], { seg });
      d.ball([0.5, 0.3, 0.5], [0, 0.3, 0.12], TEAL[2], { seg });
      // the muzzle: broad and round, a brass nose ridge, a lip
      const muzzle = (rs: number[], ys: number[], z0: number, z1: number, flat: number, c: (i: number, a: number) => Rgb): void => {
        const s = Parts.stations(rs.length - 1, (t) => {
          const i = Math.round(t * (rs.length - 1));
          return { p: [0, ys[i]!, z0 + (z1 - z0) * t], r: rs[i]! };
        }, () => [0, 1, 0]);
        d.tube(s, d.n(16, 10), c, (_i, a) => 1 - flat * Math.abs(Math.cos(a)));
      };
      muzzle([0.5, 0.48, 0.45, 0.43, 0.44, 0.4, 0.22], [0.02, 0.03, 0.04, 0.05, 0.07, 0.06, 0.03], 0.3, 1.36, 0.36, (i, a) => (Math.cos(a) < -0.3 ? tint('crimson') : i > 4 ? TEAL[2] : TEAL[1]));
      d.at([0, -0.2, 0.2], [0.3, 0, 0], () => muzzle([0.42, 0.41, 0.38, 0.36, 0.35, 0.29, 0.14], [0, -0.03, -0.05, -0.05, -0.04, 0, 0.04], 0, 1.05, 0.62, (_i, a) => (Math.cos(a) > 0.35 ? tint('crimson', 'rose', 0.2) : STAVE)));
      d.at([0, -0.24, 0.35], [Math.PI / 2 + 0.2, 0, 0], () => d.slab([[-0.15, 0], [0.15, 0], [0.17, 0.55], [0, 0.95], [-0.17, 0.55]], 0.05, tint('rose', 'red', 0.3)));
      const t2 = d.n(6, 3);
      for (const e of [-1, 1]) {
        for (let i = 0; i < t2; i++) {
          const z = 0.62 + (i / t2) * 0.72;
          const x = 0.36 - 0.05 * i * (6 / t2) * 0.45;
          d.stick([e * x, -0.12, z], [e * x * 0.98, -0.12 - (i % 3 === 1 ? 0.27 : 0.17), z + 0.02], 0.06, 0.005, 5, BONE);
          d.at([0, -0.2, 0.2], [0.3, 0, 0], () => d.stick([e * x * 0.84, 0.1, z - 0.3], [e * x * 0.84, 0.1 + (i % 3 === 0 ? 0.24 : 0.14), z - 0.29], 0.05, 0.005, 5, BONE));
        }
        // eyes: big and round, gold that glows, a slit, a heavy friendly brow
        d.ball([0.25, 0.28, 0.25], [e * 0.42, 0.36, 0.45], BONE, { seg });
        d.ball([0.2, 0.23, 0.2], [e * 0.465, 0.35, 0.54], GOLDEN, { seg, glow: 0.75 });
        d.ball([0.08, 0.15, 0.08], [e * 0.54, 0.36, 0.67], DARK, { seg: 9 });
        d.ball(0.045, [e * 0.52, 0.44, 0.735], tint('white'), { seg: 6, glow: 0.6 });
        // a heavy lid closes the eye's top, a brass rim on its edge
        d.at([e * 0.425, 0.4, 0.43], [-0.42, 0, e * -0.12], () => {
          d.lathe([[0.3, 0.05], [0.285, 0.14], [0.2, 0.25], [0.08, 0.3], [0, 0.31]], seg, TEAL[2]);
          d.at([0, 0.05, 0], [Math.PI / 2, 0, 0], () => d.ring(0.29, 0.03, BRASS, { seg, metal: 1 }));
        });
        // nostrils
        d.ball([0.13, 0.11, 0.13], [e * 0.2, 0.3, 1.2], TEAL[2], { seg: 8 });
        d.ball(0.06, [e * 0.25, 0.32, 1.28], DARK, { seg: 6 });
        // horns: ringed, sweeping back and up
        const horn: V3[] = [[e * 0.3, 0.42, -0.15], [e * 0.5, 0.85, -0.5], [e * 0.62, 1.05, -1.05], [e * 0.5, 1.5, -1.5]];
        d.limb(horn, 0.16, 0.025, d.n(9, 6), d.n(14, 6), (k) => (d.hi && Math.floor(k * 14) % 3 === 0 ? tint('tan') : BONE));
        d.limb([[e * 0.5, 0.1, -0.3], [e * 0.85, 0.2, -0.6], [e * 1.0, 0.5, -0.9]], 0.1, 0.02, d.n(7, 5), d.n(6, 3), () => BONE);
        // cheek sails
        d.at([e * 0.5, -0.05, -0.05], [0.15, e > 0 ? -0.55 : Math.PI + 0.55, 0], () => d.fin([[-0.75, 0.75], [-0.3, 1.05], [0.2, 1.2], [0.7, 1.05]], (x, y) => blend(GOLDEN, SAIL, Math.min(1, Math.hypot(x, y) * 0.95)), BRASS, 0.12, 0.05));
      }
      // brass ridge down the nose
      for (let i = 0; i < d.n(6, 3); i++) d.box(0.15 - i * 0.012, 0.1, 0.2, [0, 0.44 - i * 0.025, 0.5 + i * (0.72 / d.n(6, 3))], BRASS, { rot: [-0.25, 0, 0], bevel: 0.04, metal: 1 });
      // the mane: flames of sailcloth round the back of the skull
      const m = d.n(13, 7);
      for (let i = 0; i < m; i++) {
        const a = -2.2 + (i / (m - 1)) * 4.4;
        for (const [k, l] of (d.hi ? [[0, 1.05], [0.3, 0.75]] : [[0, 1.0]]) as [number, number][])
          d.at([Math.sin(a) * 0.46, 0.05 + Math.cos(a) * 0.42, -0.25 - k], [0, 0, -a], () =>
            d.at([0, 0, 0], [-0.95 - 0.2 * rnd(i, 71), Math.PI / 2 + (rnd(i, 72) - 0.5), 0], () => d.slab([[-0.17, 0], [0.17, 0], [0.13, l * 0.5], [0.02, l], [-0.14, l * 0.45]], 0.06, (_x, y) => blend(SAIL2, GOLDEN, Math.min(1, y / l)))));
      }
      d.at([0, 0.02, -0.42], [Math.PI / 2, 0, 0], () => d.ring(0.56, 0.1, BRASS, { metal: 1 }));
    });
    // whiskers and beard trail behind the head's own move
    const trail = (o: V3, reach: number) => ({
      sway: (x: number, y: number, z: number): number => {
        const p = new THREE.Vector3(...o).multiplyScalar(S).applyMatrix4(new THREE.Matrix4().makeBasis(right, up, fwd).setPosition(O));
        return 1 + 1.5 * Math.min(1, Math.hypot(p.x - x, p.y - y, p.z - z) / reach);
      },
    });
    for (const e of [-1, 1])
      d.moves(trail([e * 0.36, 0.12, 1.15], 3), () => d.limb([[e * 0.36, 0.12, 1.15], [e * 0.95, 0.35, 1.35], [e * 1.5, 0.0, 0.9], [e * 1.75, -0.55, 0.5], [e * 2.05, -0.55, 0.1]], 0.07, 0.015, d.n(7, 4), d.n(16, 7), (k) => blend(BRASS, SAIL, k), { metal: 0.6 }));
    for (let i = 0; i < d.n(7, 4); i++) {
      const x = (i / (d.n(7, 4) - 1) - 0.5) * 0.4;
      const o: V3 = [x, -0.55, 0.75 - Math.abs(x)];
      d.moves(trail(o, 1.6), () => d.limb([o, [x * 1.3, -0.95, 0.75], [x * 1.5, -1.25 + Math.abs(x), 0.55]], 0.09, 0.015, d.n(6, 4), d.n(6, 3), (k) => blend(SAIL2, GOLDEN, k)));
    }
  }, S);

  // ---------- the shore round it: shells, coral, a sunken keg ----------
  if (d.hi) {
    const at: readonly (readonly [number, number])[] = [[-4.6, 0.6], [-3.4, -0.6], [5.3, 0.5], [2.6, 2.7], [5.2, 2.2], [-1.6, -0.7], [4.4, -0.6], [-4.4, 1.8]];
    at.forEach(([x, z], i) => {
      d.at([x, 0, z], [0, i * 1.9, 0], () => {
        if (i % 3 === 0) for (let k = 0; k < 6; k++) d.limb([[0, -0.1, 0], [Math.cos(k) * 0.16, 0.35, Math.sin(k) * 0.16], [Math.cos(k + 0.4) * 0.34, 0.62 + 0.25 * rnd(k, i), Math.sin(k + 0.4) * 0.34]], 0.09, 0.05, 6, 4, (q) => blend(tint('rose', 'red', 0.3), tint('rose', 'white', 0.4), q));
        else if (i % 3 === 1) {
          d.ball([0.4, 0.28, 0.34], [0, 0.08, 0], tint('steel', 'silver', 0.3), { seg: 7 });
          d.ball([0.24, 0.18, 0.2], [0.36, 0.05, 0.12], tint('steel'), { seg: 6 });
          d.at([-0.1, 0.4, 0.05], [-0.3, 0, 0], () => d.slab(Array.from({ length: 10 }, (_, k) => [Math.cos((k / 10) * 6.283) * (k & 1 ? 0.09 : 0.21), Math.sin((k / 10) * 6.283) * (k & 1 ? 0.09 : 0.21)] as const), 0.06, SAIL));
        } else for (let k = 0; k < 5; k++) d.moves({ sway: (_x, y) => Math.max(0, y) * 0.16 }, () => d.limb([[k * 0.13 - 0.26, -0.1, 0], [k * 0.15 - 0.3, 0.5, 0.1], [k * 0.17 - 0.4, 0.95 + 0.3 * rnd(k, i), -0.05]], 0.06, 0.015, 5, 5, (q) => blend(tint('forest'), tint('lime', 'green', 0.4), q)));
      });
    });
    d.at([-3.0, 0.1, 2.5], [1.25, 0.6, 0.2], () => d.barrel(0.42, 0.95, tint('oak'), tint('oak', 'walnut', 0.4), BRONZE));
  }
}
