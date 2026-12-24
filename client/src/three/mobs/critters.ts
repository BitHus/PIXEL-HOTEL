// The mine critters that are not slimes or bats (original; carved anew 24 Dec). ROCK WORM = a fat grey-brown worm in stone rings that lives under the
// floor: under ground only cracks show; it comes up through a ring of broken flags. GLINT BEETLE = a small shiny beetle whose back is a grown
// crystal, with a sack of gems on it: harmless, run after it.
import type * as THREE from 'three';
import { anticipate, blow, clamp01, ease, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, limb, paceOf, reach, stepAt, stride, type Gait } from './mobRig.ts';
import { BONE, BONE_LIT, HOLLOW } from './undead.ts';

const SEGMENTS = 5;
/** The resting S curve, ring by ring (each adds to the one below). */
const BEND = [-0.32, -0.14, 0.14, 0.3, 0.36] as const;
/** Drawn back like a spring, and struck out: it comes down in front of itself. */
const BACK = [-0.42, -0.34, -0.12, 0.42, 0.62] as const;
const OUT = [0.34, 0.42, 0.34, 0.16, 0.02] as const;

const FLESH: Tint = [['clay', 'slate', 0.72], 'rose', 0.05];
const FLESH_LIT: Tint = [['tan', 'steel', 0.65], 'silver', 0.15];
const PLATE: Tint = [['dusk', 'slate', 0.5], 'walnut', 0.15];
const PLATE_LIT: Tint = [['steel', 'silver', 0.3], 'slate', 0.15];
const plate = { mat: 'stone', to: PLATE_LIT, outline: false } as const;

