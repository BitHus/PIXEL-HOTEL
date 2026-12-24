// Mimic: closed it is the crypt's own wooden chest to the pixel; awake (MOBS 22 DEC) it stands up on six bony crab legs, two eyes on
// stalks climb over the lid, and it gallops with the lid clapping and a tongue as long as itself hanging out.
import type * as THREE from 'three';
import { blow, clamp01, ease, lerp, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, limb, reach, stepAt, stride, type Gait, type Limb } from './mobRig.ts';
import { BONE, BONE_DEEP, BONE_LIT } from './undead.ts';

const TONGUE: Tint = [['crimson', 'plum', 0.3], 'steel', 0.12];
const TONGUE_LIT: Tint = [['rose', 'crimson', 0.35], 'silver', 0.12];

/**
 * hidden 1 = a closed chest, the same shape and colours as the crypt's wooden chest (cryptModels buildChest). twitch lifts the lid
 * a crack (and shows a sliver of teeth and one eye). Wind-up: rears
 * back, the jaw gapes wide and the tongue curls out; blow: the lid slams shut on you.
 */
export const mimic: MobBuilder = (k) => {
  // Crab legs: a knee up beside the box, a claw down. Folded away inside the box while it plays chest.
  k.grade = true;
  const legs: Limb[] = [];
  for (const s of [-1, 1]) {
    for (const z of [0.17, 0, -0.17]) {
      // A frame turned to the way the leg points; in it the leg is a plain two-bone limb with its knee up.
      const out = k.joint(k.pose, `hip${legs.length}`, s * 0.24, 0.3, z);
      out.rotation.y = s * (Math.PI / 2 - (z * 0.55) / 0.17);
      const l = limb(k, out, `leg${legs.length}`, [0, 0, 0], 0.23, 0.36, 1);
      k.loft(l.top, [[-0.25, 0.12, 0.13], [-0.12, 0.075, 0.08], [0.03, 0.12, 0.12]], BONE_DEEP, { sides: 4, outline: false, to: BONE });
      k.loft(l.mid, [[-0.36, 0.012, 0.012], [-0.2, 0.08, 0.09, 0, 0.015], [-0.02, 0.12, 0.13], [0.06, 0.06, 0.07]], BONE_DEEP, { sides: 6, outline: false, to: BONE_LIT });
      legs.push(l);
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
  const flesh = { outline: false, to: TONGUE_LIT, cut: 0.3 } as const;
  k.loft(tongue, [[-0.06, 0.2, 0.06], [0.1, 0.26, 0.09], [0.3, 0.23, 0.085]], TONGUE, { ...flesh, rot: [Math.PI / 2, 0, 0] });
  const tip = k.joint(tongue, 'tip', 0, 0, 0.28);
  k.loft(tip, [[-0.03, 0.22, 0.085], [0.13, 0.23, 0.08], [0.28, 0.17, 0.07]], TONGUE, { ...flesh, rot: [Math.PI / 2, 0, 0] });
  const lick = k.joint(tip, 'lick', 0, 0, 0.27);
  k.loft(lick, [[-0.03, 0.17, 0.07], [0.12, 0.13, 0.06], [0.27, 0.02, 0.02]], TONGUE, { ...flesh, rot: [Math.PI / 2, 0, 0] });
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
    k.tube(eyes, [[s * 0.1, -0.06, 0], [s * 0.15, 0.08, 0.02], [s * 0.16, 0.16, 0.04]], [0.055, 0.042, 0.055], TONGUE, { sides: 6, to: TONGUE_LIT, flat: true });
    k.loft(eyes, [[-0.1, 0.1, 0.1], [-0.04, 0.19, 0.18], [0.05, 0.19, 0.18], [0.1, 0.1, 0.1]], ['silver', 'butter', 0.35], { layer: 'glow', at: [s * 0.16, 0.22, 0.05], cut: 0.3, to: 'white' });
    k.loft(eyes, [[-0.075, 0.02, 0.03], [0, 0.07, 0.04], [0.075, 0.02, 0.03]], 'ink', { layer: 'glow', sides: 4, at: [s * 0.145, 0.22, 0.14] });
    k.loft(eyes, [[-0.03, 0.24, 0.23], [0.04, 0.16, 0.16, 0, -0.02]], TONGUE, { outline: false, to: TONGUE_LIT, sides: 4, at: [s * 0.16, 0.31, 0.05], rot: [0.18, 0, -s * 0.38] });
  }
  const DEATH = 0.95;
  const g: Gait = { speed: 1.7, stride: 0.42, duty: 0.52, lift: 0.13 };
  return {
    height: 1.15, radius: 0.45, tell: 'red', deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const awake = 1 - ease(p.hidden);
      const b = blow(p);
      const [w, hit, jar] = [b.w * awake, b.hit * awake, b.jar * awake];
      const m = p.move * awake * (1 - w) * (1 - hit);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 2.3);
      const dead = p.death > 0 ? ease(p.death / 0.4) : 0;
      // The lid talks while it walks: a clap at every step.
      const chomp = (Math.max(0, Math.sin(p.t * 3.1)) * 0.2 * (1 - m) + Math.max(0, Math.sin(a * 2)) * 0.38 * m) * awake;
      const twitch = p.twitch * (1 - awake);
      lid.rotation.x = -((0.42 + chomp + 0.3 * p.hurt + 0.3 * p.dazed) * awake * (1 - w) * (1 - hit) + 1.25 * w + 0.2 * twitch + 0.05 * hit + 0.18 * jar);
      base.position.y += (0.2 + breath * 0.012) * awake + 0.12 * w - 0.07 * hit + Math.abs(Math.sin(a)) * 0.05 * m;
      base.position.z += -0.12 * w + 0.36 * hit - 0.08 * p.hurt * awake;
      base.position.x += tremble(p.windup, p.t) * awake;
      base.rotation.x = -0.42 * w + Math.sin(a * 2) * 0.08 * m + 0.3 * hit - 0.2 * p.hurt * awake;
      base.rotation.z = Math.sin(p.hurt * 12) * 0.22 * p.hurt * awake + Math.sin(a) * 0.08 * m + Math.sin(p.t * 5) * 0.12 * p.dazed * awake;

      // ---- six legs in two threes; the claws stand where they stand, the box moves over them
      legs.forEach((l, i) => {
        const s = i < 3 ? -1 : 1;
        const row = i % 3; // 0 = front, 2 = back
        const frame = l.top.parent!;
        frame.visible = awake > 0.02;
        frame.scale.setScalar(Math.max(0.001, awake));
        const lift = base.position.y - 0.2 - (row - 1) * -0.17 * Math.sin(base.rotation.x);
        frame.position.y += lift * 0.9 + s * 0.24 * Math.sin(base.rotation.z);
        frame.position.z += base.position.z;
        const step = stepAt(g, u + (i % 2 ? 0.5 : 0) + (s > 0 ? 0.5 : 0), m);
        const spread = row === 0 ? 0.17 : row === 2 ? -0.17 : 0;
        const [x0, z0] = [s * (0.24 + (row === 1 ? 0.35 : 0.29)), spread * 2.1];
        // Rearing up: the front pair claws the air; the blow brings them down in front.
        const claw = row === 0 ? w : 0;
        const stab = row === 0 ? hit : 0;
        stride(l, x0 - s * 0.12 * Math.max(claw, stab), lerp(0.02 + step.y, 0.62 + 0.07 * Math.sin(p.t * 21 + i), claw), z0 + step.z + 0.2 * claw + 0.42 * stab);
        if (dead > 0) {
          // The legs fold in over it, one after the other, like a spider's.
          const curl = ease((p.death - 0.12 - (i % 3) * 0.05) / 0.3);
          reach(l, lerp(-frame.position.y + 0.02, 0.26 - 0.03 * i, curl), lerp(0.33, 0.3, curl));
          l.mid.rotation.x += 0.9 * curl;
        }
      });

      gums.visible = awake > 0.05 || twitch > 0.2;
      tongue.visible = awake > 0.3;
      fangs.visible = gums.visible;
      eyes.visible = awake > 0.3 || twitch > 0.35;
      const blink = Math.sin(p.t * 1.7) > 0.97 ? 0.75 : 0;
      eyes.scale.set(1, awake > 0.3 ? awake * (1 + 0.25 * w - 0.5 * p.hurt - 0.25 * hit) * (1 - blink) : 0.55, 1);
      eyes.rotation.x = -0.35 * lid.rotation.x + Math.sin(p.t * 2.3) * 0.08 + 0.3 * hit;
      eyes.rotation.z = Math.sin(p.t * 1.1) * 0.08 * awake - Math.sin(a - 0.8) * 0.12 * m;
      eyes.position.y -= 0.12 * (1 - awake);
      // The tongue hangs out over the teeth, swings behind the walk, curls up to strike and whips out with the bite.
      tongue.rotation.x = 0.1 + Math.sin(p.t * 4) * 0.06 - 0.5 * w - 0.05 * hit;
      tip.rotation.x = 0.62 + Math.sin(p.t * 4 + 1) * 0.12 - 1.1 * w - 0.55 * hit;
      tip.rotation.y = Math.sin(p.t * 3.3) * 0.2 * (1 - m) - Math.sin(a - 0.6) * 0.4 * m;
      lick.rotation.x = 0.5 + Math.sin(p.t * 4 + 2) * 0.25 - 1.7 * w - 0.6 * hit;
      lick.rotation.y = -Math.sin(a - 1.4) * 0.5 * m;
      if (p.death > 0) {
        // It drops flat, the lid bangs right open, one last breath, and the tongue lies on the floor.
        const drop = clamp01(p.death / 0.3) ** 2;
        const bang = clamp01((p.death - 0.3) / 0.16);
        base.position.y = lerp(base.position.y, 0.0, drop) + Math.sin(bang * Math.PI) * 0.05;
        base.rotation.z = 0.1 * Math.sin(bang * Math.PI);
        base.rotation.x = 0;
        lid.rotation.x = lerp(lid.rotation.x, -2.05 + 0.3 * Math.sin(bang * Math.PI), ease(p.death / 0.36));
        tongue.rotation.x = lerp(tongue.rotation.x, 0.12, dead);
        tip.rotation.x = lerp(tip.rotation.x, 1.1, dead);
        tip.rotation.y *= 1 - dead;
        lick.rotation.x = lerp(lick.rotation.x, -1.1, dead);
        eyes.scale.y *= 1 - dead * 0.85;
      }
    },
  };
};
