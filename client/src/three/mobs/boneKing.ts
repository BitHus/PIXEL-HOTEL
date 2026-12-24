// THE BONE KING (boss; carved anew 24 Dec, ideas from the sheet mobs-crypt: the bone knight's plates and the custodian's hollow chest). A
// mountain of a skeleton: shoulders three times as wide as his hips, arms down to his knees, a small angry skull hung low between them under a
// tall crown. His chest is an open cage of thick ribs with one cold light in it. His hammer is somebody's gravestone on a pole; it stands on the
// floor beside him because even he will not carry it for nothing.
// Walk = a stomp, the stone dragged behind. MELEE = the stone goes back over one shoulder and comes down in front. SLAM = both fists on the pole,
// high over the crown, up on his toes, straight down. RAIN = he leans on the stone, head thrown back, one claw calling to the ceiling; the blow
// tears it down. STUCK = down on one knee over the pole, the cage wide open. Death = the light goes out, he falls to his knees, the bones let go.
// The ARMOUR pieces each sit on their own joint (armor_<id>, ids = shared BOSS_ARMOR_PIECES): crypt/boss3d.ts hides one and drops a copy of it.
import { blow, clamp01, ease, HIT, lerp, span, tremble, type MobBuilder, type Tint } from './mobKit.ts';
import { beat, level, paceOf, placeIn, stepAt, toFloor, turnTo, type Gait } from './mobRig.ts';
import { WINE, WINE_LIT } from './rattlebones.ts';
import { BONE, BONE_DEEP, BONE_LIT, bone, crumble, deadJoints, HOLLOW, iron, IRON, longBone, SHAFT, SHAFT_LIT, skull, stand, type Dead } from './undead.ts';

const HIP = 0.6;
const DEATH = 1.8;
/** Old gold: a dull metal, no glow. */
const CROWN: Tint = [['tan', 'gold', 0.45], 'slate', 0.22];
const CROWN_LIT: Tint = [['gold', 'butter', 0.45], 'silver', 0.25];
const STONE: Tint = ['steel', 'slate', 0.45];
const STONE_LIT: Tint = ['silver', 'steel', 0.3];
const stone = { mat: 'stone', to: STONE_LIT } as const;