/** hidden 1 = under the floor: cracks only. Coming out: hidden goes to 0. Wind-up: draws back like a spring, the maw opens in four. Blow: the bite. */
export const rockWorm: MobBuilder = (k) => {
  k.grade = true;
  const cracks = k.joint(k.root, 'cracks', 0, 0.012, 0);
  const lines: [number, number, number, number][] = [
    [0, 0, 0.42, 0.14], [0.42, 0.14, 0.6, 0.06], [0, 0, -0.18, 0.44], [-0.18, 0.44, -0.08, 0.6], [0, 0, -0.45, -0.18], [-0.45, -0.18, -0.6, -0.14], [0, 0, 0.18, -0.42], [0.22, 0.07, 0.3, 0.34],
  ];
  for (const [ax, az, bx, bz] of lines) k.bar(cracks, [ax, 0, az], [bx, 0, bz], 0.045, 'ink', { r: 0, outline: false });
  const glints = k.joint(cracks, 'glints');
  for (const [x, z] of [[0.2, 0.07], [-0.1, 0.22], [-0.22, -0.09]] as const) k.box(glints, 0.1, 0.02, 0.05, 'orange', x, 0.025, z, { layer: 'glow', r: 0 });
  const rubble = k.joint(k.root, 'rubble');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.12;
    const s = 0.13 + ((i * 7) % 4) * 0.028;
    // Broken flags, tipped up and out.
    k.loft(rubble, [[-0.02, s * 1.5, s * 0.8], [s * 0.7, s * 1.3, s * 0.7], [s * 0.95, s * 0.7, s * 0.4]], PLATE, { ...plate, sides: 6, at: [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], rot: [0.45 * Math.sin(a), Math.PI / 2 - a, -0.45 * Math.cos(a)] });
  }
  // The body: a chain of rings, each the child of the one below, so a small bend makes a smooth curve.
  const rings: THREE.Group[] = [];
  let parent: THREE.Group = k.pose;
  for (let i = 0; i < SEGMENTS; i++) {
    const seg = k.joint(parent, `seg${i}`, 0, i === 0 ? 0.05 : 0.185, 0);
    const wide = 0.46 - i * 0.022;
    k.loft(seg, [[-0.03, wide * 0.8, wide * 0.8], [0.06, wide, wide], [0.14, wide * 0.98, wide * 0.98], [0.21, wide * 0.78, wide * 0.78]], FLESH, { to: FLESH_LIT, cut: 0.32, outline: i % 2 === 0 });
    // A stone plate rides on the back of every ring, a ridge on it.
    k.loft(seg, [[0.0, wide * 0.86, 0.16], [0.12, wide * 0.94, 0.2], [0.21, wide * 0.6, 0.12]], PLATE, { ...plate, at: [0, 0, -wide * 0.4], cut: 0.3 });
    if (i > 0) k.loft(seg, [[0, 0.13, 0.13], [0.13, 0.015, 0.015, 0, 0.05]], PLATE_LIT, { ...plate, sides: 4, at: [0, 0.1, -wide * 0.57], rot: [-1.05, 0, 0] });
    rings.push(seg);
    parent = seg;
  }
  const head = k.joint(parent, 'head', 0, 0.19, 0);
  k.loft(head, [[-0.03, 0.34, 0.32], [0.07, 0.46, 0.42], [0.22, 0.44, 0.4], [0.33, 0.28, 0.26, 0, -0.03]], FLESH, { to: FLESH_LIT, cut: 0.32, outline: true });
  // Its helmet of rock with three crystals grown through it.
  k.loft(head, [[0.16, 0.5, 0.4, 0, -0.04], [0.27, 0.46, 0.38, 0, -0.05], [0.38, 0.24, 0.22, 0, -0.07]], PLATE, { ...plate, cut: 0.32 });
  for (const [x, z, h, rx, rz] of [[-0.11, -0.02, 0.17, -0.3, 0.3], [0.1, -0.06, 0.23, -0.4, -0.25], [0.0, -0.17, 0.15, -0.8, 0]] as const) k.loft(head, [[0, 0.075, 0.075], [h * 0.6, 0.095, 0.095], [h, 0.01, 0.01]], ['sky', 'steel', 0.4], { sides: 6, outline: false, at: [x, 0.3, z], rot: [rx, 0, rz], to: ['cyan', 'white', 0.4] });
  for (const s of [-1, 1]) k.box(head, 0.055, 0.045, 0.03, 'butter', s * 0.15, 0.225, 0.205, { layer: 'glow', r: 0, rot: [0, s * 0.3, s * 0.35], lid: 0.225 });
  // The maw: a dark throat ringed with teeth and four jaw flaps.
  const maw = k.joint(head, 'maw', 0, 0.09, 0.2);
  k.loft(maw, [[-0.12, 0.14, 0.04], [-0.05, 0.28, 0.05], [0.05, 0.28, 0.05], [0.12, 0.14, 0.04]], [['crimson', 'plum', 0.4], 'night', 0.3], { cut: 0.3 });
  k.loft(maw, [[-0.075, 0.08, 0.03], [0, 0.17, 0.03], [0.075, 0.08, 0.03]], HOLLOW, { sides: 6, at: [0, 0, 0.02] });
  const jaws = ([[0, 1], [0, -1], [-1, 0], [1, 0]] as const).map(([x, y]) => {
    const j = k.joint(maw, `jaw${x}${y}`, x * 0.14, y * 0.12, 0.0);
    const turn = Math.atan2(-x, y);
    k.loft(j, [[-0.02, 0.2, 0.07], [0.08, 0.17, 0.07, 0, 0.05], [0.14, 0.05, 0.03, 0, 0.12]], FLESH, { sides: 4, to: FLESH_LIT, rot: [0, 0, turn], outline: false });
    k.loft(j, [[0, 0.07, 0.06], [0.17, 0.008, 0.008, 0, -0.02]], BONE, { sides: 4, at: [-x * 0.01, -y * 0.01, 0.06], rot: [Math.PI / 2 + y * 0.35, 0, -x * 0.35], to: BONE_LIT, outline: false });
    return { j, x, y };
  });
  const DEATH = 0.95;
  return {
    height: 1.4, radius: 0.46, tell: 'orange', deathS: DEATH, strikeS: 0.6, flinch: true,
    animate(p) {
      const out = 1 - ease(p.hidden);
      const b = blow(p);
      const [w, hit, jar] = [b.w * out, b.hit * out, b.jar * out];
      const calm = (1 - w) * (1 - hit);
      rings.forEach((r, i) => {
        // A wave runs up through it; it goes through the floor like a swimmer.
        const rest = BEND[i]! + Math.sin(p.t * 2.4 - i * 0.7) * 0.06 + Math.sin(p.t * 7 - i * 1.1) * 0.12 * p.move;
        r.rotation.x = lerp(lerp(rest, BACK[i]!, w), OUT[i]!, hit) + 0.08 * jar * (i - 2) - 0.12 * p.hurt;
        r.rotation.z = (Math.sin(p.t * 1.7 - i * 0.8) * 0.07 + Math.sin(p.t * 7 - i * 1.3) * 0.12 * p.move) * calm + Math.sin(p.hurt * 11 - i * 0.6) * 0.16 * p.hurt + Math.sin(p.t * 5 - i * 0.5) * 0.1 * p.dazed;
        r.position.x += tremble(p.windup, p.t + i * 0.2, 0.012);
        r.scale.y = 1 - 0.12 * w + 0.1 * hit;
      });
      head.rotation.x = 0.1 + Math.sin(p.t * 2.4 - 3.5) * 0.08 * calm + 0.05 * w - 0.55 * hit - 0.2 * p.hurt;
      head.rotation.y = Math.sin(p.t * 0.9) * 0.35 * calm * (1 - p.move);
      maw.scale.setScalar(1 + 0.4 * w);
      maw.position.z += 0.02 * w;
      const nibble = Math.max(0, Math.sin(p.t * 4.5)) * 0.14 * calm;
      const gape = nibble + 0.95 * w - 0.12 * hit + 0.4 * p.hurt;
      jaws.forEach(({ j, x, y }) => {
        j.position.x += x * 0.05 * w;
        j.position.y += y * 0.05 * w;
        j.rotation.x = -y * gape;
        j.rotation.y = x * gape;
      });
      // Rising out of the floor: fast, a little too far, back.
      const rise = out < 1 ? out + Math.sin(out * Math.PI) * 0.1 : 1;
      k.pose.position.y -= (1 - rise) * 1.5;
      k.pose.visible = out > 0.03;
      const under = 1 - out;
      cracks.visible = true;
      cracks.scale.setScalar(0.75 + 0.35 * under + Math.sin(p.t * 9) * 0.03 * under);
      // Under ground, the wind-up is the "here it comes" tell: the cracks glow and the stones hop.
      glints.visible = under > 0.5 && p.windup > 0.1;
      const pop = under * span(p.windup, 0, 0.7);
      rubble.scale.setScalar(lerp(1, 0.72, under * (1 - pop)));
      rubble.position.y = Math.abs(Math.sin(p.t * 23)) * 0.07 * pop + 0.04 * jar + 0.05 * Math.sin(out * Math.PI) * (out < 1 ? 1 : 0);
      if (p.death > 0) {
        // It stands stiff for a moment, then goes limp from the top down and slaps along the floor.
        const stiff = Math.sin(clamp01(p.death / 0.16) * Math.PI) * 0.12;
        rings.forEach((r, i) => {
          const d = clamp01((p.death - 0.12 - (SEGMENTS - 1 - i) * 0.025) / 0.36) ** 1.8;
          const slap = Math.sin(clamp01((p.death - 0.52) / 0.16) * Math.PI) * 0.06;
          r.rotation.x = lerp(r.rotation.x - stiff, [0.98, 0.42, 0.1, 0.0, 0][i]!, d) - slap;
          r.rotation.z = lerp(r.rotation.z, [0, 0.12, 0.2, 0.15, 0.1][i]!, d);
          r.scale.y = 1;
        });
        head.rotation.x = lerp(head.rotation.x, -0.12, ease((p.death - 0.1) / 0.4));
        jaws.forEach(({ j, x, y }) => {
          j.rotation.x = lerp(j.rotation.x, y < 0 ? 0.0 : -0.55 * y, ease(p.death / 0.5));
          j.rotation.y = lerp(j.rotation.y, x * 0.55, ease(p.death / 0.5));
        });
      }
    },
  };
};

