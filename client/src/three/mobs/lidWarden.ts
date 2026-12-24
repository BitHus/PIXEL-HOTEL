// LID WARDEN (original; carved anew 24 Dec): a squat dead guard in a bucket helm who took the lid of his own coffin for a shield. From the front you
// see a coffin on two feet with cold eyes over its edge (blows from there do nothing); the opening is when he strikes.
// Walk = a shuffle, the lid knocking on the floor. Wind-up = the lid swings away to the side and the stone maul goes up over his shoulder. Blow =
// the maul comes down in front of him. Death = the bones let go, the lid falls against the heap.
import * as THREE from 'three';
import { blow, clamp01, ease, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { across, beat, grasp, level, paceOf, placeIn, stepAt, toFloor, turnTo, type Gait } from './mobRig.ts';
import { bone, BONE, BONE_DEEP, crumble, deadJoints, fist, HOLLOW, iron, IRON, IRON_LIT, longBone, SHAFT, SHAFT_LIT, skull, stand, type Dead } from './undead.ts';

const HIP = 0.42;
const DEATH = 1;
const COAT: Tint = [['navy', 'slate', 0.55], 'dusk', 0.3];
const COAT_LIT: Tint = [['navy', 'steel', 0.6], 'slate', 0.2];

export const lidWarden: MobBuilder = (k) => {
  k.grade = true;
  const j = deadJoints(k, { hip: HIP, wide: 0.15, thigh: 0.18, shin: 0.17, leg: 0.05, ankle: 0.08, toe: 0.18, waist: 0.08, shoulder: [0.3, 0.32, 0.02], upper: 0.21, fore: 0.2 });
  for (const l of j.legs) {
    longBone(k, l.top, l.a, 0.055);
    k.loft(l.mid, [[-0.17, 0.15, 0.16], [-0.02, 0.17, 0.18], [0.04, 0.12, 0.12]], IRON, { ...iron, sides: 6 });
    k.loft(l.end, [[-0.08, 0.2, 0.28, 0, 0.05], [0.0, 0.17, 0.22, 0, 0.03], [0.05, 0.11, 0.11]], IRON, { ...iron, cut: 0.22 });
  }
  k.loft(j.hips, [[-0.16, 0.5, 0.36], [0.02, 0.42, 0.3], [0.08, 0.4, 0.28]], COAT, { to: COAT_LIT, outline: true });
  k.loft(j.chest, [[-0.06, 0.4, 0.28], [0.14, 0.5, 0.35], [0.34, 0.56, 0.37], [0.42, 0.34, 0.26]], COAT, { to: COAT_LIT, outline: true });
  k.loft(j.chest, [[-0.045, 0.44, 0.33], [0.025, 0.45, 0.34]], SHAFT, { mat: 'wood', to: SHAFT_LIT });
  k.box(j.chest, 0.12, 0.1, 0.05, IRON_LIT, 0, -0.01, 0.175, { r: 0, ...iron });
  const f: Dead = { ...j, ...skull(k, j.chest, [0, 0.4, 0.04], { s: 0.46, eye: 'cyan', angry: 0.28 }) };
  // The bucket helm: flat on top, a brow band, two horns of iron rivets and a stiff brush of a crest.
  k.loft(f.head, [[0.27, 0.6, 0.56], [0.33, 0.62, 0.58], [0.34, 0.54, 0.51], [0.55, 0.5, 0.47], [0.58, 0.4, 0.38]], IRON, { ...iron, cut: 0.32, at: [0, 0, -0.02], rot: [-0.06, 0, 0], outline: true });
  k.loft(f.head, [[0.54, 0.08, 0.4], [0.66, 0.1, 0.46, 0, -0.02], [0.72, 0.08, 0.34, 0, -0.05]], COAT, { to: ['sky', 'steel', 0.6], at: [0, 0, -0.02], sides: 4 });
  k.box(f.head, 0.05, 0.13, 0.05, IRON_LIT, 0, 0.3, 0.27, { r: 0, ...iron });

  for (const [i, a] of f.arms.entries()) {
    k.loft(a.top, [[-0.2, 0.15, 0.15], [0.02, 0.2, 0.2]], COAT, { to: COAT_LIT, sides: 6 });
    longBone(k, a.mid, a.b, 0.046);
    fist(k, a.end, 0.07);
    k.loft(a.top, [[-0.08, 0.26, 0.28, i ? 0.03 : -0.03], [0.04, 0.28, 0.3, i ? 0.02 : -0.02], [0.11, 0.16, 0.18]], IRON, { ...iron });
  }

  // ---- THE LID: broad at the shoulders, narrow at the foot; an iron rim, two planks, a pale cross
  const lid = k.joint(k.pose, 'lid', -0.05, 0.03, 0.37);
  k.loft(lid, [[0, 0.4, 0.09], [0.7, 0.72, 0.1], [1.0, 0.44, 0.09]], IRON, { ...iron, sides: 4, outline: true });
  for (const s of [-1, 1]) k.loft(lid, [[0.05, 0.155, 0.05], [0.69, 0.305, 0.05, s * 0.075], [0.95, 0.175, 0.05, s * 0.008]], SHAFT, { mat: 'wood', to: SHAFT_LIT, sides: 4, at: [s * 0.085, 0, 0.045] });
  k.loft(lid, [[0.22, 0.08, 0.05], [0.88, 0.09, 0.05]], BONE_DEEP, { ...bone, to: BONE, sides: 4, at: [0, 0, 0.075] });
  k.loft(lid, [[0.62, 0.36, 0.05], [0.71, 0.36, 0.05]], BONE_DEEP, { ...bone, to: BONE, sides: 4, at: [0, 0, 0.076] });
  for (const [x, y] of [[-0.29, 0.7], [0.29, 0.7], [-0.14, 0.06], [0.14, 0.06]] as const) k.gem(lid, 0.05, IRON_LIT, x, y, 0.055, { mat: 'iron' });
  k.box(lid, 0.05, 0.2, 0.05, SHAFT, -0.06, 0.6, -0.075, { r: 0 });

  // ---- the maul: +z out of the fist
  const maul = k.joint(j.arms[1]!.end, 'maul', 0, -0.05, 0.02);
  k.loft(maul, [[-0.18, 0.055, 0.055], [0.46, 0.055, 0.055]], SHAFT, { mat: 'wood', sides: 6, rot: [Math.PI / 2, 0, 0], to: SHAFT_LIT });
  k.loft(maul, [[-0.19, 0.2, 0.2], [-0.13, 0.25, 0.25], [0.13, 0.25, 0.25], [0.19, 0.2, 0.2]], ['steel', 'slate', 0.4], { mat: 'stone', to: 'silver', at: [0, 0, 0.44], outline: true });
  k.loft(maul, [[-0.05, 0.27, 0.27], [0.05, 0.27, 0.27]], IRON, { ...iron, at: [0, 0, 0.44] });

  const g: Gait = { speed: paceOf('lid_warden'), stride: 0.27, duty: 0.6, lift: 0.08 };
  const v = new THREE.Vector3();
  return {
    height: 1.55, radius: 0.46, tell: 'sky', nap: 0.62, deathS: DEATH, strikeS: 0.6, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      // The lid stays open the whole blow long and comes back last.
      const open = Math.max(w, p.strike > 0 && p.strike < 1 ? 1 - span(p.strike, 0.68, 1) : 0);
      const m = p.move * (1 - w) * (1 - hit);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 2);
      const knock = Math.abs(Math.sin(a)) * m;
      const arm = f.arms[1]!;

      f.hips.position.y += -0.05 - 0.02 * knock - 0.03 * w - 0.1 * hit - 0.03 * jar - 0.04 * p.hurt;
      f.hips.position.x += Math.sin(a) * 0.05 * m;
      f.hips.position.z += -0.05 * w + 0.12 * hit;
      f.chest.rotation.x = 0.2 + breath * 0.02 + 0.05 * m - 0.36 * w + 0.36 * hit + 0.1 * jar - 0.2 * p.hurt + tremble(p.windup, p.t, 0.02);
      f.chest.rotation.y = 0.2 * (1 - open) + 0.5 * w - 0.42 * hit;
      f.chest.rotation.z = Math.sin(a) * 0.08 * m;
      f.head.rotation.x = 0.04 - f.chest.rotation.x * 0.9 - 0.1 * w + 0.08 * hit;
      f.head.rotation.y = -f.chest.rotation.y * 0.9 + Math.sin(p.t * 0.9) * 0.22 * (1 - open) * (1 - m) + Math.sin(p.hurt * 9) * 0.4 * p.hurt;
      f.head.rotation.z = -f.chest.rotation.z;
      f.jaw.rotation.x = 0.03 + 0.5 * w + 0.3 * hit + 0.35 * p.hurt;

      // ---- the maul: low at his side, over the shoulder, down in front
      arm.top.rotation.set(0.15 - Math.sin(a) * 0.25 * m, 0, 0.3);
      arm.mid.rotation.x = -0.75;
      turnTo(arm.top, w, -2.75, 0, 0.35);
      turnTo(arm.mid, w, -0.9);
      turnTo(arm.top, hit, -1.05, 0, 0.0);
      turnTo(arm.mid, hit, -0.15);
      // Its head stays on the floor, never in it: beside him and where it struck.
      const low = toFloor(placeIn(maul, k.pose).y, 0.63, 0.14);
      level(maul, lerp(lerp(Math.min(0.3 + 0.1 * knock, low), -2.3, w), low - 0.15 * jar, hit), f.chest, arm.top, arm.mid);

      const [l, r] = [stepAt(g, u, m), stepAt(g, u + 0.5, m)];
      stand(f, HIP, [
        { x: -0.03 * open, y: l.y, z: l.z + 0.05 * w + 0.2 * hit, pitch: l.pitch },
        { x: 0.04 * w, y: r.y, z: r.z - 0.16 * w - 0.12 * hit, pitch: r.pitch + 0.35 * hit },
      ]);

      // ---- the lid: in front, knocking on the floor with each step; it leans on him when he is hit; it opens like a door
      lid.position.y += knock * 0.045 + breath * 0.005 + 0.06 * open;
      lid.position.x += Math.sin(a) * 0.03 * m - 0.42 * open;
      lid.position.z += -0.14 * open - 0.06 * p.hurt;
      lid.rotation.set(-0.06 - 0.12 * p.hurt, -1.0 * open, Math.sin(a) * 0.05 * m + 0.26 * open);
      grasp(f.arms[0]!, across(v.set(-0.06, 0.6, -0.09), lid, f.chest, k.pose), [1, 0.3, 0]);

      if (p.death > 0) {
        crumble(f, p.death, DEATH, 1);
        maul.rotation.x = lerp(maul.rotation.x, 1.57, ease(p.death / 0.4));
        // It stands a moment on its own, tips and slaps down against the heap, with one small bounce.
        const tip = clamp01((p.death - 0.1) / 0.42) ** 2.2;
        const slap = clamp01((p.death - 0.52) / 0.14);
        lid.rotation.x = lerp(lid.rotation.x, -1.02, tip) + Math.sin(slap * Math.PI) * 0.12;
        lid.position.z = lerp(lid.position.z, 0.62, tip);
        lid.position.y = lerp(lid.position.y, 0.05, tip);
      }
    },
  };
};
