// RATTLEBONES (original; round and soft after the sheet crypte.png, 24 Dec): the crypt's old doorman. Half of him is head: a round skull under a
// close dark steel cap with a rusty band, a ridge and a nose guard (24 Dec: the wide pale pot with red patches read as a toadstool); a few ribs, a belt with a pouch, mitten hands, and a chipped cleaver in his right hand.
// The helmet is too big: it lags behind every move and hops when he is hit.
// Walk = a limp: he drops onto the short leg and heaves himself over the long one. Wind-up = he steps back, swings the cleaver out wide behind him
// and holds it there, shaking. Blow = a flat sweep from one side to the other with the whole trunk behind it (the rule's cone). Hit = the skull spins
// round on its neck. Death = the bones let go and the skull rolls out in front.
import { blow, ease, lerp, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, level, paceOf, stepAt, turnTo, type Gait } from './mobRig.ts';
import type { Lump } from './blob.ts';
import { BONE, BONE_DEEP, bone, crumble, deadJoints, fist, HOLLOW, iron, IRON_LIT, longBone, SHAFT, SHAFT_LIT, skull, stand, type Dead } from './undead.ts';

const HIP = 0.31;
export const WINE: Tint = ['crimson', 'plum', 0.2];
export const WINE_LIT: Tint = ['red', 'crimson', 0.3];
const DEATH = 1;

const RUST: Tint = ['walnut', 'crimson', 0.15];
const RUST_LIT: Tint = ['walnut', 'rust', 0.4];
/** The helmet: darker than the bones, and its rust dull brown: red spots on a pale dome are a toadstool. */
const STEEL: Tint = [['dusk', 'gold', 0.17], 'ink', 0.38]; // a touch of gold takes the purple out: dark neutral steel
const STEEL_LIT: Tint = [['steel', 'gold', 0.12], 'ink', 0.32];
const DULL: Tint = ['walnut', 'night', 0.45];
const DULL_LIT: Tint = [['walnut', 'oak', 0.3], 'night', 0.3];

