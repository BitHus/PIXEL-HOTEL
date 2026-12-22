// MOBS 22 DEC, WICKLING (original): a fat little candle that got up. A slumped wax body with drips, a brass saucer for a skirt with the
// ring as a tail, two small candles on its shoulders and one worried face. Walk = a quick waddle with the flame streaming back; wind-up =
// the flame roars, the wax swells and shakes; blow = it pops; death = snuffed, a puddle of wax and a thread of smoke.
import { anticipate, ease, lash, lerp, span, tremble, type MobBuilder } from './mobKit.ts';
import type * as THREE from 'three';
import type { MobKit } from './mobKit.ts';

function flame(k: MobKit, j: THREE.Group, s: number): void {
  k.turn(j, [[0.03 * s, 0], [0.095 * s, 0.05 * s], [0.1 * s, 0.11 * s], [0.06 * s, 0.21 * s], [0.0, 0.34 * s]], 'orange', 0, 0, 0, { layer: 'glow', sides: 7 });
  k.turn(j, [[0.02 * s, 0.01], [0.06 * s, 0.05 * s], [0.055 * s, 0.1 * s], [0, 0.2 * s]], 'gold', 0, 0, 0.05 * s, { layer: 'glow', sides: 6 });
  k.lump(j, 0.06 * s, 0.09 * s, 0.05 * s, 'butter', 0, 0.06 * s, 0.09 * s, { layer: 'glow', seg: [5, 4] });
}

