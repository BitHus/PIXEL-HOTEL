// BELL KEEPER (original; carved anew 24 Dec): the crypt's old sexton, bent double under a hood, a long grey beard, a robe like a bell and a real bell on
// a crook as tall as he is. He does not hit: he rings, and the others come.
// Walk = the crook goes first, then two short shuffles. Wind-up = both hands heave the crook up and the bell swings wider and wider. Blow = he
// plants it with a bang and the bell throws its last great stroke. Death = the robe goes empty, the bell drops and rolls.
import * as THREE from 'three';
import { blow, ease, fling, lerp, span, type MobBuilder, type Tint } from './mobKit.ts';
import { across, grasp, limb } from './mobRig.ts';
import { BONE, BONE_LIT, fist, HOLLOW, IRON, SHAFT, SHAFT_LIT } from './undead.ts';

const ROBE: Tint = [['pine', 'dusk', 0.45], 'slate', 0.25];
const ROBE_LIT: Tint = [['forest', 'steel', 0.6], 'slate', 0.2];
const BRASS: Tint = [['tan', 'gold', 0.3], 'slate', 0.5];
const BRASS_LIT: Tint = [['gold', 'butter', 0.4], 'steel', 0.45];
const HAIR: Tint = ['silver', 'steel', 0.35];
const DEATH = 0.95;
const cloth = { to: ROBE_LIT, outline: false } as const;
const brass = { mat: 'brass', to: BRASS_LIT, outline: false } as const;

