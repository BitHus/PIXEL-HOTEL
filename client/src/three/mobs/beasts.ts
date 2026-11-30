// Tomb Ram (a low, long, rust-brown bull of a thing with huge curled horns and a stone brow), Wickling (a little walking candle),
// Mimic (closed it is the crypt's own wooden chest; awake: teeth, tongue, yellow eyes, stubby legs).
import type * as THREE from 'three';
import { anticipate, ease, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

/** Wind-up: head goes down, rump comes up, a front hoof paws backward again and again, the horn tips heat up. */
export const tombRam: MobBuilder = (k) => {
  const body = k.joint(k.pose, 'body', 0, 0.48, -0.04);
  k.box(body, 0.58, 0.44, 0.74, 'walnut', 0, 0.03, -0.05, { r: 0.18, soft: true });
  k.box(body, 0.66, 0.5, 0.42, 'oak', 0, 0.09, 0.14, { r: 0.19, soft: true });
  // Old grave stones grown into its back.
  k.box(body, 0.2, 0.2, 0.09, 'steel', 0.02, 0.39, 0.06, { r: 0.07, rot: [-0.2, 0.3, 0.08] });
  k.box(body, 0.16, 0.16, 0.08, 'slate', -0.07, 0.31, -0.22, { r: 0.06, rot: [-0.35, -0.4, -0.15] });
  k.box(body, 0.11, 0.13, 0.15, 'sand', 0, 0.13, -0.47, { rot: [-0.5, 0, 0] });
  const head = k.joint(body, 'head', 0, 0.2, 0.42);
  k.box(head, 0.38, 0.34, 0.34, 'clay', 0, -0.03, 0.08, { r: 0.12, soft: true });
  k.box(head, 0.27, 0.2, 0.17, 'sand', 0, -0.13, 0.25, { r: 0.075 });
  for (const s of [-1, 1]) k.box(head, 0.05, 0.05, 0.03, 'outline', s * 0.065, -0.11, 0.34, { outline: false });
  k.box(head, 0.4, 0.13, 0.22, 'silver', 0, 0.13, 0.14, { r: 0.05, rot: [0.18, 0, 0] });
  k.eyes(head, 0.03, 0.256, 0.11, 0.085, 'red', { tall: 0.65, angry: 0.35 });
  // Curled horns: up and out, back, down, and forward again to a point.
  for (const s of [-1, 1]) {
    const path: [number, number, number][] = [
      [s * 0.14, 0.17, 0.08], [s * 0.35, 0.28, 0.01], [s * 0.46, 0.18, -0.11], [s * 0.47, -0.03, -0.08], [s * 0.47, -0.1, 0.09], [s * 0.48, -0.01, 0.22],
    ];
    const thick = [0.17, 0.16, 0.14, 0.12, 0.095];
    for (let i = 0; i + 1 < path.length; i++) {
      // Each piece runs a little past its joints, so the curl reads as one solid horn.
      const a = path[i]!;
      const b = path[i + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const over = (thick[i]! * 0.28) / len;
      const ext = (from: typeof a, to: typeof a): [number, number, number] => [from[0] + (from[0] - to[0]) * over, from[1] + (from[1] - to[1]) * over, from[2] + (from[2] - to[2]) * over];
      k.bar(head, ext(a, b), ext(b, a), thick[i]!, 'cream', { r: 0.035 });
    }
    k.spike(head, 0.058, 0.17, 'white', s * 0.48, -0.01, 0.22, { rot: [0.85, 0, 0], sides: 4 });
  }
  const tips = k.joint(head, 'tips', 0, 0, 0);
  for (const s of [-1, 1]) k.gem(tips, 0.07, 'orange', s * 0.48, 0.11, 0.36, { layer: 'glow' });
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.21, 0.2], [0.21, 0.2], [-0.2, -0.28], [0.2, -0.28]] as const) {
    const leg = k.joint(k.pose, `leg${legs.length}`, x, 0.36, z);
    k.box(leg, 0.17, 0.3, 0.18, 'walnut', 0, -0.13, 0);
    k.box(leg, 0.19, 0.11, 0.2, 'dusk', 0, -0.305, 0.015, { r: 0.04 });
    legs.push(leg);
  }
  return {
    height: 1.05, radius: 0.55, tell: 'orange',
    animate(p) {
      const w = anticipate(p.windup);
      const run = Math.sin(p.t * 11) * p.move;
      legs.forEach((leg, i) => {
        leg.rotation.x = run * (i === 0 || i === 3 ? 0.65 : -0.65);
      });
      body.position.y += Math.sin(p.t * 2) * 0.012 + Math.abs(Math.cos(p.t * 11)) * 0.05 * p.move;
      head.rotation.x = Math.sin(p.t * 1.6) * 0.05 + 0.62 * w;
      head.position.y -= 0.14 * w;
      body.rotation.x = 0.2 * w;
      body.position.z -= 0.08 * w;
      body.position.x += tremble(p.windup, p.t);
      // Pawing: lift forward, drag back.
      const paw = (p.t * 3.2) % 1;
      const leg = legs[1]!;
      const on = span(p.windup, 0.05, 0.25);
      leg.rotation.x = lerp(leg.rotation.x, paw < 0.4 ? -0.95 * (paw / 0.4) : lerp(-0.95, 0.65, (paw - 0.4) / 0.6), on);
      leg.position.y += (paw < 0.4 ? Math.sin((paw / 0.4) * Math.PI) * 0.12 : 0) * on;
      tips.visible = p.windup > 0.35;
      // Dazed: sits back on its rump with the head hanging and rolling.
      if (p.dazed > 0) {
        body.rotation.x = lerp(body.rotation.x, -0.18, p.dazed);
        body.position.y -= 0.12 * p.dazed;
        head.rotation.x = lerp(head.rotation.x, 0.4, p.dazed);
        head.rotation.z = Math.sin(p.t * 5) * 0.28 * p.dazed;
        legs.forEach((l, i) => (l.rotation.z = (i % 2 ? 1 : -1) * 0.35 * p.dazed));
      }
      // Death: it rolls over onto its side.
      if (p.death > 0) {
        const d = ease(p.death / 0.6);
        k.pose.rotation.z = d * 1.45;
        k.pose.position.y += d * 0.3;
        k.pose.position.x += d * 0.3;
        head.rotation.x = lerp(head.rotation.x, 0.5, d);
        legs.forEach((l, i) => (l.rotation.x = lerp(l.rotation.x, i < 2 ? -0.6 : 0.6, d)));
        tips.visible = false;
      }
    },
  };
};

