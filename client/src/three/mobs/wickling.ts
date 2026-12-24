// WICKLING (original; carved anew 24 Dec): a fat little candle that got up and is afraid of itself. A slumped wax body with thick drips, a pewter
// saucer for a skirt with the ring as a tail, two young candles on its shoulders, one worried face.
// Walk = a quick waddle, the flame streaming back. Wind-up = the flame roars, the wax swells in beats that come faster and faster, red cracks open.
// Blow = it bursts. Death = snuffed: a puddle of wax and a thread of smoke.
import type * as THREE from 'three';
import { blow, ease, lerp, span, tremble, type MobBuilder, type MobKit, type Tint } from './mobKit.ts';
import { limb, paceOf, reach, beat, stepAt, type Gait } from './mobRig.ts';
import { HOLLOW, SHAFT, SHAFT_LIT } from './undead.ts';

const WAX: Tint = [['cream', 'silver', 0.5], 'steel', 0.35];
const WAX_LIT: Tint = [['cream', 'white', 0.6], 'silver', 0.15];
const PEWTER: Tint = ['steel', 'slate', 0.5];
const wax = { mat: 'wax', to: WAX_LIT, outline: false } as const;

function flame(k: MobKit, j: THREE.Group, s: number): void {
  k.loft(j, [[0, 0.07 * s, 0.07 * s], [0.09 * s, 0.2 * s, 0.2 * s], [0.2 * s, 0.13 * s, 0.13 * s, 0.012 * s], [0.36 * s, 0.006, 0.006, -0.02 * s]], 'orange', { layer: 'glow', sides: 6, to: 'gold' });
  k.loft(j, [[0.02 * s, 0.05 * s, 0.05 * s], [0.08 * s, 0.13 * s, 0.1 * s], [0.21 * s, 0.006, 0.006]], 'butter', { layer: 'glow', sides: 6, at: [0, 0, 0.065 * s], to: 'white' });
}