const SHELL: Tint = [['navy', 'sky', 0.45], 'slate', 0.25];
const SHELL_LIT: Tint = [['sky', 'cyan', 0.4], 'white', 0.1];
const CHITIN: Tint = ['night', 'dusk', 0.5];
const CHITIN_LIT: Tint = ['slate', 'steel', 0.3];
const SACK: Tint = [['tan', 'steel', 0.45], 'cream', 0.2];

/** Harmless. Wind-up = startled, about to bolt: the wing cases pop open, the feelers shoot up, it hops. */
export const glintBeetle: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'body', 0, 0.23, 0);
  k.loft(body, [[-0.09, 0.26, 0.4], [-0.02, 0.42, 0.58], [0.06, 0.4, 0.56]], CHITIN, { to: CHITIN_LIT, cut: 0.3, outline: true });
  // The wing cases: two halves of one cut stone.
  const cases = [-1, 1].map((s) => {
    const c = k.joint(body, `case${s}`, s * 0.02, 0.05, 0.14);
    k.loft(c, [[0, 0.27, 0.56, s * 0.12, -0.2], [0.1, 0.25, 0.54, s * 0.115, -0.2], [0.21, 0.15, 0.36, s * 0.07, -0.19], [0.25, 0.05, 0.2, s * 0.03, -0.18]], SHELL, { to: SHELL_LIT, cut: 0.34, outline: true });
    k.box(c, 0.02, 0.02, 0.16, 'white', s * 0.13, 0.195, -0.12, { layer: 'glow', r: 0, rot: [0, 0, -s * 0.6] });
    return c;
  });
  // Little crystals along the back.
  for (const [i, s, x, z, h, r] of [[0, -1, -0.17, -0.3, 0.2, 0.75], [1, 1, 0.18, -0.24, 0.24, -0.65], [0, -1, -0.2, -0.06, 0.14, 0.9]] as const) k.loft(cases[i]!, [[0, 0.07, 0.07], [h * 0.6, 0.09, 0.09], [h, 0.01, 0.01]], ['sky', 'cyan', 0.5], { sides: 6, outline: false, at: [x, 0.13, z], rot: [-0.25, 0, r + s * 0], to: ['cyan', 'white', 0.55] });
  const under = k.joint(body, 'under', 0, 0.08, -0.08);
  k.box(under, 0.22, 0.05, 0.34, 'butter', 0, 0, 0, { layer: 'glow', r: 0 });
  // The loot: a tied sack with gems spilling out.
  const sack = k.joint(body, 'sack', 0, 0.27, -0.1);
  k.loft(sack, [[-0.02, 0.22, 0.2], [0.06, 0.32, 0.28], [0.15, 0.24, 0.21], [0.2, 0.12, 0.11], [0.25, 0.19, 0.17]], SACK, { to: ['cream', 'silver', 0.4], cut: 0.32 });
  k.loft(sack, [[0.175, 0.15, 0.14], [0.215, 0.15, 0.14]], [['crimson', 'night', 0.3], 'plum', 0.12], {});
  k.gem(sack, 0.085, 'cyan', -0.05, 0.27, 0.02, { layer: 'glow', to: 'white' });
  k.gem(sack, 0.06, 'orchid', 0.06, 0.26, -0.03, { layer: 'glow', to: 'white' });
  const head = k.joint(body, 'head', 0, 0.02, 0.28);
  k.loft(head, [[-0.08, 0.2, 0.15], [0.0, 0.3, 0.22, 0, 0.02], [0.1, 0.22, 0.16, 0, 0]], CHITIN, { to: CHITIN_LIT, cut: 0.3, outline: true });
  for (const s of [-1, 1]) {
    k.loft(head, [[-0.055, 0.07, 0.05], [0.01, 0.115, 0.07], [0.07, 0.075, 0.05]], ['white', 'silver', 0.25], { layer: 'glow', sides: 6, at: [s * 0.09, 0.035, 0.12], rot: [0, s * 0.35, 0], lid: 0.035 });
    k.box(head, 0.05, 0.07, 0.03, 'ink', s * 0.082, 0.03, 0.162, { layer: 'glow', r: 0, rot: [0, s * 0.35, 0], lid: 0.035 });
    k.box(head, 0.018, 0.022, 0.015, 'white', s * 0.082 - 0.012, 0.05, 0.18, { layer: 'glow', r: 0, lid: 0.035 });
    k.spike(head, 0.03, 0.1, CHITIN_LIT, s * 0.05, -0.07, 0.11, { rot: [1.5, 0, s * 0.4], sides: 4, outline: false });
  }
  const feelers = [-1, 1].map((s) => {
    const a = k.joint(head, `feeler${s}`, s * 0.08, 0.09, 0.07);
    k.tube(a, [[0, 0, 0], [s * 0.06, 0.12, 0.03], [s * 0.13, 0.2, 0.12]], [0.022, 0.018, 0.016], CHITIN, { sides: 4, outline: false });
    k.gem(a, 0.045, 'butter', s * 0.13, 0.21, 0.125, { layer: 'glow' });
    return a;
  });
  // Six legs that stand and step, three and three.
  const legs = [-1, 1].flatMap((s) => [0.17, 0, -0.17].map((z, row) => {
    const frame = k.joint(k.pose, `hip${s}${row}`, s * 0.16, 0.2, z);
    const l = limb(k, frame, `leg${s}${row}`, [0, 0, 0], 0.13, 0.2);
    k.loft(l.top, [[-0.13, 0.06, 0.06], [0.02, 0.07, 0.07]], CHITIN, { sides: 4, outline: false, to: CHITIN_LIT });
    k.loft(l.mid, [[-0.2, 0.02, 0.02], [-0.05, 0.06, 0.06], [0.03, 0.05, 0.05]], CHITIN, { sides: 4, outline: false, to: CHITIN_LIT });
    return { frame, l, s, row };
  }));
  const g: Gait = { speed: paceOf('glint_beetle') * 1.15, stride: 0.26, duty: 0.52, lift: 0.07 };
  const DEATH = 0.95;
  return {
    height: 0.92, radius: 0.37, tell: 'cyan', deathS: DEATH, flinch: true,
    animate(p) {
      const w = anticipate(p.windup);
      const m = p.move;
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 3.4);
      const hop = Math.sin(span(p.windup, 0, 0.6) * Math.PI) * 0.18;
      k.pose.position.y += hop;
      body.position.y += breath * 0.01 + Math.abs(Math.sin(a)) * 0.025 * m - 0.02 * p.hurt;
      body.rotation.x = -0.2 * w - 0.06 * m + Math.sin(a * 2) * 0.03 * m;
      body.rotation.z = Math.sin(a) * 0.07 * m + Math.sin(p.hurt * 13) * 0.2 * p.hurt;
      legs.forEach(({ frame, l, s, row }, i) => {
        const step = stepAt(g, u + (i % 2 ? 0.5 : 0) + (s > 0 ? 0.5 : 0), m);
        const lean = row === 0 ? 0.5 : row === 2 ? -0.5 : 0;
        const far = 0.19 + 0.05 * w;
        stride(l, frame.position.x + s * Math.cos(lean) * far, step.y - 0.7 * hop * (row === 1 ? 1 : 0.6), frame.position.z + Math.sin(lean) * far + step.z);
      });
      sack.rotation.z = -Math.sin(a - 0.7) * 0.16 * m + Math.sin(p.t * 2) * 0.03;
      sack.position.y += 0.05 * w + Math.max(0, Math.sin(a * 2 - 0.8)) * 0.025 * m;
      sack.rotation.x = 0.1 * m;
      cases.forEach((c, i) => {
        const s = i ? 1 : -1;
        c.rotation.z = -s * (0.5 * w + 0.03 * Math.max(0, Math.sin(a * 2)) * m);
        c.rotation.y = s * 0.35 * w;
      });
      under.visible = w > 0.15;
      head.rotation.y = Math.sin(p.t * 0.9) * 0.3 * (1 - m) * (1 - w);
      head.rotation.x = Math.sin(p.t * 1.7) * 0.08 - 0.2 * w;
      feelers.forEach((f, i) => {
        f.rotation.x = Math.sin(p.t * 6 + i * 2) * 0.18 - 0.4 * w - 0.35 * m;
        f.rotation.z = (i ? -1 : 1) * -0.18 * w;
      });
      if (p.death > 0) {
        // Caught: it flips onto its back, rocks, the legs kick and fold; the sack flies off and lands beside it.
        const d = ease(p.death / 0.42);
        const rock = Math.sin(p.death * 24) * 0.25 * clamp01((p.death - 0.3) * 6) * (1 - p.death);
        k.pose.rotation.z = d * Math.PI + rock;
        k.pose.position.y += Math.sin(clamp01(p.death / 0.42) * Math.PI) * 0.35 + 0.56 * d;
        legs.forEach(({ l }, i) => {
          reach(l, lerp(-0.2, 0.05 + Math.sin(p.death * 40 + i * 2) * 0.06 * (1 - p.death), d), lerp(0.19, 0.12, d));
        });
        // Its floor is above it now: it hangs on the turned body.
        sack.position.x -= d * 0.42;
        sack.position.y -= d * 0.05;
        sack.rotation.z = lerp(sack.rotation.z, -Math.PI * 0.85 - rock, d);
      }
    },
  };
};