/** Wind-up: the flame grows huge and turns red-hot, the wax belly swells, the eyes go wide, it shakes. */
export const wickling: MobBuilder = (k) => {
  const wax = k.joint(k.pose, 'wax', 0, 0.12, 0);
  k.box(wax, 0.34, 0.46, 0.32, 'cream', 0, 0.23, 0, { r: 0.12, soft: true, taper: 0.9 });
  // Drips and a melted rim.
  k.box(wax, 0.37, 0.08, 0.35, 'white', 0, 0.45, 0, { r: 0.037 });
  for (const [x, y, z, h] of [[-0.12, 0.36, 0.155, 0.17], [0.13, 0.39, 0.14, 0.11], [0.175, 0.31, -0.02, 0.24], [-0.17, 0.38, -0.06, 0.13]] as const) {
    k.box(wax, 0.07, h, 0.07, 'white', x, y, z, { r: 0.033, outline: false });
  }
  k.box(wax, 0.44, 0.07, 0.42, 'gold', 0, 0.01, 0, { r: 0.03 });
  const face = k.joint(wax, 'face', 0, 0.23, 0.162);
  k.eyes(face, 0, 0, 0.075, 0.085, 'white', { tall: 1.25 });
  const mouth = k.joint(wax, 'mouth', 0, 0.1, 0.168);
  k.box(mouth, 0.09, 0.04, 0.025, 'outline', 0, 0, 0, { r: 0.015, outline: false });
  // The candle-holder handle is its curly tail.
  k.bar(wax, [-0.2, 0.02, -0.08], [-0.34, 0.11, -0.1], 0.05, 'gold');
  k.bar(wax, [-0.34, 0.11, -0.1], [-0.2, 0.2, -0.1], 0.05, 'gold');
  const wick = k.joint(wax, 'wick', 0, 0.49, 0);
  k.bar(wick, [0, 0, 0], [0.02, 0.09, 0], 0.035, 'ink', { outline: false });
  const fire = k.joint(wick, 'fire', 0.02, 0.09, 0);
  k.box(fire, 0.16, 0.15, 0.16, 'orange', 0, 0.07, 0, { layer: 'glow', r: 0.07, soft: true });
  k.spike(fire, 0.08, 0.18, 'orange', 0, 0.11, 0, { layer: 'glow', sides: 6 });
  k.box(fire, 0.09, 0.11, 0.17, 'gold', 0, 0.055, 0.004, { layer: 'glow', r: 0.04 });
  k.box(fire, 0.045, 0.055, 0.18, 'butter', 0, 0.04, 0.006, { layer: 'glow', r: 0.02 });
  const hot = k.joint(fire, 'hot', 0, 0, 0);
  for (const [x, y, rz] of [[-0.045, 0.09, 0.5], [0.045, 0.11, -0.5], [-0.015, 0.19, 0.15]] as const) k.spike(hot, 0.05, 0.12, 'red', x, y, 0, { rot: [0, 0, rz], layer: 'glow', sides: 4 });
  const legs = [-1, 1].map((s) => {
    const leg = k.joint(k.pose, `leg${s}`, s * 0.09, 0.14, 0);
    k.box(leg, 0.075, 0.11, 0.075, 'walnut', 0, -0.05, 0);
    k.box(leg, 0.12, 0.07, 0.17, 'outline', 0, -0.105, 0.035, { r: 0.03 });
    return leg;
  });
  return {
    height: 0.95, radius: 0.25, tell: 'red',
    animate(p) {
      const w = anticipate(p.windup);
      const step = Math.sin(p.t * 13) * p.move;
      legs.forEach((leg, i) => {
        leg.rotation.x = step * (i ? -0.8 : 0.8);
      });
      wax.rotation.z = step * 0.14 + Math.sin(p.t * 2.5) * 0.04;
      wax.position.y += Math.abs(Math.cos(p.t * 13)) * 0.05 * p.move;
      const flick = Math.sin(p.t * 19) * 0.1 + Math.sin(p.t * 31) * 0.06;
      const grow = 1 + span(p.windup, 0, 1) * 1.55;
      fire.scale.set(grow * (1 - flick * 0.5), grow * (1 + flick), grow);
      fire.rotation.z = Math.sin(p.t * 7) * 0.14 - step * 0.2;
      hot.visible = p.windup > 0.4;
      const pulse = 1 + span(p.windup, 0.4, 1) * (0.14 + Math.max(0, Math.sin(p.t * 26)) * 0.09);
      wax.scale.set(pulse * (1 + 0.14 * w), 1 + 0.04 * w, pulse * (1 + 0.14 * w));
      wax.position.x += tremble(p.windup, p.t, 0.035);
      face.scale.set(1 + 0.18 * w, 1 + 0.25 * w, 1);
      mouth.scale.set(1 + 0.3 * w, 1 + 2.2 * w, 1);
      // Death (snuffed): the flame dies, the wax slumps into a puddle.
      if (p.death > 0) {
        const d = ease(p.death / 0.65);
        fire.scale.multiplyScalar(Math.max(0.001, 1 - ease(p.death / 0.25)));
        wax.position.y -= 0.11 * d;
        wax.scale.set(1 + d * 0.8, 1 - d * 0.78, 1 + d * 0.8);
        legs.forEach((l, i) => (l.rotation.z = (i ? 1 : -1) * d * 1.5));
      }
    },
  };
};

