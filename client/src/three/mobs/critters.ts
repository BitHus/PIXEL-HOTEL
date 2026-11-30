// The mine critters that are not slimes or bats: Pebble Mite (a rock with an ore glint; awake it stands on six legs with pincers),
// Rock Worm (fat pink-brown rings with a toothed maw, out of a ring of broken stone; under ground only cracks show),
// Glint Beetle (a small, fast, shiny blue beetle carrying a sack of gems on its back: harmless, run after it).
import type * as THREE from 'three';
import { anticipate, ease, fall, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

const MITE_SCALE = 1.12;
const BEETLE_SCALE = 1.15;

/** hidden 1 = a lump of ore rock on the floor. Wind-up: the rattle: it rears up, pincers wide, the shell stones jump. */
export const pebbleMite: MobBuilder = (k) => {
  const shell = k.joint(k.pose, 'shell', 0, 0.25, -0.03);
  k.box(shell, 0.54, 0.31, 0.48, 'steel', 0, 0.05, 0, { r: 0.12, soft: true, taper: 0.74 });
  const stones = k.joint(shell, 'stones', 0, 0.18, 0);
  k.box(stones, 0.24, 0.16, 0.22, 'silver', -0.11, 0.04, -0.04, { r: 0.06, rot: [0.15, 0.5, 0.2] });
  k.box(stones, 0.18, 0.13, 0.18, 'slate', 0.14, 0.03, 0.05, { r: 0.05, rot: [-0.1, 0.2, -0.3] });
  // THE GLINT: the same gold the player digs for.
  k.spike(stones, 0.065, 0.2, 'gold', 0.07, 0.04, -0.07, { rot: [-0.2, 0, -0.3], sides: 4 });
  k.gem(stones, 0.06, 'butter', 0.13, 0.12, 0.09, { layer: 'glow' });
  k.gem(stones, 0.04, 'butter', -0.15, 0.13, 0.07, { layer: 'glow' });
  const head = k.joint(k.pose, 'head', 0, 0.19, 0.24);
  k.box(head, 0.32, 0.19, 0.18, 'walnut', 0, 0, 0.02, { r: 0.075 });
  k.eyes(head, 0.035, 0.118, 0.075, 0.07, 'orange', { angry: 0.3 });
  const claws = [-1, 1].map((s) => {
    const c = k.joint(head, `claw${s}`, s * 0.13, -0.04, 0.07);
    k.bar(c, [0, 0, 0], [s * 0.13, 0, 0.12], 0.07, 'clay');
    k.bar(c, [s * 0.13, 0, 0.12], [s * 0.04, 0, 0.26], 0.065, 'sand');
    k.spike(c, 0.035, 0.1, 'cream', s * 0.04, 0, 0.26, { rot: [Math.PI / 2, 0, s * 0.8], sides: 4, outline: false });
    return c;
  });
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1])
    for (const [i, z] of [0.14, -0.04, -0.21].entries()) {
      const leg = k.joint(k.pose, `leg${s}${i}`, s * 0.22, 0.22, z);
      k.bar(leg, [0, 0, 0], [s * 0.18, 0.04, (1 - i) * 0.04], 0.065, 'walnut');
      k.bar(leg, [s * 0.18, 0.04, (1 - i) * 0.04], [s * 0.25, -0.2, (1 - i) * 0.07], 0.055, 'clay');
      legs.push(leg);
    }
  k.pose.scale.setScalar(MITE_SCALE);
  return {
    height: 0.76, radius: 0.45, tell: 'orange',
    animate(p) {
      const hide = ease(p.hidden);
      const w = anticipate(p.windup) * (1 - hide);
      const scuttle = p.t * 18;
      legs.forEach((leg, i) => {
        const s = i < 3 ? -1 : 1;
        leg.rotation.y = Math.sin(scuttle + i * 2.1) * 0.45 * p.move;
        leg.rotation.z = s * Math.max(0, Math.cos(scuttle + i * 2.1)) * 0.3 * p.move;
        leg.scale.setScalar(Math.max(0.001, 1 - hide));
      });
      shell.position.y += Math.sin(p.t * 3) * 0.012 * (1 - hide) - 0.14 * hide;
      head.position.z -= 0.2 * hide;
      head.position.y -= 0.06 * hide;
      head.scale.setScalar(Math.max(0.001, 1 - hide));
      claws.forEach((c, i) => {
        const s = i ? 1 : -1;
        c.rotation.y = s * (Math.max(0, Math.sin(p.t * 5)) * 0.18 + 0.75 * w);
        c.rotation.x = -0.65 * w;
      });
      // The rear-up and the rattle.
      shell.rotation.x = -0.38 * w;
      shell.position.y += 0.1 * w;
      head.position.y += 0.2 * w;
      head.rotation.x = -0.35 * w;
      k.pose.position.x += Math.sin(p.t * 47) * 0.035 * span(p.windup, 0, 0.35);
      stones.position.y += Math.abs(Math.sin(p.t * 31)) * 0.05 * w;
      stones.rotation.y = Math.sin(p.t * 37) * 0.12 * w;
      // Death: flips onto its back and the stones spill off.
      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        shell.rotation.z = d * 2.7;
        shell.position.y += Math.sin(Math.min(1, p.death / 0.5) * Math.PI) * 0.25 - 0.08 * d;
        fall(head, p.death, { y: 0.08, z: 0.36, rz: 0.5 });
        legs.forEach((leg, i) => {
          leg.rotation.z = (i < 3 ? -1 : 1) * d * 0.9;
        });
        stones.position.x += d * 0.36;
        stones.position.y -= d * 0.16;
      }
    },
  };
};