export const bellKeeper: MobBuilder = (k) => {
  k.grade = true;
  const feet = [-1, 1].map((s) => {
    const o = k.joint(k.pose, `foot${s}`, s * 0.14, 0.05, 0.16);
    k.loft(o, [[-0.05, 0.19, 0.28, 0, 0.02], [0.03, 0.16, 0.22], [0.09, 0.1, 0.12, 0, -0.03]], SHAFT, { to: SHAFT_LIT, cut: 0.2 });
    return o;
  });
  const robe = k.joint(k.pose, 'robe', 0, 0.06, 0);
  const gown = k.joint(robe, 'gown');
  k.loft(gown, [[0, 0.68, 0.6], [0.08, 0.7, 0.62], [0.36, 0.56, 0.5], [0.58, 0.42, 0.38]], ROBE, { ...cloth, outline: true });
  k.loft(gown, [[0.03, 0.73, 0.65], [0.1, 0.73, 0.65]], BRASS, brass);
  k.cloth(gown, { w: 0.13, foot: 0.17, h: 0.36, rags: [0, 0.05, 0] }, BONE, 0, 0.54, 0.215, { to: BONE_LIT, rot: [-0.24, 0, 0] });
  const chest = k.joint(robe, 'chest', 0, 0.56, 0);
  const torso = k.joint(chest, 'torso');
  k.loft(torso, [[-0.06, 0.42, 0.38], [0.12, 0.52, 0.44, 0, -0.03], [0.3, 0.46, 0.4, 0, -0.03], [0.38, 0.28, 0.26, 0, 0]], ROBE, { ...cloth, outline: true });
  k.loft(torso, [[0.17, 0.6, 0.5, 0, -0.02], [0.29, 0.54, 0.46, 0, -0.02], [0.4, 0.3, 0.28, 0, 0.02]], ['dusk', 'slate', 0.4], { to: ['steel', 'slate', 0.3] });

  // ---- the head hangs forward: a deep cowl with a drooping tip, a bone-pale nose, two small lights, the beard
  const head = k.joint(chest, 'head', 0, 0.33, 0.12);
  k.loft(head, [[-0.08, 0.36, 0.32], [0.08, 0.5, 0.44], [0.28, 0.44, 0.42, 0, -0.02], [0.4, 0.26, 0.28, 0, -0.07]], ROBE, { ...cloth, outline: true });
  const tip = k.joint(head, 'tip', 0, 0.35, -0.1);
  k.loft(tip, [[-0.04, 0.25, 0.24], [0.15, 0.14, 0.14, 0.03], [0.27, 0.06, 0.06, 0.12]], ROBE, { ...cloth, rot: [-0.7, 0, 0] });
  k.gem(tip, 0.055, BRASS, 0.13, 0.22, -0.19, { mat: 'brass' });
  k.loft(head, [[-0.04, 0.28, 0.1], [0.1, 0.35, 0.12], [0.25, 0.28, 0.1]], HOLLOW, { at: [0, 0, 0.2] });
  k.loft(head, [[-0.02, 0.09, 0.09], [0.05, 0.085, 0.13, 0, 0.02], [0.15, 0.05, 0.05]], BONE, { sides: 4, at: [0, 0.02, 0.26], to: BONE_LIT, mat: 'wax' });
  for (const s of [-1, 1]) {
    k.box(head, 0.07, 0.06, 0.04, 'butter', s * 0.09, 0.13, 0.25, { layer: 'glow', r: 0, rot: [0, 0, -s * 0.2], lid: 0.13 });
  }
  // The lip of the cowl.
  k.tube(head, [[-0.2, 0.02, 0.22], [-0.2, 0.2, 0.23], [0, 0.29, 0.25], [0.2, 0.2, 0.23], [0.2, 0.02, 0.22]], [0.035, 0.045, 0.05, 0.045, 0.035], ['dusk', 'slate', 0.5], { sides: 5, to: 'steel', flat: true });
  const beard = k.joint(head, 'beard', 0, 0.02, 0.24);
  k.loft(beard, [[-0.44, 0.02, 0.02, 0, 0.0], [-0.24, 0.17, 0.09, 0, 0.0], [-0.05, 0.27, 0.12], [0.02, 0.25, 0.09]], HAIR, { sides: 6, to: 'white' });

  const arms = [-1, 1].map((s) => {
    const a = limb(k, chest, `arm${s}`, [s * 0.25, 0.22, 0.03], 0.22, 0.21, -1);
    k.loft(a.top, [[-0.24, 0.19, 0.19], [0.05, 0.2, 0.2]], ROBE, { ...cloth, sides: 6 });
    k.loft(a.mid, [[-0.18, 0.27, 0.25], [0.05, 0.17, 0.17]], ROBE, { ...cloth, sides: 6 });
    fist(k, a.end, 0.06);
    return a;
  });

  // ---- the crook and the bell: old brass, a dark mouth, a band
  const staff = k.joint(k.pose, 'staff', 0.34, 0, 0.32);
  k.loft(staff, [[0, 0.09, 0.09], [0.08, 0.06, 0.06], [1.3, 0.055, 0.055]], SHAFT, { sides: 6, mat: 'wood', to: SHAFT_LIT });
  k.tube(staff, [[0, 1.26, 0], [-0.03, 1.4, 0], [0.07, 1.5, 0], [0.22, 1.47, 0], [0.27, 1.38, 0]], [0.034, 0.038, 0.04, 0.036, 0.026], SHAFT, { sides: 5, to: SHAFT_LIT, mat: 'wood', flat: true });
  const bell = k.joint(staff, 'bell', 0.27, 1.37, 0);
  k.loft(bell, [[-0.42, 0.42, 0.42], [-0.35, 0.36, 0.36], [-0.17, 0.26, 0.26], [-0.08, 0.2, 0.2], [-0.03, 0.08, 0.08]], BRASS, { ...brass, outline: true });
  k.loft(bell, [[-0.43, 0.35, 0.35], [-0.42, 0.35, 0.35]], HOLLOW, {});
  const clap = k.joint(bell, 'clap', 0, -0.2, 0);
  k.loft(clap, [[-0.31, 0.08, 0.08], [-0.24, 0.12, 0.12], [-0.17, 0.04, 0.04]], IRON, { sides: 6, mat: 'iron' });
  const waves = [0, 1].map((i) => {
    const wave = k.joint(k.pose, `wave${i}`, 0, 0, 0);
    for (const s of [-1, 1]) k.tube(wave, [[s * 0.26, -0.17, 0], [s * 0.35, 0, 0], [s * 0.26, 0.17, 0]], [0.012, 0.028, 0.012], 'butter', { layer: 'glow', sides: 4 });
    return wave;
  });

  const v = new THREE.Vector3();
  const hold = (i: number, y: number): void => grasp(arms[i]!, across(v.set(0, y, 0), staff, chest, k.pose), i ? [-0.6, 0.2, 0.5] : [0.7, 0.2, -0.5]);
  return {
    height: 1.55, radius: 0.4, tell: 'butter', deathS: DEATH, strikeS: 0.7, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const m = p.move * (1 - w) * (1 - hit);
      const u = p.t * 1.15;
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 1.8);
      // Two shuffles to one plant of the crook.
      feet.forEach((o, i) => {
        const s = Math.sin(a + (i ? Math.PI : 0));
        o.position.z += s * 0.09 * m + (i ? -0.06 : 0.06) * w;
        o.position.y += Math.max(0, Math.cos(a + (i ? Math.PI : 0))) * 0.05 * m;
      });
      robe.position.y += Math.abs(Math.sin(a)) * 0.025 * m + 0.05 * w - 0.03 * hit - 0.03 * jar;
      robe.rotation.x = 0.04 + 0.06 * m - 0.08 * w + 0.08 * hit;
      robe.rotation.z = Math.sin(a) * 0.09 * m + Math.sin(p.hurt * 12) * 0.12 * p.hurt;
      chest.rotation.x = 0.24 + breath * 0.02 + 0.06 * m - 0.42 * w + 0.04 * hit + 0.1 * jar - 0.3 * p.hurt;
      chest.rotation.y = 0.18 * Math.sin(a) * m - 0.12 * w;
      head.rotation.x = -0.14 - 0.3 * w + 0.12 * hit - 0.25 * p.hurt;
      head.rotation.y = Math.sin(p.t * 0.8) * 0.3 * (1 - w) * (1 - m) + 0.2 * w;
      head.rotation.z = Math.sin(p.t * 1.3) * 0.07;
      beard.rotation.x = -robe.rotation.x - chest.rotation.x * 0.8 - head.rotation.x + breath * 0.03 + 0.25 * m + 0.35 * hit;
      beard.rotation.z = Math.sin(p.t * 2.2) * 0.05 - Math.sin(a) * 0.12 * m;
      tip.rotation.x = Math.sin(p.t * 2) * 0.06 - 0.3 * m + 0.4 * jar;
      tip.rotation.z = Math.sin(p.t * 1.6) * 0.1;

      // ---- the crook: planted; lifted and set down once a round; heaved up; banged down
      const plant = Math.max(0, Math.sin(a * 0.5)) ** 2 * m;
      staff.position.y += 0.1 * plant + 0.2 * w;
      staff.position.x += -0.12 * w - 0.06 * hit;
      staff.position.z += 0.08 * Math.cos(a * 0.5) * m + 0.04 * hit;
      staff.rotation.x = 0.06 - 0.08 * w + 0.05 * hit;
      staff.rotation.z = -0.05 + Math.sin(p.t * 5.2) * 0.1 * w + 0.04 * hit;
      hold(1, 0.72 - 0.06 * w);
      if (w > 0.02 || hit > 0.02) {
        // The free hand comes over to the crook, below the other.
        const reach = Math.max(span(w, 0, 0.6), hit);
        v.set(0, 0.5, 0);
        across(v, staff, k.pose, k.pose);
        v.set(lerp(-0.3, v.x, reach), lerp(0.5, v.y, reach), lerp(0.2, v.z, reach));
        grasp(arms[0]!, across(v, k.pose, chest, k.pose), [0.7, 0.2, -0.5]);
      } else grasp(arms[0]!, across(v.set(-0.3, 0.5 + 0.02 * breath, 0.2 - Math.sin(a) * 0.08 * m), k.pose, chest, k.pose), [0.7, 0.2, -0.5]);

      const ring = span(p.windup, 0.1, 0.8) * w;
      const swing = Math.sin(p.t * 11);
      bell.rotation.z = Math.sin(p.t * 2) * 0.08 - Math.sin(a - 0.5) * 0.2 * m + swing * 0.85 * ring + Math.sin(p.t * 16) * 0.7 * hit - staff.rotation.z;
      bell.rotation.x = Math.sin(p.t * 1.6 + 1) * 0.06 - staff.rotation.x;
      clap.rotation.z = -0.4 * bell.rotation.z + Math.sin(p.t * 11 - 1.1) * 0.55 * ring;
      waves.forEach((wave, i) => {
        const go = (((p.t * 1.9 + i * 0.5) % 1) + 1) % 1;
        wave.visible = (ring > 0.15 || hit > 0.1) && p.death === 0;
        across(v.set(0, -0.25, 0), bell, k.pose, k.pose);
        wave.position.copy(v);
        wave.scale.setScalar(0.7 + go * 0.75 + 0.5 * hit);
      });

      if (p.death > 0) {
        const d = ease(p.death / 0.5);
        // The robe goes empty from the foot up; hood and beard come to lie on it; crook and bell fall forward.
        robe.position.y *= 1 - d;
        gown.scale.set(1 + d * 0.22, lerp(1, 0.26, d), 1 + d * 0.22);
        torso.scale.set(1 + d * 0.15, lerp(1, 0.45, d), 1 + d * 0.15);
        chest.position.y -= 0.42 * d;
        head.position.y -= 0.18 * d;
        head.rotation.x += 0.35 * d;
        head.rotation.z += 0.3 * d;
        beard.rotation.x = lerp(beard.rotation.x, -1.75, d);
        for (const x of arms) x.top.scale.setScalar(Math.max(0.001, 1 - 0.6 * d));
        const tipOver = Math.min(1, p.death / 0.55) ** 2;
        staff.rotation.x = lerp(staff.rotation.x, 1.54, tipOver);
        staff.rotation.z = lerp(staff.rotation.z, -0.3, tipOver);
        staff.position.y = lerp(staff.position.y, 0.05, tipOver);
        staff.position.z -= 0.25 * tipOver;
        // The bell lies on its side and rocks.
        bell.rotation.x = lerp(bell.rotation.x, 0.08, tipOver);
        bell.rotation.z = lerp(bell.rotation.z, 0.25 + Math.sin(p.death * 26) * 0.35 * (1 - p.death), tipOver);
        bell.position.z -= 0.17 * tipOver;
        feet.forEach((o, i) => fling(o, p.death, DEATH, { x: i ? 0.3 : -0.3, z: 0.25, y: 0.8 }, 0.05, { y: i ? 1 : -1 }));
      }
    },
  };
};