export const wickling: MobBuilder = (k) => {
  k.grade = true;
  const body = k.joint(k.pose, 'wax', 0, 0.19, 0);
  k.loft(body, [[0, 0.4, 0.38], [0.04, 0.54, 0.5], [0.17, 0.52, 0.48, 0.01], [0.34, 0.43, 0.4, -0.01], [0.5, 0.46, 0.42], [0.57, 0.36, 0.33]], WAX, { ...wax, cut: 0.32, outline: true });
  k.loft(body, [[0.56, 0.3, 0.27], [0.575, 0.22, 0.2]], ['tan', 'steel', 0.4], { mat: 'wax' });
  // Drips over the rim, thick at the end.
  for (const [a, h] of [[0.85, 0.2], [2.05, 0.3], [3.25, 0.17], [4.5, 0.32], [5.5, 0.13]] as const)
    k.loft(body, [[-h - 0.05, 0.05, 0.05], [-h, 0.115, 0.1], [-h * 0.5, 0.075, 0.07], [0.03, 0.13, 0.11], [0.07, 0.07, 0.07, 0, -0.06]], WAX, { ...wax, sides: 6, at: [Math.sin(a) * 0.21, 0.5, Math.cos(a) * 0.2], rot: [0, a, 0] });
  // The saucer and its ring.
  k.loft(body, [[-0.05, 0.42, 0.42], [0.0, 0.62, 0.62], [0.06, 0.72, 0.72], [0.075, 0.66, 0.66], [0.02, 0.5, 0.5]], PEWTER, { mat: 'iron', to: ['silver', 'steel', 0.5], cut: 0.31 });
  k.tube(body, [[0.02, 0.05, -0.34], [0.02, 0.0, -0.46], [0.02, 0.1, -0.55], [0.02, 0.2, -0.46], [0.02, 0.13, -0.35]], [0.032, 0.032, 0.032, 0.032, 0.032], PEWTER, { sides: 5, to: 'steel', flat: true });
  const face = k.joint(body, 'face', 0, 0.33, 0.2);
  for (const s of [-1, 1]) {
    k.loft(face, [[-0.09, 0.09, 0.05], [0, 0.145, 0.07], [0.09, 0.1, 0.05]], ['white', 'silver', 0.3], { layer: 'glow', sides: 6, at: [s * 0.085, 0, 0], lid: 0 });
    k.box(face, 0.06, 0.09, 0.03, 'ink', s * 0.072, -0.01, 0.045, { layer: 'glow', r: 0, lid: 0 });
    k.box(face, 0.022, 0.028, 0.02, 'white', s * 0.072 - 0.014, 0.018, 0.056, { layer: 'glow', r: 0, lid: 0 });
    // A fold of wax sags over the outer corner: that is the worry.
    k.loft(face, [[-0.025, 0.15, 0.1], [0.04, 0.12, 0.07, 0, -0.02]], WAX, { ...wax, sides: 4, at: [s * 0.095, 0.095, -0.01], rot: [0, 0, -s * 0.38] });
  }
  const mouth = k.joint(body, 'mouth', 0, 0.185, 0.235);
  k.loft(mouth, [[-0.03, 0.12, 0.05], [0.025, 0.07, 0.05]], HOLLOW, { sides: 4 });
  // The cracks: hidden until it boils.
  const cracks = k.joint(body, 'cracks', 0, 0, 0);
  for (const [a, y, l, r] of [[0.6, 0.1, 0.16, 0.5], [-0.65, 0.16, 0.19, -0.4], [2.2, 0.2, 0.22, 0.3], [3.9, 0.16, 0.2, -0.5], [-1.7, 0.3, 0.16, 0.6], [1.5, 0.3, 0.15, -0.6]] as const)
    k.box(cracks, 0.035, l, 0.03, 'red', Math.sin(a) * 0.235, y + 0.05, Math.cos(a) * 0.22, { layer: 'glow', r: 0, rot: [0, a, r], to: 'gold' });
  // The two young candles on its shoulders.
  const small = [-1, 1].map((s) => {
    const h = s > 0 ? 0.2 : 0.14;
    const j = k.joint(body, `bud${s}`, s * 0.25, s > 0 ? 0.3 : 0.22, -0.02);
    k.loft(j, [[-0.06, 0.08, 0.08], [0.01, 0.17, 0.16], [h, 0.13, 0.13], [h + 0.02, 0.08, 0.08]], WAX, { ...wax, sides: 6 });
    const f = k.joint(j, `budfire${s}`, 0, h + 0.02, 0);
    flame(k, f, 0.5);
    return { j, f, s };
  });
  const wick = k.joint(body, 'wick', 0, 0.55, 0);
  k.box(wick, 0.035, 0.12, 0.035, 'ink', 0.005, 0.05, 0, { r: 0, rot: [0, 0.4, -0.15] });
  const fire = k.joint(wick, 'fire', 0.015, 0.07, 0);
  flame(k, fire, 1.08);
  const hot = k.joint(fire, 'hot');
  for (const [x, y, rz] of [[-0.09, 0.1, 0.55], [0.09, 0.13, -0.55], [0, 0.28, 0]] as const) k.spike(hot, 0.055, 0.19, 'red', x, y, 0, { rot: [0, 0, rz], layer: 'glow', sides: 4 });
  // One last thread of smoke.
  const smoke = k.joint(k.pose, 'smoke', 0, 0.3, 0);
  for (const [x, y, r] of [[0, 0, 0.05], [0.04, 0.12, 0.065], [-0.02, 0.26, 0.05], [0.03, 0.38, 0.03]] as const) k.gem(smoke, r, 'steel', x, y, 0, { layer: 'glow' });
  const legs = [-1, 1].map((s) => {
    const l = limb(k, k.pose, `leg${s}`, [s * 0.13, 0.24, 0], 0.09, 0.09);
    k.loft(l.top, [[-0.09, 0.09, 0.09], [0.02, 0.1, 0.1]], SHAFT, { sides: 6 });
    k.loft(l.mid, [[-0.09, 0.08, 0.08], [0.02, 0.09, 0.09]], SHAFT, { sides: 6 });
    k.loft(l.end, [[-0.07, 0.19, 0.28, 0, 0.05], [0.0, 0.17, 0.23, 0, 0.03], [0.05, 0.1, 0.11]], SHAFT, { cut: 0.24, to: SHAFT_LIT });
    return l;
  });
  const g: Gait = { speed: paceOf('wickling'), stride: 0.3, duty: 0.55, lift: 0.09 };
  return {
    height: 1.13, radius: 0.34, tell: 'red', deathS: 0.8, strikeS: 0.4, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const m = p.move * (1 - 0.4 * w) * (1 - hit);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const step = Math.sin(a) * m;
      const breath = Math.sin(p.t * 2.6);
      // It boils: the beats come faster and faster (phase = the integral of the rate, so it stays pure in windup and t).
      const boil = span(p.windup, 0.1, 1) * w;
      const thump = Math.max(0, Math.sin(p.windup * p.windup * 46)) * boil;
      body.position.y += Math.abs(Math.cos(a)) * 0.05 * m + 0.04 * boil + 0.05 * thump + 0.12 * hit;
      body.position.x += tremble(p.windup, p.t, 0.03);
      body.rotation.z = step * 0.2 + breath * 0.04 + Math.sin(p.hurt * 13) * 0.25 * p.hurt;
      body.rotation.x = 0.12 * m - 0.1 * w - 0.25 * p.hurt;
      const fat = 1 + 0.16 * boil + 0.12 * thump + 0.42 * hit;
      body.scale.set(fat, 1 + 0.05 * boil + 0.07 * thump + 0.012 * breath + 0.2 * hit - 0.1 * jar, fat);
      cracks.visible = boil > 0.3 || hit > 0;
      cracks.scale.set(1.0 + 0.03 * thump, 1, 1.0 + 0.03 * thump);
      const flick = Math.sin(p.t * 19) * 0.1 + Math.sin(p.t * 31) * 0.06;
      const grow = (0.9 + boil * 1.0 + 0.3 * thump + 0.7 * hit) * (1 - 0.6 * p.hurt);
      fire.scale.set(grow * (1 - flick * 0.5), grow * (1 + flick), grow);
      fire.rotation.set(-0.75 * m + 0.5 * p.hurt, 0, Math.sin(p.t * 7) * 0.12 - step * 0.25);
      small.forEach(({ j, f, s }, i) => {
        j.rotation.z = -s * (0.3 * boil + 0.4 * hit) + step * 0.1;
        f.scale.set(1, 1 + Math.sin(p.t * 23 + i * 2) * 0.18 + boil * 0.9, 1);
        f.rotation.x = -0.6 * m;
      });
      hot.visible = boil > 0.35 || hit > 0;
      // The eyes go wide and look up at its own flame.
      face.scale.set(1 + 0.16 * boil, (1 + 0.28 * boil) * (1 - 0.7 * p.hurt) * (Math.sin(p.t * 1.6) > 0.97 ? 0.15 : 1), 1);
      face.rotation.x = -0.1 * boil;
      mouth.scale.set(1 + 0.4 * boil, 1 + 1.9 * boil + p.hurt + hit, 1);
      const [l, r] = [stepAt(g, u, m), stepAt(g, u + 0.5, m)];
      legs.forEach((x, i) => {
        const s = i ? r : l;
        x.top.position.y += Math.min(0.03, body.position.y - 0.19);
        reach(x, 0.07 + s.y, s.z + (i ? -0.04 : 0.04) * w, s.pitch * 0.6);
        x.top.rotation.z = (i ? 1 : -1) * 0.12 * boil;
        x.end.rotation.z = -x.top.rotation.z;
      });
      smoke.visible = p.death > 0.12;
      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        const out = Math.max(0.001, 1 - ease(p.death / 0.16));
        fire.scale.multiplyScalar(out);
        small.forEach(({ j, f, s }) => {
          f.scale.multiplyScalar(out);
          j.rotation.z = lerp(j.rotation.z, -s * 1.2, d);
        });
        body.position.y = lerp(body.position.y, 0.04, d);
        body.rotation.z = lerp(body.rotation.z, 0.12, d);
        const wobble = Math.sin(p.death * 30) * 0.04 * (1 - p.death);
        body.scale.set(1 + d * 0.6 + wobble, 1 - d * 0.74, 1 + d * 0.6 + wobble);
        face.scale.y *= 1 - 0.75 * d;
        smoke.position.y += p.death * 0.9;
        smoke.position.x += Math.sin(p.death * 7) * 0.05;
        smoke.scale.setScalar(Math.max(0.001, 1.1 - p.death));
        legs.forEach((x, i) => {
          reach(x, 0.07, 0.12 * d);
          x.top.rotation.z = (i ? 1 : -1) * d * 0.8;
          x.top.scale.setScalar(Math.max(0.001, 1 - d * 1.2)); // the wax runs over them
        });
      }
    },
  };
};