const SEGMENTS = 5;
/** The resting S curve, ring by ring (each adds to the one below). */
const BEND = [-0.32, -0.14, 0.14, 0.3, 0.36] as const;

/** hidden 1 = under the floor: cracks only. Coming out: hidden goes to 0. Wind-up: rears back high, the maw opens wide. */
export const rockWorm: MobBuilder = (k) => {
  const cracks = k.joint(k.root, 'cracks', 0, 0.012, 0);
  const lines: [number, number, number, number][] = [
    [0, 0, 0.42, 0.14], [0.42, 0.14, 0.6, 0.06], [0, 0, -0.18, 0.44], [-0.18, 0.44, -0.08, 0.6], [0, 0, -0.45, -0.18], [-0.45, -0.18, -0.6, -0.14], [0, 0, 0.18, -0.42], [0.22, 0.07, 0.3, 0.34],
  ];
  for (const [ax, az, bx, bz] of lines) k.bar(cracks, [ax, 0, az], [bx, 0, bz], 0.045, 'ink', { r: 0, outline: false });
  const glints = k.joint(cracks, 'glints', 0, 0, 0);
  for (const [x, z] of [[0.2, 0.07], [-0.1, 0.22], [-0.22, -0.09]] as const) k.box(glints, 0.1, 0.02, 0.05, 'orange', x, 0.025, z, { layer: 'glow', r: 0 });
  const rubble = k.joint(k.root, 'rubble', 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = 0.11 + ((i * 7) % 4) * 0.022;
    k.box(rubble, s * 1.35, s, s, i % 3 ? 'slate' : 'steel', Math.cos(a) * 0.37, s * 0.34, Math.sin(a) * 0.37, { rot: [0.3, -a, 0.35] });
  }
  // The body: a chain of rings, each the child of the one below, so a small bend makes a smooth curve.
  const rings: THREE.Group[] = [];
  let parent: THREE.Group = k.pose;
  for (let i = 0; i < SEGMENTS; i++) {
    const seg = k.joint(parent, `seg${i}`, 0, i === 0 ? 0.05 : 0.185, 0);
    const wide = 0.43 - i * 0.022;
    k.box(seg, wide, 0.17, wide, i % 2 ? 'tan' : 'rose', 0, 0.09, 0, { r: 0.08, soft: i % 2 === 1 });
    k.box(seg, wide * 0.86, 0.055, wide * 0.86, 'walnut', 0, 0.185, 0, { r: 0.025, outline: false });
    if (i > 0 && i < 4) k.spike(seg, 0.055, 0.13, 'silver', 0, 0.09, -wide * 0.45, { rot: [-1.25, 0, 0], sides: 4 });
    rings.push(seg);
    parent = seg;
  }
  const head = k.joint(parent, 'head', 0, 0.19, 0);
  k.box(head, 0.42, 0.3, 0.38, 'rose', 0, 0.13, 0.01, { r: 0.13, soft: true });
  for (const [x, z, h] of [[-0.12, -0.02, 0.17], [0.11, -0.07, 0.22], [0.01, -0.16, 0.14]] as const) k.spike(head, 0.085, h, 'silver', x, 0.25, z, { rot: [-0.45, 0, -x], sides: 4 });
  const maw = k.joint(head, 'maw', 0, 0.12, 0.2);
  k.box(maw, 0.33, 0.25, 0.04, 'crimson', 0, 0, 0, { r: 0.09, outline: false });
  k.box(maw, 0.18, 0.12, 0.03, 'ink', 0, 0, 0.02, { r: 0.05, outline: false });
  // Four tooth jaws around the maw: they spread in the wind-up.
  const jaws = ([[0, 1], [0, -1], [-1, 0], [1, 0]] as const).map(([x, y]) => {
    const j = k.joint(maw, `jaw${x}${y}`, x * 0.17, y * 0.13, 0.01);
    k.spike(j, 0.065, 0.18, 'cream', 0, 0, 0, { rot: [Math.atan2(1, -y * 0.5), 0, x * 0.45], sides: 4 });
    return { j, x, y };
  });
  for (const s of [-1, 1]) k.box(head, 0.06, 0.05, 0.02, 'ink', s * 0.13, 0.265, 0.2, { r: 0.015, outline: false });
  return {
    height: 1.4, radius: 0.46, tell: 'orange',
    animate(p) {
      const out = 1 - ease(p.hidden);
      const w = anticipate(p.windup) * out;
      rings.forEach((r, i) => {
        r.rotation.x = Math.sin(p.t * 2.4 - i * 0.7) * 0.06 + BEND[i]! - w * (i < 3 ? 0.17 : -0.12);
        r.rotation.z = Math.sin(p.t * 1.7 - i * 0.8) * 0.07 + Math.sin(p.t * 9 - i * 1.3) * 0.16 * p.move;
        r.position.x += tremble(p.windup, p.t + i * 0.2, 0.012);
      });
      head.rotation.x = 0.1 + Math.sin(p.t * 2.4 - 3.5) * 0.08 + 0.12 * w;
      maw.scale.setScalar(1 + 0.35 * w);
      maw.position.z += 0.02 * w;
      const nibble = Math.max(0, Math.sin(p.t * 4.5)) * 0.12;
      jaws.forEach(({ j, x, y }) => {
        j.position.x += x * 0.07 * w;
        j.position.y += y * 0.07 * w;
        j.rotation.x = -y * (nibble + 0.55 * w);
        j.rotation.y = x * (nibble + 0.55 * w);
      });
      // Rising out of the floor.
      k.pose.position.y -= (1 - out) * 1.45;
      k.pose.visible = out > 0.03;
      const under = 1 - out;
      cracks.visible = true;
      cracks.scale.setScalar(0.75 + 0.35 * under + Math.sin(p.t * 9) * 0.03 * under);
      // Under ground, the wind-up is the "here it comes" tell: the cracks glow and the stones hop.
      glints.visible = under > 0.5 && p.windup > 0.1;
      const pop = under * span(p.windup, 0, 0.7);
      rubble.scale.set(1, 1, 1).multiplyScalar(lerp(1, 0.72, under * (1 - pop)));
      rubble.position.y = Math.abs(Math.sin(p.t * 23)) * 0.07 * pop;
      // Death: it goes limp and topples forward.
      if (p.death > 0) {
        const d = ease(p.death / 0.65);
        rings.forEach((r, i) => {
          r.rotation.x = lerp(r.rotation.x, i === 0 ? 0.5 : 0.34, d);
          r.rotation.z *= 1 - d;
          r.scale.y = 1 - d * 0.18;
        });
        head.rotation.x = lerp(head.rotation.x, 0.3, d);
      }
    },
  };
};