export const wickling: MobBuilder = (k) => {
  k.grade = true;
  const wax = k.joint(k.pose, 'wax', 0, 0.19, 0);
  k.turn(wax, [[0.16, 0], [0.25, 0.03], [0.25, 0.14], [0.21, 0.3], [0.205, 0.46], [0.225, 0.52], [0.16, 0.57], [0, 0.55]], 'sand', 0, 0, 0, { sides: 12, to: 'white' });
  // Drips over the rim, thick at the end.
  for (const [a, h] of [[0.75, 0.2], [2.0, 0.28], [3.3, 0.17], [4.5, 0.3], [5.45, 0.14]] as const) {
    const [x, z] = [Math.sin(a) * 0.215, Math.cos(a) * 0.215];
    k.tube(wax, [[x * 0.85, 0.55, z * 0.85], [x * 1.05, 0.5, z * 1.05], [x * 1.08, 0.5 - h, z * 1.08]], [0.045, 0.045, 0.055], 'cream', { sides: 5, to: 'white', outline: false });
  }
  // The saucer.
  k.turn(wax, [[0.2, -0.03], [0.29, 0.0], [0.335, 0.07], [0.3, 0.06], [0.22, 0.04]], 'tan', 0, 0, 0, { sides: 12, to: 'gold' });
  k.tube(wax, [[0.02, 0.04, -0.33], [0.02, 0.0, -0.45], [0.02, 0.1, -0.53], [0.02, 0.18, -0.44], [0.02, 0.12, -0.34]], [0.03, 0.03, 0.03, 0.03, 0.03], 'gold', { sides: 5 });
  const face = k.joint(wax, 'face', 0, 0.33, 0.2);
  for (const s of [-1, 1]) {
    k.lump(face, 0.13, 0.17, 0.07, 'white', s * 0.082, 0, 0, { seg: [8, 5], outline: false, lid: 0 });
    k.lump(face, 0.07, 0.1, 0.04, 'ink', s * 0.07, -0.01, 0.03, { seg: [7, 4], outline: false, lid: 0 });
    k.lump(face, 0.025, 0.03, 0.02, 'white', s * 0.07 - 0.015, 0.02, 0.05, { layer: 'glow', seg: [4, 3], lid: 0 });
    k.box(face, 0.11, 0.028, 0.04, 'walnut', s * 0.085, 0.125, 0.0, { rot: [0, 0, -s * 0.42], r: 0, outline: false });
  }
  const mouth = k.joint(wax, 'mouth', 0, 0.185, 0.222);
  k.lump(mouth, 0.1, 0.055, 0.05, 'outline', 0, 0, 0, { seg: [7, 4], outline: false });
  // The two young candles on its shoulders.
  const small = [-1, 1].map((s) => {
    const j = k.joint(wax, `bud${s}`, s * 0.25, s > 0 ? 0.3 : 0.22, -0.02);
    k.turn(j, [[0.05, -0.05], [0.075, 0.02], [0.065, s > 0 ? 0.2 : 0.14], [0, s > 0 ? 0.21 : 0.15]], 'sand', 0, 0, 0, { sides: 8, to: 'white' });
    const f = k.joint(j, `budfire${s}`, 0, s > 0 ? 0.21 : 0.15, 0);
    flame(k, f, 0.48);
    return f;
  });
  const wick = k.joint(wax, 'wick', 0, 0.53, 0);
  k.tube(wick, [[0, 0, 0], [0.02, 0.09, 0]], [0.022, 0.018], 'ink', { sides: 4, outline: false });
  const fire = k.joint(wick, 'fire', 0.015, 0.06, 0);
  flame(k, fire, 1.12);
  const hot = k.joint(fire, 'hot');
  for (const [x, y, rz] of [[-0.08, 0.1, 0.55], [0.08, 0.13, -0.55], [0, 0.26, 0]] as const) k.spike(hot, 0.055, 0.17, 'red', x, y, 0, { rot: [0, 0, rz], layer: 'glow', sides: 4 });
  const legs = [-1, 1].map((s) => {
    const leg = k.joint(k.pose, `leg${s}`, s * 0.13, 0.2, 0);
    k.tube(leg, [[0, 0, 0], [0, -0.13, 0.01]], [0.05, 0.05], 'walnut', { sides: 5, outline: false });
    k.lump(leg, 0.17, 0.12, 0.26, 'walnut', 0, -0.14, 0.05, { n: 2.8, seg: [7, 5], to: 'oak' });
    return leg;
  });
  return {
    height: 1.13, radius: 0.34, tell: 'red', deathS: 0.75, flinch: true,
    animate(p) {
      const w = anticipate(p.windup);
      const a = p.t * 12;
      const step = Math.sin(a) * p.move;
      legs.forEach((leg, i) => {
        leg.rotation.x = step * (i ? -0.9 : 0.9);
        leg.position.y += Math.max(0, Math.cos(a) * (i ? 1 : -1)) * 0.06 * p.move;
      });
      wax.rotation.z = step * 0.2 + Math.sin(p.t * 2.5) * 0.05 + Math.sin(p.hurt * 13) * 0.25 * p.hurt;
      wax.position.y += Math.abs(Math.cos(a)) * 0.05 * p.move;
      const flick = Math.sin(p.t * 19) * 0.1 + Math.sin(p.t * 31) * 0.06;
      const grow = (1 + span(p.windup, 0, 1) * 1.1) * (1 - 0.6 * p.hurt);
      fire.scale.set(grow * (1 - flick * 0.5), grow * (1 + flick), grow);
      fire.rotation.set(-0.75 * p.move, 0, Math.sin(p.t * 7) * 0.12 - step * 0.2);
      small.forEach((f, i) => {
        f.scale.set(1, 1 + Math.sin(p.t * 23 + i * 2) * 0.18 + w * 0.8, 1);
        f.rotation.x = -0.6 * p.move;
      });
      hot.visible = p.windup > 0.4;
      const pulse = 1 + span(p.windup, 0.4, 1) * (0.14 + Math.max(0, Math.sin(p.t * 26)) * 0.09) + lash(p.strike) * 0.25;
      wax.scale.set(pulse * (1 + 0.14 * w), 1 + 0.04 * w, pulse * (1 + 0.14 * w));
      wax.position.x += tremble(p.windup, p.t, 0.035);
      face.scale.set(1 + 0.18 * w, 1 + 0.25 * w - 0.7 * p.hurt, 1);
      mouth.scale.set(1 + 0.4 * w, 1 + 1.8 * w + p.hurt, 1);
      if (p.death > 0) {
        const d = ease(p.death / 0.6);
        const out = Math.max(0.001, 1 - ease(p.death / 0.2));
        fire.scale.multiplyScalar(out);
        small.forEach((f) => f.scale.multiplyScalar(out));
        wax.position.y -= 0.18 * d;
        wax.rotation.z = lerp(wax.rotation.z, 0.2, d);
        wax.scale.set(1 + d * 0.6, 1 - d * 0.76, 1 + d * 0.6);
        legs.forEach((l, i) => (l.rotation.z = (i ? 1 : -1) * d * 1.4));
      }
    },
  };
};
