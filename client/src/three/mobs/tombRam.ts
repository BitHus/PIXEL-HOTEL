// MOBS 22 DEC, TOMB RAM (original): a barrow beast. Huge shoulders under a pale mane, a bare bone face, two great curled horns and an old
// grave slab chained across its back. Walk = a rolling, heavy trot; wind-up = the head goes down, it paws, the horn tips heat; blow = the
// butt; dazed = it sits down; death = it rolls over.
import type * as THREE from 'three';
import { anticipate, ease, lash, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

export const tombRam: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'body', 0, 0.5, -0.04);
  k.lump(body, 0.56, 0.5, 0.66, 'ink', 0, 0.0, -0.24, { n: 2.5, seg: [9, 6], to: 'walnut' });
  k.lump(body, 0.76, 0.66, 0.6, 'outline', 0, 0.08, 0.12, { n: 2.5, seg: [10, 7], to: 'walnut' });
  // The mane: a ragged pale collar.
  for (let i = 0; i < 8; i++) {
    const a = -2.35 + (i / 7) * 4.7;
    k.tube(body, [[Math.sin(a) * 0.27, 0.1 + Math.cos(a) * 0.25, 0.32], [Math.sin(a) * 0.42, 0.09 + Math.cos(a) * 0.39, 0.25 - (i % 2) * 0.05], [Math.sin(a) * 0.47, 0.03 + Math.cos(a) * 0.4, 0.12]], [0.1, 0.09, 0.015], 'outline', { sides: 4, to: 'clay', outline: false });
  }
  // The slab: chained on, mossy, with its cross.
  const slab = k.joint(body, 'slab', 0, 0.4, -0.16);
  k.box(slab, 0.42, 0.1, 0.54, 'dusk', 0, 0, 0, { r: 0.025, to: 'steel' });
  k.box(slab, 0.06, 0.02, 0.36, 'night', 0, 0.052, 0, { r: 0, outline: false });
  k.box(slab, 0.22, 0.02, 0.06, 'night', 0, 0.052, 0.08, { r: 0, outline: false });
  k.lump(slab, 0.2, 0.07, 0.18, 'forest', 0.13, 0.05, -0.18, { seg: [7, 4], to: 'lime', outline: false });
  for (const s of [-1, 1]) k.tube(body, [[s * 0.2, 0.43, -0.1], [s * 0.31, 0.24, -0.12], [s * 0.3, 0.0, -0.14]], [0.03, 0.03, 0.03], 'dusk', { sides: 4, to: 'steel', outline: false });
  k.tube(body, [[0, 0.1, -0.54], [0, 0.0, -0.66], [0, -0.14, -0.66]], [0.05, 0.07, 0.015], 'cream', { sides: 5, outline: false });
  const head = k.joint(body, 'head', 0, 0.12, 0.42);
  k.lump(head, 0.38, 0.38, 0.36, 'sand', 0, 0.02, 0.06, { n: 2.7, seg: [8, 5], to: 'white' });
  k.lump(head, 0.25, 0.23, 0.3, 'sand', 0, -0.12, 0.23, { n: 2.8, seg: [8, 5], outline: false, to: 'cream' });
  for (const s of [-1, 1]) {
    k.lump(head, 0.12, 0.11, 0.06, 'outline', s * 0.115, 0.03, 0.215, { seg: [7, 4], outline: false });
    k.lump(head, 0.075, 0.055, 0.05, 'red', s * 0.11, 0.025, 0.24, { layer: 'glow', seg: [6, 4], rot: [0, 0, s * 0.4], lid: 0.025 });
    k.lump(head, 0.05, 0.06, 0.03, 'outline', s * 0.05, -0.11, 0.375, { seg: [5, 3], outline: false });
    k.tube(head, [[s * 0.15, -0.02, 0], [s * 0.27, -0.08, 0.04]], [0.05, 0.015], 'clay', { sides: 5, outline: false });
  }
  k.box(head, 0.12, 0.03, 0.04, 'outline', 0, -0.2, 0.35, { r: 0, outline: false });
  const tips = k.joint(head, 'tips');
  for (const s of [-1, 1]) {
    // One and a quarter turn: up and out, back, down, forward.
    const at = (a: number): [number, number, number] => [s * (0.2 + a * 0.045), 0.05 + Math.sin(a + 0.9) * (0.25 - a * 0.018), Math.cos(a + 0.9) * (0.23 - a * 0.016) - 0.04];
    const pts = [0, 0.9, 1.8, 2.7, 3.6, 4.4, 5.2].map(at);
    k.tube(head, [[s * 0.1, 0.14, 0.05], ...pts], [0.1, 0.12, 0.115, 0.105, 0.09, 0.07, 0.045, 0.014], 'tan', { sides: 6, to: 'white' });
    k.lump(tips, 0.1, 0.1, 0.1, 'orange', ...pts[6]!, { layer: 'glow', seg: [5, 3], outline: false });
  }
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.25, 0.18], [0.25, 0.18], [-0.19, -0.34], [0.19, -0.34]] as const) {
    const leg = k.joint(k.pose, `leg${legs.length}`, x, 0.36, z);
    k.tube(leg, [[0, 0.06, 0], [0, -0.12, 0], [0, -0.24, 0.01]], [z > 0 ? 0.13 : 0.11, 0.085, 0.075], 'outline', { outline: false, to: 'walnut' });
    k.lump(leg, 0.19, 0.15, 0.22, 'ink', 0, -0.285, 0.03, { n: 3, seg: [6, 4], outline: false, to: 'dusk' });
    legs.push(leg);
  }
  return {
    height: 1.12, radius: 0.56, tell: 'orange', deathS: 0.85, flinch: true,
    animate(p) {
      const w = anticipate(p.windup) * (1 - lash(p.strike));
      const hit = lash(p.strike);
      const a = p.t * 9.5;
      legs.forEach((leg, i) => {
        const far = i === 0 || i === 3 ? 0 : Math.PI;
        leg.rotation.x = Math.sin(a + far) * 0.7 * p.move;
        leg.position.y += Math.max(0, Math.cos(a + far)) * 0.09 * p.move;
      });
      body.position.y += Math.sin(p.t * 1.9) * 0.014 + Math.abs(Math.sin(a)) * 0.05 * p.move;
      body.rotation.z = Math.sin(a) * 0.07 * p.move;
      body.rotation.x = Math.sin(a * 2) * 0.05 * p.move + 0.24 * w - 0.1 * hit;
      slab.rotation.z = Math.sin(a + 0.6) * 0.05 * p.move;
      head.rotation.x = Math.sin(p.t * 1.5) * 0.06 + 0.12 * p.move + 0.7 * w - 0.75 * hit - 0.3 * p.hurt;
      head.rotation.z = Math.sin(p.t * 0.9) * 0.07 * (1 - w) + Math.sin(p.hurt * 10) * 0.25 * p.hurt;
      head.position.y -= 0.12 * w;
      body.position.z += -0.12 * w + 0.24 * hit;
      body.position.x += tremble(p.windup, p.t);
      const paw = (p.t * 3.2) % 1;
      const leg = legs[1]!;
      const on = span(p.windup, 0.05, 0.25);
      leg.rotation.x = lerp(leg.rotation.x, paw < 0.4 ? -0.95 * (paw / 0.4) : lerp(-0.95, 0.65, (paw - 0.4) / 0.6), on);
      leg.position.y += (paw < 0.4 ? Math.sin((paw / 0.4) * Math.PI) * 0.12 : 0) * on;
      tips.visible = p.windup > 0.35;
      if (p.dazed > 0) {
        body.rotation.x = lerp(body.rotation.x, -0.26, p.dazed);
        body.position.y -= 0.13 * p.dazed;
        head.rotation.x = lerp(head.rotation.x, 0.45, p.dazed);
        head.rotation.z = Math.sin(p.t * 5) * 0.32 * p.dazed;
        legs.forEach((l, i) => (l.rotation.z = (i % 2 ? 1 : -1) * 0.35 * p.dazed));
      }
      if (p.death > 0) {
        const d = ease(p.death / 0.5);
        const thud = Math.sin(clampHalf(p.death)) * 0.04;
        k.pose.rotation.z = d * 1.5;
        k.pose.position.y += d * 0.34 + thud;
        k.pose.position.x += d * 0.3;
        head.rotation.x = lerp(head.rotation.x, 0.5, d);
        legs.forEach((l, i) => (l.rotation.x = lerp(l.rotation.x, (i < 2 ? -0.7 : 0.7) + Math.sin(p.death * 22) * 0.15 * (1 - d), d)));
        tips.visible = false;
      }
    },
  };
};

/** The bounce after it hits the floor: one half wave between 0.5 and 0.7 of the death. */
const clampHalf = (d: number): number => (d < 0.5 || d > 0.7 ? 0 : ((d - 0.5) / 0.2) * Math.PI);