/**
 * hidden 1 = a closed chest, the same shape and colours as the crypt's wooden chest (cryptModels buildChest). twitch lifts the lid
 * a crack (and shows a sliver of teeth and one eye). Wind-up: rears back, the jaw gapes wide and the tongue curls out.
 */
export const mimic: MobBuilder = (k) => {
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.24, 0.14], [0.24, 0.14], [-0.24, -0.14], [0.24, -0.14]] as const) {
    const leg = k.joint(k.pose, `leg${legs.length}`, x, 0.2, z);
    k.box(leg, 0.12, 0.16, 0.12, 'walnut', Math.sign(x) * 0.03, -0.07, 0);
    k.box(leg, 0.16, 0.08, 0.18, 'sand', Math.sign(x) * 0.05, -0.16, 0.03, { r: 0.03 });
    legs.push(leg);
  }
  const base = k.joint(k.pose, 'base', 0, 0, 0);
  k.box(base, 0.62, 0.36, 0.42, 'oak', 0, 0.18, 0, { r: 0.035 });
  for (const s of [-1, 1]) k.box(base, 0.06, 0.37, 0.44, 'dusk', s * 0.22, 0.185, 0, { r: 0.012, outline: false });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.box(base, 0.05, 0.37, 0.05, 'gold', x * 0.3, 0.185, z * 0.2, { r: 0.012, outline: false });
  k.box(base, 0.64, 0.035, 0.44, 'gold', 0, 0.345, 0, { r: 0.012, outline: false });
  // The mouth: dark red inside, a row of teeth, the tongue (inside the box while closed).
  const gums = k.joint(base, 'gums', 0, 0.36, 0);
  k.box(gums, 0.56, 0.03, 0.36, 'crimson', 0, 0.006, 0, { r: 0.012, outline: false });
  for (let i = 0; i < 6; i++) k.spike(gums, 0.045, i === 0 || i === 5 ? 0.17 : 0.11, 'white', -0.24 + i * 0.096, 0.01, 0.15, { sides: 4, outline: false });
  for (const s of [-1, 1]) k.spike(gums, 0.04, 0.1, 'cream', s * 0.255, 0.01, 0.02, { sides: 4, outline: false });
  const tongue = k.joint(gums, 'tongue', 0, 0.03, 0.02);
  k.box(tongue, 0.2, 0.06, 0.32, 'rose', 0, 0, 0.1, { r: 0.028 });
  const tip = k.joint(tongue, 'tip', 0, 0, 0.25);
  k.box(tip, 0.17, 0.055, 0.22, 'rose', 0, 0, 0.09, { r: 0.026 });
  k.box(tip, 0.03, 0.012, 0.2, 'crimson', 0, 0.032, 0.08, { outline: false });
  const lid = k.joint(base, 'lid', 0, 0.36, -0.21);
  k.box(lid, 0.64, 0.17, 0.44, 'oak', 0, 0.085, 0.21, { r: 0.065, soft: true });
  for (const s of [-1, 1]) k.box(lid, 0.06, 0.18, 0.455, 'dusk', s * 0.22, 0.087, 0.21, { r: 0.02, outline: false });
  k.box(lid, 0.66, 0.035, 0.46, 'gold', 0, 0.135, 0.21, { r: 0.012, outline: false });
  k.box(lid, 0.12, 0.14, 0.05, 'gold', 0, 0.02, 0.44, { r: 0.015, outline: false });
  const fangs = k.joint(lid, 'fangs', 0, 0, 0);
  k.box(fangs, 0.56, 0.02, 0.36, 'crimson', 0, 0.002, 0.2, { r: 0.008, outline: false });
  for (let i = 0; i < 5; i++) k.spike(fangs, 0.045, i === 1 || i === 3 ? 0.17 : 0.1, 'white', -0.19 + i * 0.096, 0.005, 0.37, { rot: [Math.PI, 0, 0], sides: 4, outline: false });
  const eyes = k.joint(lid, 'eyes', 0, 0.16, 0.37);
  for (const s of [-1, 1]) {
    k.box(eyes, 0.15, 0.13, 0.11, 'walnut', s * 0.15, 0.05, 0, { r: 0.05 });
    k.box(eyes, 0.095, 0.085, 0.03, 'butter', s * 0.15, 0.06, 0.056, { layer: 'glow', r: 0.03 });
    k.box(eyes, 0.028, 0.08, 0.012, 'ink', s * 0.14, 0.06, 0.076, { layer: 'glow', r: 0.008 });
  }
  return {
    height: 1.0, radius: 0.42, tell: 'red',
    animate(p) {
      const awake = 1 - ease(p.hidden);
      const w = anticipate(p.windup) * awake;
      const chomp = (Math.max(0, Math.sin(p.t * 3.1)) * 0.2 + Math.sin(p.t * 12) * 0.14 * p.move) * awake;
      const twitch = p.twitch * (1 - awake);
      lid.rotation.x = -((0.52 + chomp) * awake + 0.95 * w + 0.2 * twitch);
      base.position.y += 0.17 * awake;
      const step = Math.sin(p.t * 12) * p.move;
      legs.forEach((leg, i) => {
        leg.rotation.x = step * (i === 0 || i === 3 ? 0.6 : -0.6);
        leg.scale.setScalar(Math.max(0.001, awake));
        leg.position.y -= 0.12 * (1 - awake);
      });
      gums.visible = awake > 0.05 || twitch > 0.2;
      tongue.visible = awake > 0.3;
      fangs.visible = gums.visible;
      eyes.visible = awake > 0.3 || twitch > 0.35;
      eyes.scale.setScalar(awake > 0.3 ? 1 : 0.7);
      eyes.position.y -= 0.07 * (1 - awake);
      tongue.rotation.x = 0.12 + Math.sin(p.t * 4) * 0.1 - 0.4 * w;
      tip.rotation.x = 0.45 + Math.sin(p.t * 4 + 1) * 0.2 - 1.1 * w;
      tongue.position.z += 0.03 * w;
      base.rotation.x = -0.28 * w + Math.sin(p.t * 6) * 0.03 * p.move;
      base.position.y += 0.08 * w + Math.abs(Math.sin(p.t * 6)) * 0.05 * p.move;
      base.position.x += tremble(p.windup, p.t) * awake;
      // Death: the legs give way, the lid flops fully open, the tongue lolls out.
      if (p.death > 0) {
        const d = ease(p.death / 0.6);
        base.position.y = lerp(base.position.y, 0, d);
        base.rotation.z = d * 0.2;
        lid.rotation.x = lerp(lid.rotation.x, -2.05, d);
        tongue.rotation.x = lerp(tongue.rotation.x, 0.15, d);
        tip.rotation.x = lerp(tip.rotation.x, 1.35, d);
        legs.forEach((l, i) => (l.rotation.z = (i % 2 ? 1 : -1) * d * 1.45));
      }
    },
  };
};