/** Harmless. Wind-up = startled, about to bolt: the wing cases pop open, the antennae shoot up, it hops. */
export const glintBeetle: MobBuilder = (k) => {
  const body = k.joint(k.pose, 'body', 0, 0.2, 0);
  k.box(body, 0.36, 0.1, 0.46, 'night', 0, -0.02, -0.02, { r: 0.045 });
  const cases = [-1, 1].map((s) => {
    const c = k.joint(body, `case${s}`, 0, 0.08, 0.12);
    k.box(c, 0.22, 0.22, 0.46, 'sky', s * 0.112, 0, -0.2, { r: 0.1, soft: true });
    k.box(c, 0.06, 0.015, 0.2, 'cyan', s * 0.1, 0.112, -0.2, { layer: 'glow', r: 0 });
    k.box(c, 0.06, 0.015, 0.06, 'white', s * 0.1, 0.113, -0.03, { layer: 'glow', r: 0 });
    return c;
  });
  const under = k.joint(body, 'under', 0, 0.09, -0.08);
  k.box(under, 0.2, 0.05, 0.32, 'butter', 0, 0, 0, { layer: 'glow', r: 0.02 });
  // The loot: a tied sack with gems and coins spilling out.
  const sack = k.joint(body, 'sack', 0, 0.19, -0.12);
  k.box(sack, 0.25, 0.2, 0.22, 'sand', 0, 0.08, 0, { r: 0.09, soft: true });
  k.box(sack, 0.14, 0.04, 0.13, 'crimson', 0, 0.185, 0, { outline: false });
  k.gem(sack, 0.095, 'cyan', -0.04, 0.26, 0.01, { layer: 'glow' });
  k.gem(sack, 0.065, 'magenta', 0.07, 0.24, -0.03, { layer: 'glow' });
  k.box(sack, 0.1, 0.1, 0.03, 'gold', 0.05, 0.23, 0.07, { r: 0.035, rot: [-0.3, 0.2, 0.3] });
  const head = k.joint(body, 'head', 0, 0.02, 0.24);
  k.box(head, 0.27, 0.2, 0.18, 'navy', 0, 0.01, 0.03, { r: 0.08 });
  k.eyes(head, 0.035, 0.128, 0.075, 0.095, 'white', { tall: 1.15 });
  const feelers = [-1, 1].map((s) => {
    const a = k.joint(head, `feeler${s}`, s * 0.08, 0.09, 0.07);
    k.bar(a, [0, 0, 0], [s * 0.1, 0.19, 0.08], 0.032, 'night', { outline: false });
    k.gem(a, 0.05, 'butter', s * 0.1, 0.2, 0.085, { layer: 'glow' });
    return a;
  });
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1])
    for (const [i, z] of [0.13, -0.04, -0.2].entries()) {
      const leg = k.joint(k.pose, `leg${s}${i}`, s * 0.15, 0.17, z);
      k.bar(leg, [0, 0, 0], [s * 0.15, 0.01, (1 - i) * 0.05], 0.055, 'night');
      k.bar(leg, [s * 0.15, 0.01, (1 - i) * 0.05], [s * 0.19, -0.155, (1 - i) * 0.08], 0.045, 'navy');
      legs.push(leg);
    }
  k.pose.scale.setScalar(BEETLE_SCALE);
  return {
    height: 0.92, radius: 0.37, tell: 'cyan',
    animate(p) {
      const w = anticipate(p.windup);
      const scuttle = p.t * 24;
      legs.forEach((leg, i) => {
        leg.rotation.y = Math.sin(scuttle + i * 2.1) * 0.55 * p.move;
        leg.rotation.z = (i < 3 ? -1 : 1) * Math.max(0, Math.cos(scuttle + i * 2.1)) * 0.35 * p.move;
      });
      body.position.y += Math.sin(p.t * 3.4) * 0.012 + Math.abs(Math.sin(scuttle * 0.5)) * 0.03 * p.move;
      sack.rotation.z = Math.sin(p.t * 12) * 0.14 * p.move + Math.sin(p.t * 2) * 0.03;
      const hop = Math.sin(span(p.windup, 0, 0.6) * Math.PI) * 0.18;
      k.pose.position.y += hop;
      body.rotation.x = -0.2 * w;
      cases.forEach((c, i) => {
        const s = i ? 1 : -1;
        c.rotation.z = -s * 0.55 * w;
        c.rotation.y = s * 0.35 * w;
      });
      sack.position.y += 0.07 * w;
      under.visible = w > 0.15;
      feelers.forEach((a, i) => {
        a.rotation.x = Math.sin(p.t * 6 + i * 2) * 0.18 - 0.4 * w;
        a.rotation.z = (i ? -1 : 1) * -0.18 * w;
      });
      // Death (caught): rolls on its back; the sack drops off and tips over.
      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        body.rotation.z = d * 2.9;
        body.position.y += Math.sin(Math.min(1, p.death / 0.5) * Math.PI) * 0.28 + 0.05 * d;
        // The sack hangs on the rolling body: it slides off to the side.
        sack.position.x -= d * 0.34;
        sack.rotation.z = lerp(sack.rotation.z, -2.2, d);
        legs.forEach((leg, i) => (leg.rotation.z = (i < 3 ? -1 : 1) * d * 1.1));
      }
    },
  };
};
