// Mimic: closed it is the crypt's own wooden chest to the pixel; awake (MOBS 22 DEC) it stands up on six bony crab legs, two eyes on
// stalks climb over the lid, and it gallops with the lid clapping and a tongue as long as itself hanging out.
import type * as THREE from 'three';
import { anticipate, ease, lash, lerp, tremble, type MobBuilder } from './mobKit.ts';

/**
 * hidden 1 = a closed chest, the same shape and colours as the crypt's wooden chest (cryptModels buildChest). twitch lifts the lid
 * a crack (and shows a sliver of teeth and one eye). Wind-up: rears
 * back, the jaw gapes wide and the tongue curls out; blow: the lid slams shut on you.
 */
export const mimic: MobBuilder = (k) => {
  // Crab legs: a knee up beside the box, a claw down. Folded away inside the box while it plays chest.
  k.grade = true;
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    for (const z of [0.17, 0, -0.17]) {
      const leg = k.joint(k.pose, `leg${legs.length}`, s * 0.27, 0.3, z);
      const out = 0.2 + (z === 0 ? 0.05 : 0);
      k.tube(leg, [[0, 0, 0], [s * out, 0.12, z * 0.5], [s * (out + 0.08), -0.08, z * 0.9], [s * (out + 0.04), -0.28, z]], [0.05, 0.07, 0.052, 0.012], 'sand', { sides: 4, outline: false, to: 'cream' });
      legs.push(leg);
    }
  }
  k.grade = false; // the box itself: the flat colours of cryptModels buildChest
  const base = k.joint(k.pose, 'base', 0, 0, 0);
  k.box(base, 0.62, 0.36, 0.42, 'oak', 0, 0.18, 0, { r: 0.035 });
  for (const s of [-1, 1]) k.box(base, 0.06, 0.372, 0.452, 'dusk', s * 0.22, 0.185, 0, { r: 0.012, outline: false });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.box(base, 0.05, 0.37, 0.05, 'clay', x * 0.3, 0.185, z * 0.2, { r: 0.012, outline: false });
  k.box(base, 0.64, 0.035, 0.44, 'clay', 0, 0.345, 0, { r: 0.012, outline: false });
  // The mouth: dark red inside, a row of teeth, the tongue (inside the box while closed).
  const gums = k.joint(base, 'gums', 0, 0.36, 0);
  k.box(gums, 0.56, 0.03, 0.36, 'crimson', 0, 0.006, 0, { r: 0.012, outline: false });
  for (let i = 0; i < 6; i++) k.spike(gums, 0.045, i === 0 || i === 5 ? 0.17 : 0.11, 'white', -0.24 + i * 0.096, 0.01, 0.15, { sides: 4, outline: false });
  for (const s of [-1, 1]) k.spike(gums, 0.04, 0.1, 'cream', s * 0.255, 0.01, 0.02, { sides: 4, outline: false });
  k.grade = true;
  const tongue = k.joint(gums, 'tongue', 0, 0.03, 0.02);
  k.lump(tongue, 0.24, 0.09, 0.38, 'red', 0, 0, 0.12, { n: 3, seg: [7, 4], outline: false, to: 'rose' });
  const tip = k.joint(tongue, 'tip', 0, 0, 0.28);
  k.lump(tip, 0.21, 0.08, 0.34, 'red', 0, 0, 0.13, { n: 2.8, seg: [7, 4], outline: false, to: 'rose' });
  const lick = k.joint(tip, 'lick', 0, 0, 0.27);
  k.tube(lick, [[0, 0, -0.02], [0, 0.0, 0.12], [0, 0.02, 0.24]], [0.075, 0.06, 0.015], 'red', { sides: 6, to: 'rose' });
  k.grade = false;
  const lid = k.joint(base, 'lid', 0, 0.36, -0.21);
  k.box(lid, 0.64, 0.17, 0.44, 'oak', 0, 0.085, 0.21, { r: 0.065, soft: true });
  for (const s of [-1, 1]) k.box(lid, 0.06, 0.18, 0.455, 'dusk', s * 0.22, 0.087, 0.21, { r: 0.02, outline: false });
  k.box(lid, 0.66, 0.035, 0.46, 'clay', 0, 0.048, 0.21, { r: 0.012, outline: false });
  k.box(lid, 0.12, 0.14, 0.05, 'sand', 0, 0.02, 0.44, { r: 0.015, outline: false });
  const fangs = k.joint(lid, 'fangs', 0, 0, 0);
  k.box(fangs, 0.56, 0.02, 0.36, 'crimson', 0, 0.002, 0.2, { r: 0.008, outline: false });
  for (let i = 0; i < 5; i++) k.spike(fangs, 0.045, i === 1 || i === 3 ? 0.17 : 0.1, 'white', -0.19 + i * 0.096, 0.005, 0.37, { rot: [Math.PI, 0, 0], sides: 4, outline: false });
  k.grade = true;
  const eyes = k.joint(lid, 'eyes', 0, 0.15, 0.3);
  for (const s of [-1, 1]) {
    k.tube(eyes, [[s * 0.1, -0.06, 0], [s * 0.15, 0.08, 0.02], [s * 0.16, 0.16, 0.04]], [0.05, 0.04, 0.05], 'crimson', { sides: 6, to: 'rose' });
    k.lump(eyes, 0.2, 0.19, 0.19, 'butter', s * 0.16, 0.22, 0.05, { layer: 'glow', seg: [8, 5], to: 'white' });
    k.lump(eyes, 0.06, 0.14, 0.05, 'ink', s * 0.145, 0.22, 0.135, { layer: 'glow', seg: [5, 4] });
    k.box(eyes, 0.23, 0.07, 0.2, 'crimson', s * 0.16, 0.31, 0.05, { r: 0.03, outline: false, rot: [0.15, 0, -s * 0.35] });
  }
  const DEATH = 0.8;
  return {
    height: 1.15, radius: 0.45, tell: 'red', deathS: DEATH, flinch: true,
    animate(p) {
      const awake = 1 - ease(p.hidden);
      const hit = lash(p.strike) * awake;
      const w = anticipate(p.windup) * awake * (1 - hit);
      const a = p.t * 13;
      const chomp = (Math.max(0, Math.sin(p.t * 3.1)) * 0.2 + Math.max(0, Math.sin(a)) * 0.38 * p.move) * awake;
      const twitch = p.twitch * (1 - awake);
      lid.rotation.x = -((0.42 + chomp + 0.3 * p.hurt) * awake * (1 - hit) + 1.05 * w + 0.2 * twitch + 0.04 * hit);
      base.position.y += 0.2 * awake;
      legs.forEach((leg, i) => {
        const s = i < 3 ? -1 : 1;
        const beat = a + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0);
        leg.rotation.y = Math.sin(beat) * 0.5 * p.move * awake - s * (i % 3 === 0 ? 0.35 : i % 3 === 2 ? -0.35 : 0);
        leg.rotation.z = s * Math.max(0, Math.cos(beat)) * 0.35 * p.move * awake + s * 0.1 * Math.sin(p.t * 2 + i);
        leg.position.z -= Math.sin(beat) * 0.02 * p.move;
        leg.scale.setScalar(Math.max(0.001, awake));
        leg.visible = awake > 0.02;
        leg.position.y -= 0.12 * (1 - awake);
        // Rearing: the front pair leaves the floor.
        if (i % 3 === 0) leg.rotation.z += s * 0.9 * w;
      });
      gums.visible = awake > 0.05 || twitch > 0.2;
      tongue.visible = awake > 0.3;
      fangs.visible = gums.visible;
      eyes.visible = awake > 0.3 || twitch > 0.35;
      eyes.scale.set(1, awake > 0.3 ? awake * (1 + 0.25 * w - 0.4 * p.hurt) : 0.55, 1);
      eyes.rotation.x = -0.35 * lid.rotation.x + Math.sin(p.t * 2.3) * 0.08;
      eyes.position.y -= 0.12 * (1 - awake);
      tongue.rotation.x = 0.1 + Math.sin(p.t * 4) * 0.08 - 0.45 * w + 0.1 * hit;
      tip.rotation.x = 0.62 + Math.sin(p.t * 4 + 1) * 0.16 - 0.95 * w - 0.55 * hit;
      tip.rotation.y = Math.sin(p.t * 3.3) * 0.25;
      lick.rotation.x = 0.5 + Math.sin(p.t * 4 + 2) * 0.3 - 1.6 * w - 0.5 * hit;
      base.rotation.x = -0.38 * w + Math.sin(a) * 0.12 * p.move * awake + 0.22 * hit;
      base.rotation.z = Math.sin(p.hurt * 12) * 0.25 * p.hurt * awake;
      base.position.y += 0.1 * w + Math.abs(Math.sin(a / 2)) * 0.09 * p.move * awake;
      base.position.z -= 0.08 * w;
      k.pose.position.z += 0.34 * hit;
      base.position.x += tremble(p.windup, p.t) * awake;
      // Death: the legs give way, the lid falls right open and the tongue lolls out.
      if (p.death > 0) {
        const d = ease(p.death / 0.45);
        base.position.y = lerp(base.position.y, 0.02, d);
        base.rotation.z = d * 0.16;
        lid.rotation.x = lerp(lid.rotation.x, -2.0, d);
        tongue.rotation.x = lerp(tongue.rotation.x, 0.25, d);
        tip.rotation.x = lerp(tip.rotation.x, 1.0, d);
        lick.rotation.x = lerp(lick.rotation.x, 0.3, d);
        eyes.scale.y *= 1 - d * 0.6;
        legs.forEach((l, i) => {
          l.rotation.z = lerp(l.rotation.z, (i < 3 ? 1 : -1) * -0.5, d);
          l.position.y -= 0.1 * d;
        });
      }
    },
  };
};