export const boneKing: MobBuilder = (k) => {
  k.grade = true;
  const j = deadJoints(k, { hip: HIP, wide: 0.25, thigh: 0.27, shin: 0.25, leg: 0.08, ankle: 0.11, toe: 0.3, waist: 0.12, shoulder: [0.6, 0.6, 0.06], upper: 0.36, fore: 0.38 });
  for (const l of j.legs) {
    longBone(k, l.top, l.a, 0.09);
    longBone(k, l.mid, l.b, 0.085);
    // A shin plate and a foot like a paving stone.
    k.loft(l.mid, [[-0.22, 0.17, 0.1, 0, 0.06], [-0.05, 0.24, 0.12, 0, 0.075], [0.06, 0.13, 0.08, 0, 0.08]], IRON, { ...iron });
    k.loft(l.end, [[-0.11, 0.33, 0.45, 0, 0.08], [-0.01, 0.3, 0.38, 0, 0.05], [0.07, 0.17, 0.18, 0, -0.02]], BONE_DEEP, { ...bone, to: BONE, cut: 0.22 });
  }
  k.loft(j.hips, [[-0.13, 0.26, 0.24], [0.0, 0.52, 0.38], [0.11, 0.42, 0.32]], BONE_DEEP, { ...bone, to: BONE });

  // ---- the trunk: a dark hollow under a huge yoke of shoulder, three thick ribs a side that do not meet in front
  k.loft(j.chest, [[-0.08, 0.26, 0.24, 0, -0.04], [0.1, 0.5, 0.36, 0, -0.06], [0.38, 0.76, 0.42, 0, -0.06], [0.56, 0.8, 0.4, 0, -0.02]], HOLLOW);
  k.loft(j.chest, [[0.5, 1.02, 0.42, 0, 0.0], [0.62, 1.16, 0.54, 0, 0.01], [0.76, 0.72, 0.42, 0, -0.02]], BONE_DEEP, { ...bone, to: BONE, outline: true });
  for (const t of [-1, 1]) for (const [y, w, z] of [[0.44, 0.47, 0.32], [0.28, 0.42, 0.31], [0.13, 0.33, 0.27]] as const)
    k.tube(j.chest, [[t * w * 0.7, y + 0.07, -0.2], [t * w, y + 0.02, 0.03], [t * w * 0.78, y - 0.04, z - 0.04], [t * 0.15, y - 0.065, z + 0.03]], [0.055, 0.068, 0.068, 0.045], BONE, { sides: 5, ...bone });
  const heart = k.joint(j.chest, 'heart', 0, 0.3, 0.17);
  k.gem(heart, 0.12, 'cyan', 0, 0, 0, { layer: 'glow', to: 'white' });
  const halo = k.halo(heart, 0.3, 'cyan', 0.2, 0, 0, 0.12);

  const f: Dead = { ...j, ...skull(k, j.chest, [0, 0.62, 0.3], { s: 0.58, eye: 'cyan', angry: 0.42 }) };
  // ---- the crown: a heavy band, five tines of unequal height, one broken off
  const crown = k.joint(f.head, 'crown', 0, 0.44, -0.01);
  k.loft(crown, [[-0.05, 0.62, 0.58], [0.0, 0.67, 0.63], [0.09, 0.66, 0.62], [0.1, 0.52, 0.48]], CROWN, { mat: 'brass', to: CROWN_LIT, cut: 0.3 });
  for (const [a, h] of [[0, 0.4], [1.05, 0.26], [2.1, 0.32], [3.14, 0.24], [4.19, 0.3], [5.24, 0.09]] as const) {
    const [x, z] = [Math.sin(a) * 0.29, Math.cos(a) * 0.27];
    k.loft(crown, [[0.04, 0.2, 0.1], [0.1 + h * 0.45, 0.15, 0.08, 0, 0.02], [0.1 + h, h < 0.1 ? 0.13 : 0.015, h < 0.1 ? 0.06 : 0.015, 0, 0.045]], CROWN, { mat: 'brass', to: CROWN_LIT, sides: 4, at: [x, 0, z], rot: [0, a, 0] });
  }
  k.gem(crown, 0.07, 'cyan', 0, 0.09, 0.325, { layer: 'glow' });

  // ---- the arms: thick bones, a cuff of plates, fists like boulders
  for (const [i, a] of j.arms.entries()) {
    const t = i ? 1 : -1;
    longBone(k, a.top, a.a, 0.1);
    longBone(k, a.mid, a.b, 0.09);
    k.loft(a.mid, [[-0.33, 0.27, 0.27], [-0.2, 0.31, 0.3], [-0.06, 0.22, 0.22]], IRON, { ...iron });
    k.spike(a.mid, 0.06, 0.18, BONE_DEEP, t * 0.12, -0.16, -0.04, { rot: [0, 0, -t * 1.2], sides: 4, to: BONE_LIT, mat: 'wax' });
    k.loft(a.end, [[-0.23, 0.24, 0.25, 0, 0.02], [-0.11, 0.33, 0.33], [0.04, 0.22, 0.22]], BONE, { ...bone, cut: 0.24 });
    for (const x of [-0.095, 0, 0.095]) k.box(a.end, 0.08, 0.17, 0.07, BONE_LIT, x, -0.13, 0.165, { r: 0, ...bone });
  }

  // ---- armour: left shoulder = a stack of plates with three horns; right shoulder = an old helm that still has somebody in it
  const padL = k.joint(j.chest, 'armor_pauldron_l', -0.62, 0.66, 0.02);
  k.loft(padL, [[-0.16, 0.42, 0.5, -0.05], [-0.03, 0.54, 0.6, -0.04], [0.14, 0.42, 0.46, 0], [0.22, 0.2, 0.22, 0.04]], IRON, { ...iron, cut: 0.3, rot: [0, 0, 0.3], outline: true });
  k.loft(padL, [[-0.2, 0.5, 0.56, -0.07], [-0.12, 0.58, 0.64, -0.06]], CROWN, { mat: 'brass', to: CROWN_LIT, cut: 0.3, rot: [0, 0, 0.3] });
  for (const [x, y, z, h, r] of [[-0.2, 0.08, 0.13, 0.3, 0.85], [-0.12, 0.17, -0.03, 0.42, 0.5], [-0.22, 0.05, -0.17, 0.26, 0.95]] as const) k.loft(padL, [[0, 0.17, 0.17], [h * 0.5, 0.12, 0.12, 0.02], [h, 0.012, 0.012, 0.09]], BONE_DEEP, { sides: 6, at: [x, y, z], rot: [0, 0, r], to: BONE_LIT, mat: 'wax' });
  const padR = k.joint(j.chest, 'armor_pauldron_r', 0.62, 0.66, 0.02);
  k.loft(padR, [[-0.16, 0.42, 0.5, 0.05], [-0.03, 0.54, 0.6, 0.04], [0.1, 0.44, 0.48, 0], [0.16, 0.3, 0.32, -0.02]], IRON, { ...iron, cut: 0.3, rot: [0, 0, -0.3], outline: true });
  k.loft(padR, [[-0.2, 0.5, 0.56, 0.07], [-0.12, 0.58, 0.64, 0.06]], CROWN, { mat: 'brass', to: CROWN_LIT, cut: 0.3, rot: [0, 0, -0.3] });
  k.loft(padR, [[0.08, 0.2, 0.22, 0, 0.02], [0.17, 0.3, 0.28], [0.27, 0.28, 0.28], [0.33, 0.16, 0.16]], BONE_DEEP, { ...bone, to: BONE, at: [0.05, 0, 0.02], rot: [0, 0.35, -0.12] });
  for (const e of [-1, 1]) k.box(padR, 0.085, 0.09, 0.05, HOLLOW, 0.1 + e * 0.07, 0.2, 0.155 - e * 0.025, { r: 0, rot: [0, 0.35, -0.12] });
  const plate = k.joint(j.chest, 'armor_breastplate', 0, 0.06, 0.18);
  k.loft(plate, [[-0.13, 0.2, 0.1, 0, 0.0], [-0.02, 0.5, 0.17, 0, 0.02], [0.07, 0.56, 0.17, 0, 0.02]], IRON, { ...iron });
  k.loft(plate, [[0.05, 0.6, 0.2, 0, 0.02], [0.1, 0.6, 0.2, 0, 0.02]], CROWN, { mat: 'brass', to: CROWN_LIT });
  const belt = k.joint(j.chest, 'armor_belt', 0, -0.1, 0);
  k.loft(belt, [[-0.06, 0.5, 0.42], [0.05, 0.5, 0.42]], SHAFT, { mat: 'wood', to: SHAFT_LIT });
  k.loft(belt, [[-0.09, 0.14, 0.07], [0.01, 0.22, 0.08], [0.08, 0.14, 0.07]], CROWN, { mat: 'brass', to: CROWN_LIT, at: [0, 0, 0.22], sides: 6 });
  k.cloth(belt, { w: 0.3, foot: 0.36, h: 0.2, rags: [0.02, 0.09, 0.04, 0.12, 0.0], fold: 0.015 }, WINE, 0, -0.03, 0.22, { to: WINE_LIT });

  // ---- the cape: a torn collar on the yoke, a cloth in two lengths so the hem lags behind
  k.loft(j.chest, [[0.66, 0.96, 0.5, 0, -0.1], [0.76, 0.86, 0.42, 0, -0.12], [0.92, 0.6, 0.2, 0, -0.22]], WINE, { to: WINE_LIT, cut: 0.3 });
  const cape = k.joint(j.chest, 'cape', 0, 0.7, -0.33);
  k.cloth(cape, { w: 0.98, foot: 1.14, h: 0.52, rags: [0, 0, 0, 0, 0, 0, 0], bow: 0.13, fold: 0.03, thick: 0.05 }, WINE, 0, 0, 0, { to: WINE_LIT });
  const hem = k.joint(cape, 'hem', 0, -0.49, 0);
  k.cloth(hem, { w: 1.12, foot: 1.32, h: 0.4, rags: [0.14, 0, 0.2, 0.04, 0.16, 0.02, 0.18], bow: 0.13, fold: 0.045, thick: 0.045 }, [WINE, 'ink', 0.35], 0, 0, 0, { to: WINE });

  // ---- the hammer: +z out of the fist to a gravestone, cross and crack, chained on
  const mace = k.joint(j.arms[1]!.end, 'mace', 0, -0.1, 0.03);
  k.loft(mace, [[-0.4, 0.09, 0.09], [0.52, 0.09, 0.09]], SHAFT, { mat: 'wood', sides: 6, rot: [Math.PI / 2, 0, 0], to: SHAFT_LIT });
  k.box(mace, 0.13, 0.13, 0.08, IRON, 0, 0, -0.4, { r: 0, ...iron });
  k.loft(mace, [[0.36, 0.52, 0.24], [0.8, 0.52, 0.24], [0.93, 0.38, 0.23], [0.98, 0.18, 0.2]], STONE, { ...stone, cut: 0.16, rot: [Math.PI / 2, 0, 0], outline: true });
  k.loft(mace, [[0.33, 0.6, 0.31], [0.42, 0.6, 0.31]], STONE, { ...stone, cut: 0.16, rot: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    k.box(mace, 0.075, 0.02, 0.36, 'night', 0, s * 0.118, 0.7, { r: 0 });
    k.box(mace, 0.24, 0.02, 0.075, 'night', 0, s * 0.118, 0.76, { r: 0 });
  }

  const g: Gait = { speed: paceOf('bone_king'), stride: 0.66, duty: 0.62, lift: 0.15 };
  return {
    height: 2.35, radius: 0.72, tell: 'red', nap: 0.7, deathS: DEATH, strikeS: 0.85, flinch: true,
    animate(p) {
      const { w, hit, jar } = blow(p);
      const [slam, rain] = [p.act === 'slam' ? 1 : 0, p.act === 'rain' ? 1 : 0];
      const melee = 1 - slam - rain;
      const calm = (1 - w) * (1 - hit);
      const stuck = p.dazed * calm;
      const m = p.move * calm * (1 - stuck);
      const u = beat(g, p.t);
      const a = u * Math.PI * 2;
      const breath = Math.sin(p.t * 1.7);
      // Every foot that comes down shakes him: a short dip twice a round.
      const thud = Math.exp(-(((u * 2) % 1) + 1) % 1 * 5) * m;
      const [free, arm] = [f.arms[0]!, f.arms[1]!];
      // Down on his knees first, then everything lets go.
      const kneel = ease(p.death / 0.24);
      const gone = clamp01((p.death - 0.34) / 0.66);

      // ---- the body
      f.hips.position.x += Math.sin(a) * 0.07 * m;
      f.hips.position.y += -0.03 + breath * 0.006 - 0.05 * thud + 0.03 * m - w * (0.09 * melee - 0.05 * slam + 0.05 * rain) - hit * (0.1 * melee + 0.09 * slam + 0.08 * rain) - 0.05 * jar - 0.26 * stuck - 0.04 * p.hurt - 0.3 * kneel;
      f.hips.position.z += -0.12 * w * (1 - rain) + 0.2 * hit * melee + 0.05 * hit * slam;
      f.hips.rotation.y = Math.sin(a) * 0.12 * m;
      f.chest.rotation.x = 0.2 + breath * 0.025 + 0.06 * m + 0.07 * thud
        + w * (-0.34 * melee - 0.42 * slam - 0.42 * rain) + hit * (0.22 * melee + 0.3 * slam + 0.2 * rain) + 0.12 * jar + 0.26 * stuck - 0.22 * p.hurt + 0.28 * kneel + tremble(p.windup, p.t, 0.018);
      f.chest.rotation.y = -Math.sin(a) * 0.13 * m + melee * (0.6 * w - 0.45 * hit) - rain * 0.25 * w + Math.sin(p.hurt * 7) * 0.12 * p.hurt;
      f.chest.rotation.z = Math.cos(a) * 0.07 * m + 0.06 * w * melee - 0.12 * stuck;
      const lean = f.chest.rotation.x;

      // ---- the head hangs low and never leaves you; in the rain it is thrown back
      f.head.rotation.x = 0.12 - 0.85 * lean + 0.1 * hit + 0.3 * stuck + 0.45 * kneel - rain * (0.55 * w - 0.3 * hit) - 0.25 * p.hurt + 0.05 * thud;
      f.head.rotation.y = -f.chest.rotation.y * 0.8 + Math.sin(p.t * 0.55) * 0.3 * calm * (1 - m) * (1 - stuck);
      f.head.rotation.z = -f.chest.rotation.z + Math.sin(p.t * 4) * 0.1 * stuck + Math.sin(p.hurt * 9) * 0.22 * p.hurt;
      f.jaw.rotation.x = 0.04 + 0.03 * breath + 0.5 * w + 0.35 * hit + 0.3 * stuck + 0.4 * p.hurt + 0.4 * kneel;

      // ---- the hammer arm: the stone stands beside him; walking he drags it behind
      arm.top.rotation.set(-0.42 - lean * 0.7 + 0.03 * breath, 0, 0.24);
      arm.mid.rotation.x = -0.62;
      turnTo(arm.top, m, 0.5 - lean * 0.6 + Math.sin(a) * 0.08, 0, 0.34);
      turnTo(arm.mid, m, -0.25);
      let pitch = lerp(1.2, 2.45 + Math.sin(a * 2) * 0.03, m);
      // Up: over one shoulder, or straight over the crown with both fists.
      if (!rain) {
        turnTo(arm.top, w, slam ? -2.75 : -2.55, 0, slam ? -0.12 : 0.36);
        turnTo(arm.mid, w, slam ? -0.55 : -1.0);
        pitch = lerp(pitch, slam ? -1.95 : -2.35, w);
        turnTo(arm.top, hit, slam ? -1.0 : -1.05, 0, slam ? -0.3 : -0.1);
        turnTo(arm.mid, hit, -0.12);
      }
      free.top.rotation.set(-0.1 - lean * 0.75 - Math.sin(a) * 0.4 * m + 0.04 * breath, 0, -0.26 - 0.03 * breath);
      free.mid.rotation.x = -0.42 - 0.12 * m;
      if (rain) {
        turnTo(free.top, w, -2.7 + Math.sin(p.t * 15) * 0.03, 0, -0.5);
        turnTo(free.mid, w, -0.3);
        turnTo(free.top, hit, -0.75, 0, -0.15);
        turnTo(free.mid, hit, -0.35);
      } else {
        turnTo(free.top, w, slam ? -2.7 : -1.25, 0, slam ? 0.14 : -0.55);
        turnTo(free.mid, w, slam ? -0.6 : -0.7);
        turnTo(free.top, hit, slam ? -1.0 : 0.55, 0, slam ? 0.42 : -0.6);
        turnTo(free.mid, hit, slam ? -0.15 : -0.5);
      }
      // Stuck, and at the end: both hang on the pole.
      const hang = Math.max(stuck, kneel);
      turnTo(arm.top, hang, -0.75 - lean * 0.5, 0, 0.15);
      turnTo(arm.mid, hang, -0.75);
      turnTo(free.top, hang, 0.1 - lean, 0, -0.3);
      turnTo(free.mid, hang, -0.3);
      for (const [i, l] of f.arms.entries()) l.top.rotation.x += (i ? -0.25 : 0.35) * p.hurt;
      // The stone lies ON the floor wherever the fist is: beside him, behind him, and where it struck (there it jumps once).
      const low = toFloor(placeIn(mace, k.pose).y, 0.99, 0.13);
      pitch = lerp(pitch, low - 0.1 * jar, Math.max(hit * (1 - rain), hang, !rain && p.strike >= HIT ? 1 - 2 * m : 0));
      pitch = lerp(pitch, m > 0.5 ? Math.PI - low : low, (1 - hit * (1 - rain)) * (1 - w * (1 - rain)) * (1 - hang) * Math.abs(m * 2 - 1));
      level(mace, pitch, f.chest, arm.top, arm.mid);
      mace.rotation.z = -arm.top.rotation.z * (1 - w) * (1 - hit);

      // ---- the feet: a wide stance; he steps back to lift and forward to strike; up on his toes for the slam
      const [l, r] = [stepAt(g, u, m), stepAt(g, u + 0.5, m)];
      const toes = slam * w;
      stand(f, HIP, [
        { x: -0.03 * w, y: l.y + 0.05 * toes, z: l.z + melee * (0.12 * w + 0.36 * hit) + 0.22 * stuck + 0.05 * hit * slam, pitch: l.pitch + 0.45 * toes },
        { x: 0.05 * w, y: r.y + 0.05 * toes + 0.05 * Math.max(stuck, kneel), z: r.z - melee * (0.2 * w + 0.16 * hit) - 0.26 * stuck - 0.3 * kneel, pitch: r.pitch + 0.45 * toes + 0.4 * melee * hit + 0.9 * Math.max(stuck, kneel) },
      ]);

      // ---- the cold light: it beats, flares with a wind-up, lies open when he is stuck, goes out first
      const alive = 1 - span(p.death, 0.05, 0.3);
      const pulse = 1 + Math.max(0, Math.sin(p.t * 3.4)) * 0.12 + 0.35 * w + 0.4 * w * rain + 0.6 * stuck * (0.8 + 0.2 * Math.sin(p.t * 11));
      heart.scale.setScalar(Math.max(0.001, pulse * alive));
      heart.rotation.y = p.t * 0.9;
      halo.visible = alive > 0.02;

      // ---- the cape hangs down his back and lies on it when he bends; its hem is always late
      cape.rotation.x = Math.max(0.1, 0.24 - lean * 0.5) + breath * 0.02 + 0.16 * m + 0.05 * thud + 0.12 * w + 0.04 * hit + 0.12 * jar;
      hem.rotation.x = Math.sin(p.t * 1.7 - 0.9) * 0.05 + 0.24 * m + Math.sin(a * 2 - 1.2) * 0.12 * m - 0.2 * lean + 0.25 * hit + 0.3 * jar;
      cape.rotation.z = -f.chest.rotation.z * 0.8;
      hem.rotation.y = -Math.sin(a - 0.7) * 0.1 * m;
      if (gone > 0) {
        crumble(f, gone, DEATH * 0.66, 1.5);
        const drop = ease(gone / 0.4);
        cape.rotation.x = lerp(cape.rotation.x, 0.9, drop);
        hem.rotation.x = lerp(hem.rotation.x, 0.5, drop);
        cape.position.y -= 0.3 * drop;
        belt.scale.y = 1 - 0.7 * drop;
        mace.rotation.x = lerp(mace.rotation.x, 1.5, drop);
        // The crown jumps up and comes down askew.
        crown.position.y += Math.sin(Math.PI * clamp01(gone / 0.5)) * 0.22;
        crown.rotation.z = drop * 0.28;
      }
    },
  };
};