export const rattlebones: MobBuilder = (k) => {
  k.grade = k.round = true;
  const j = deadJoints(k, { hip: HIP, wide: 0.11, thigh: 0.125, shin: 0.12, leg: 0.045, ankle: 0.07, toe: 0.14, waist: 0.07, shoulder: [0.205, 0.215, 0.01], upper: 0.15, fore: 0.14 });
  for (const l of j.legs) {
    longBone(k, l.top, l.a, 0.046, { sides: 4 });
    longBone(k, l.mid, l.b, 0.044, { sides: 4 });
    k.lump(l.end, 0.16, 0.13, 0.22, BONE_DEEP, 0, -0.01, 0.035, { ...bone, to: BONE, n: 2.5, seg: [7, 4] });
  }
  // The belt: a rag of leather, a buckle and a pouch at his side.
  k.loft(j.hips, [[-0.07, 0.2, 0.17], [-0.01, 0.3, 0.23], [0.06, 0.27, 0.2]], RUST, { to: RUST_LIT, sides: 6 });
  k.loft(j.hips, [[-0.07, 0.09, 0.06], [-0.01, 0.12, 0.08], [0.045, 0.1, 0.06]], SHAFT, { to: SHAFT_LIT, at: [0.08, -0.025, 0.12], rot: [0, 0.35, 0], sides: 6 });
  k.box(j.hips, 0.07, 0.065, 0.03, IRON_LIT, -0.03, 0.01, 0.115, { r: 0, ...iron });
  // The trunk: a dark hollow, three round hoops of rib and a breastbone.
  k.lump(j.chest, 0.26, 0.3, 0.18, HOLLOW, 0, 0.115, 0, { seg: [6, 4], outline: false });
  for (const [y, w, d] of [[0.045, 0.27, 0.2], [0.125, 0.34, 0.24], [0.21, 0.38, 0.25]] as const) k.lump(j.chest, w, 0.062, d, BONE, 0, y, 0, { ...bone, n: 2.6, seg: [8, 4], rot: [0.08, 0, 0] });
  k.box(j.chest, 0.05, 0.19, 0.035, BONE, 0, 0.13, 0.12, { ...bone, r: 0, rot: [-0.12, 0, 0] });
  const f: Dead = { ...j, ...skull(k, j.chest, [0, 0.255, 0.03], 0.58) };

  // ---- the helmet: a dented pot, rust, a riveted band with a seam plate over the brow
  // 24 Dec, seen from the crypt's camera (above): lower, smaller and pushed to the back of his head, so the brow, both sockets and the teeth are free.
  const helm = k.joint(f.head, 'helm', 0, 0.4, -0.06);
  const pot: Lump = { balls: [[0, 0, 0, 0.3, 0.215, 0.295]], melt: 0.05, from: [0, 0, 0] };
  k.lump(helm, 0.6, 0.43, 0.59, STEEL, 0, 0, 0, { ...iron, to: STEEL_LIT, n: 2, seg: [11, 5], cut: 0.56, outline: true });
  for (const [dir, size, turn] of [[[0.7, 0.6, 0.4], [0.2, 0.14], 0.4], [[-0.6, 0.6, -0.6], [0.2, 0.22], 1.1]] as const) k.patch(helm, pot, dir, size, DULL, { to: DULL_LIT, turn, n: 3, ragged: 0.2, lift: 0.01 });
  k.turn(helm, [[0.25, -0.045], [0.312, -0.05], [0.316, 0.025], [0.28, 0.045]], DULL, 0, 0, 0, { sides: 11, to: DULL_LIT, outline: false });
  // The nose guard over the brow and the ridge from front to back: a helmet, not a hat.
  k.box(helm, 0.07, 0.13, 0.045, STEEL_LIT, 0, -0.045, 0.312, { ...iron, r: 0.02 });
  k.lump(helm, 0.075, 0.5, 0.64, STEEL_LIT, 0, 0, 0, { ...iron, cut: 0.56, n: 2, seg: [6, 5] }); // it follows the dome, just proud of it
  for (const a of [-0.75, 0.75, 3.14]) k.gem(helm, 0.026, IRON_LIT, Math.sin(a) * 0.316, -0.008, Math.cos(a) * 0.316, { mat: 'iron' });

  for (const a of j.arms) {
    longBone(k, a.top, a.a, 0.04, { sides: 4 });
    longBone(k, a.mid, a.b, 0.04, { sides: 4 });
    fist(k, a.end, 0.066);
  }
  // The cleaver runs along +z out of the fist; its edge looks down.
  const blade = k.joint(j.arms[1]!.end, 'blade', 0, -0.045, 0.02);
  k.tube(blade, [[0, 0, -0.15], [0, 0, 0.2]], [0.032, 0.03], SHAFT, { sides: 5, mat: 'wood', to: SHAFT_LIT });
  k.lump(blade, 0.09, 0.14, 0.05, RUST, 0, 0, 0.19, { ...iron, to: RUST_LIT, seg: [6, 4] });
  k.loft(blade, [[0.2, 0.05, 0.13, 0, 0.0], [0.4, 0.06, 0.23, 0, -0.02], [0.64, 0.055, 0.27, 0, -0.01], [0.74, 0.04, 0.15, 0, 0.05]], IRON_LIT, { mat: 'iron', to: 'silver', cut: 0.3, rot: [Math.PI / 2, 0, 0], outline: true });

  const g: Gait = { speed: paceOf('skeleton'), stride: 0.23, duty: 0.6, lift: 0.075 };
  return {
    height: 1.32, radius: 0.38, tell: 'red', nap: 0.62, deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const m = p.move * (1 - w) * (1 - hit);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 2.1);
      const [free, sword] = [f.arms[0]!, f.arms[1]!];

      // ---- the body: the limp is a drop once per step round, onto the short leg
      f.hips.position.y += -0.01 + (Math.cos(a - 0.9) * 0.02 - 0.035) * m - 0.035 * w - 0.05 * hit - 0.02 * jar - 0.03 * p.hurt;
      f.hips.position.x += Math.sin(a) * 0.035 * m;
      f.hips.position.z += -0.07 * w + 0.15 * hit;
      f.hips.rotation.y = Math.sin(a) * 0.14 * m;
      f.chest.rotation.x = 0.06 + breath * 0.02 + 0.13 * m - 0.12 * w + 0.25 * hit + 0.1 * jar - 0.3 * p.hurt + tremble(p.windup, p.t, 0.02);
      f.chest.rotation.y = -Math.sin(a) * 0.2 * m + 0.6 * w - 0.8 * hit;
      f.chest.rotation.z = Math.cos(a - 0.9) * 0.09 * m + 0.1 * w - 0.12 * hit;
      f.chest.position.y += breath * 0.008;

      // ---- the head stays on you while the trunk turns; the jaw rattles now and then
      f.head.rotation.x = -0.02 - 0.6 * f.chest.rotation.x - 0.05 * w + 0.12 * hit + Math.sin(a * 2 + 1) * 0.04 * m;
      f.head.rotation.y = -f.chest.rotation.y * 0.85 + Math.sin(p.t * 0.7) * 0.28 * (1 - m) * (1 - w) * (1 - hit);
      f.head.rotation.z = -f.chest.rotation.z * 0.8 + Math.sin(p.t * 1.1) * 0.07;
      f.jaw.rotation.x = Math.max(0, Math.sin(p.t * 19)) * (Math.sin(p.t * 1.3) > 0.75 ? 0.22 : 0.02) + 0.5 * w + 0.28 * hit + 0.4 * p.hurt;
      if (p.hurt > 0) f.head.rotation.y -= (1 - (1 - p.hurt) ** 2) * Math.PI * 2;

      // ---- the cleaver: carried low at his side, its tip behind him (24 Dec: held out in front it lay in the doll he stands next to and hid his own face), clear of the helmet, RAISED high over the helmet, then a chop down across the front; the empty arm stays at his side
      sword.top.rotation.set(0.1 + Math.sin(a) * 0.3 * m, 0, 0.5);
      sword.mid.rotation.x = -0.35 + Math.sin(a + 0.6) * 0.12 * m;
      turnTo(sword.top, w, -2.55, 0, 0.62);
      turnTo(sword.mid, w, -0.45);
      turnTo(sword.top, hit, -1.38, 0, 0.12);
      turnTo(sword.mid, hit, -0.12);
      // Its tip lags behind the hand and catches up after the hit.
      level(blade, lerp(lerp(-3.5 + Math.sin(a * 2) * 0.08 * m + breath * 0.04, -1.85, w), 0.0 - 0.1 * jar, hit), f.chest, sword.top, sword.mid);
      blade.rotation.x = lerp(blade.rotation.x, 1.45, hit);
      blade.rotation.y = 0.5 * (1 - w) * (1 - hit);
      blade.rotation.z = 0;

      free.top.rotation.set(0.12 - Math.sin(a) * 0.55 * m, 0, -0.22);
      free.mid.rotation.x = -0.45 - 0.2 * m;
      turnTo(free.top, w, 0.2, 0, -0.3);
      turnTo(free.top, hit, 0.3, 0, -0.32);

      // ---- feet: he steps back for the wind-up and into the blow
      const [l, r] = [stepAt(g, u, m), stepAt(g, u + 0.5, m)];
      stand(f, HIP, [
        { x: -0.02 * w, y: l.y * 0.7, z: l.z + 0.06 * w + 0.15 * hit, pitch: l.pitch },
        { x: 0.05 * w, y: r.y, z: r.z - 0.13 * w - 0.07 * hit, pitch: r.pitch + 0.3 * hit },
      ]);

      // The helmet comes a moment after the head, tips over his eyes in the blow and jumps when he is hit.
      const rattle = Math.sin(a * 2 - 0.8) * m;
      helm.position.y += 0.012 * Math.abs(rattle) + 0.09 * Math.sin(Math.min(1, p.hurt * 1.4) * Math.PI) + 0.03 * jar;
      helm.rotation.set(-0.36 + 0.05 * rattle - 0.16 * w + 0.2 * hit + 0.1 * jar, 0.05 * Math.sin(p.t * 0.7 - 0.5), 0.07 + 0.05 * Math.sin(a - 0.7) * m + 0.03 * Math.sin(p.t * 1.1 - 0.6) - 0.1 * w);
      crumble(f, p.death, DEATH, 0.8);
      if (p.death > 0) blade.rotation.x = lerp(blade.rotation.x, 1.57, ease(p.death / 0.4));
    },
  };
};
