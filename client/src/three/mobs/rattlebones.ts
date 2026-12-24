// RATTLEBONES (original; carved anew 24 Dec): the crypt's old doorman. A skull too big for its body under a kettle helm with one bent horn, a
// torn wine-red scarf, one iron shoulder, and a cleaver as long as he is that he carries over it like a porter.
// Walk = a limp: he drops onto the short leg and heaves himself over the long one. Wind-up = he steps back, swings the cleaver out wide behind him
// and holds it there, shaking. Blow = a flat sweep from one side to the other with the whole trunk behind it (the rule's cone). Hit = the skull spins
// round on its neck. Death = the bones let go and the skull rolls out in front.
import { blow, ease, lerp, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, level, paceOf, stepAt, turnTo, type Gait } from './mobRig.ts';
import { BONE, BONE_DEEP, bone, crumble, deadJoints, fist, HOLLOW, iron, IRON, IRON_LIT, longBone, SHAFT, SHAFT_LIT, skull, stand, type Dead } from './undead.ts';

const HIP = 0.43;
export const WINE: Tint = [['crimson', 'night', 0.34], 'plum', 0.12];
export const WINE_LIT: Tint = [['crimson', 'night', 0.1], 'rose', 0.12];
const DEATH = 1;

export const rattlebones: MobBuilder = (k) => {
  k.grade = true;
  const j = deadJoints(k, { hip: HIP, wide: 0.13, thigh: 0.19, shin: 0.18, leg: 0.05, ankle: 0.08, toe: 0.19, waist: 0.09, shoulder: [0.27, 0.32, 0.01], upper: 0.2, fore: 0.19 });
  for (const l of j.legs) {
    longBone(k, l.top, l.a, 0.052);
    longBone(k, l.mid, l.b, 0.048);
    k.loft(l.end, [[-0.08, 0.19, 0.29, 0, 0.055], [-0.01, 0.17, 0.24, 0, 0.035], [0.05, 0.1, 0.11, 0, -0.01]], BONE_DEEP, { ...bone, to: BONE, cut: 0.22 });
  }
  k.loft(j.hips, [[-0.08, 0.2, 0.17], [0.01, 0.37, 0.25], [0.07, 0.3, 0.2]], BONE_DEEP, { ...bone, to: BONE });
  // The trunk: a dark hollow with three broad hoops of rib and a breastbone.
  k.loft(j.chest, [[-0.06, 0.13, 0.13, 0, -0.02], [0.04, 0.26, 0.2], [0.2, 0.38, 0.28], [0.36, 0.34, 0.24]], HOLLOW, {});
  for (const [y, w, d] of [[0.055, 0.33, 0.25], [0.155, 0.43, 0.32], [0.26, 0.48, 0.35]] as const) k.loft(j.chest, [[y - 0.032, w * 0.95, d * 0.95], [y + 0.034, w, d]], BONE, { ...bone, rot: [0.1, 0, 0], outline: y > 0.2 });
  k.box(j.chest, 0.08, 0.27, 0.05, BONE, 0, 0.165, 0.175, { ...bone, r: 0, rot: [-0.18, 0, 0] });
  const f: Dead = { ...j, ...skull(k, j.chest, [0, 0.4, 0.05], { s: 0.52, eye: 'red' }) };

  // The kettle helm: a dented bowl, a heavy brim, a rivet band and the horn.
  k.loft(f.head, [[0.32, 0.6, 0.57], [0.44, 0.56, 0.53], [0.53, 0.38, 0.36], [0.57, 0.14, 0.13]], IRON, { ...iron, cut: 0.32, rot: [-0.1, 0, 0], at: [0, 0, -0.03], outline: true });
  k.loft(f.head, [[0.305, 0.72, 0.69], [0.35, 0.74, 0.71], [0.375, 0.6, 0.57]], IRON, { mat: 'iron', to: IRON, cut: 0.32, rot: [-0.1, 0, 0], at: [0, 0, -0.03] });
  k.tube(f.head, [[-0.26, 0.42, 0], [-0.42, 0.45, 0], [-0.5, 0.58, 0.01], [-0.45, 0.72, 0.03]], [0.085, 0.07, 0.048, 0.006], BONE_DEEP, { sides: 5, to: 'white', mat: 'wax', outline: true });

  // The scarf: a thick roll, a knot and two torn tails behind.
  k.loft(j.chest, [[0.32, 0.36, 0.32, 0, 0.02], [0.375, 0.47, 0.42, 0, 0.03], [0.44, 0.3, 0.27, 0, 0.03]], WINE, { to: WINE_LIT });
  const tails = [-1, 1].map((t) => {
    const o = k.joint(j.chest, `tail${t}`, t * 0.09, 0.39, -0.17);
    k.cloth(o, { w: 0.13, foot: 0.2, h: t < 0 ? 0.36 : 0.26, rags: [0.02, 0.1, 0.0], fold: 0.02 }, WINE, 0, 0, 0, { to: WINE_LIT });
    return o;
  });

  for (const [i, a] of j.arms.entries()) {
    longBone(k, a.top, a.a, 0.044);
    longBone(k, a.mid, a.b, 0.042);
    fist(k, a.end, 0.07);
    if (i) {
      k.loft(a.top, [[-0.1, 0.27, 0.27, 0.02], [0.02, 0.3, 0.3, 0.02], [0.11, 0.17, 0.18, -0.01]], IRON, { ...iron, outline: true });
      k.spike(a.top, 0.045, 0.16, BONE_DEEP, 0.09, 0.05, 0, { rot: [0, 0, -0.75], sides: 4, to: 'white' });
    } else k.loft(a.mid, [[-0.15, 0.13, 0.13], [-0.04, 0.16, 0.16]], WINE, { sides: 6, to: WINE_LIT });
  }
  // The cleaver runs along +z out of the fist; its edge looks down.
  const blade = k.joint(j.arms[1]!.end, 'blade', 0, -0.05, 0.02);
  k.box(blade, 0.055, 0.06, 0.36, SHAFT, 0, 0, 0.02, { r: 0, mat: 'wood', to: SHAFT_LIT });
  k.box(blade, 0.08, 0.09, 0.07, IRON, 0, 0, -0.18, { r: 0, ...iron });
  k.box(blade, 0.1, 0.17, 0.06, IRON, 0, 0, 0.2, { r: 0, ...iron });
  k.loft(blade, [[0.22, 0.075, 0.2, 0, 0.0], [0.46, 0.08, 0.3, 0, -0.005], [0.78, 0.075, 0.34, 0, 0.0], [0.9, 0.06, 0.2, 0, 0.06]], IRON_LIT, { mat: 'iron', to: 'silver', sides: 4, rot: [Math.PI / 2, 0, 0], outline: true });
  k.loft(blade, [[0.24, 0.02, 0.05, 0, 0.1], [0.46, 0.022, 0.07, 0, 0.16], [0.78, 0.022, 0.07, 0, 0.185]], 'white', { mat: 'iron', sides: 4, rot: [Math.PI / 2, 0, 0] });

  const g: Gait = { speed: paceOf('skeleton'), stride: 0.4, duty: 0.6, lift: 0.1 };
  return {
    height: 1.55, radius: 0.38, tell: 'red', nap: 0.62, deathS: DEATH, strikeS: 0.5, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const m = p.move * (1 - w) * (1 - hit);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 2.1);
      const [free, sword] = [f.arms[0]!, f.arms[1]!];

      // ---- the body: the limp is a drop once per step round, onto the short leg
      f.hips.position.y += -0.02 + (Math.cos(a - 0.9) * 0.03 - 0.015) * m - 0.055 * w - 0.085 * hit - 0.03 * jar - 0.05 * p.hurt;
      f.hips.position.x += Math.sin(a) * 0.035 * m;
      f.hips.position.z += -0.07 * w + 0.15 * hit;
      f.hips.rotation.y = Math.sin(a) * 0.14 * m;
      f.chest.rotation.x = 0.06 + breath * 0.02 + 0.13 * m - 0.12 * w + 0.25 * hit + 0.1 * jar - 0.3 * p.hurt + tremble(p.windup, p.t, 0.02);
      f.chest.rotation.y = -Math.sin(a) * 0.2 * m + 0.95 * w - 1.0 * hit;
      f.chest.rotation.z = Math.cos(a - 0.9) * 0.09 * m + 0.1 * w - 0.12 * hit;
      f.chest.position.y += breath * 0.008;

      // ---- the head stays on you while the trunk turns; the jaw rattles now and then
      f.head.rotation.x = -0.02 - 0.6 * f.chest.rotation.x - 0.05 * w + 0.12 * hit + Math.sin(a * 2 + 1) * 0.04 * m;
      f.head.rotation.y = -f.chest.rotation.y * 0.85 + Math.sin(p.t * 0.7) * 0.28 * (1 - m) * (1 - w) * (1 - hit);
      f.head.rotation.z = -f.chest.rotation.z * 0.8 + Math.sin(p.t * 1.1) * 0.07;
      f.jaw.rotation.x = Math.max(0, Math.sin(p.t * 19)) * (Math.sin(p.t * 1.3) > 0.75 ? 0.22 : 0.02) + 0.5 * w + 0.28 * hit + 0.4 * p.hurt;
      if (p.hurt > 0) f.head.rotation.y -= (1 - (1 - p.hurt) ** 2) * Math.PI * 2;

      // ---- the cleaver: over the shoulder, then out wide at shoulder height, then flat round the front
      sword.top.rotation.set(0.25 + Math.sin(a) * 0.12 * m, 0, 0.52);
      sword.mid.rotation.x = -2.0 + Math.sin(a + 0.6) * 0.08 * m;
      turnTo(sword.top, w, 0.1, 0, 1.45);
      turnTo(sword.mid, w, -0.25);
      turnTo(sword.top, hit, -1.38, 0, 0.12);
      turnTo(sword.mid, hit, -0.12);
      // Its tip lags behind the hand and catches up after the hit.
      level(blade, lerp(lerp(-2.15 + Math.sin(a * 2) * 0.05 * m, 0.05, w), 0.12 + 0.18 * jar, hit), f.chest, sword.top, sword.mid);
      blade.rotation.x = lerp(blade.rotation.x, 1.45, Math.max(w, hit));
      blade.rotation.z = 0;

      free.top.rotation.set(0.12 - Math.sin(a) * 0.55 * m, 0, -0.22);
      free.mid.rotation.x = -0.45 - 0.2 * m;
      turnTo(free.top, w, -1.15, 0, -0.35);
      turnTo(free.mid, w, -0.55);
      turnTo(free.top, hit, 0.85, 0, -0.7);

      // ---- feet: he steps back for the wind-up and into the blow
      const [l, r] = [stepAt(g, u, m), stepAt(g, u + 0.5, m)];
      stand(f, HIP, [
        { x: -0.02 * w, y: l.y * 0.7, z: l.z + 0.08 * w + 0.26 * hit, pitch: l.pitch },
        { x: 0.05 * w, y: r.y, z: r.z - 0.2 * w - 0.1 * hit, pitch: r.pitch + 0.3 * hit },
      ]);

      tails.forEach((o, i) => {
        o.rotation.set(0.16 - f.chest.rotation.x + 0.55 * m + Math.sin(p.t * 5.5 + i * 1.4) * (0.05 + 0.12 * m) + 0.75 * hit, 0, (i ? 0.12 : -0.12) + Math.sin(p.t * 3.4 + i) * 0.05 - 0.5 * w + 0.6 * hit);
      });
      crumble(f, p.death, DEATH, 1);
      if (p.death > 0) blade.rotation.x = lerp(blade.rotation.x, 1.57, ease(p.death / 0.4));
    },
  };
};
