// THE BONE KING (boss, MOBS 22 DEC): twice as broad as he needs to be, hunched under his own crown. A furnace burns where his heart was
// and shows through the ribs; old skulls sit on his shoulders; the cape is torn; his mace is somebody's gravestone on a pole, chained on.
// Walk = a stomp that shakes the cape. Wind-ups per move: MELEE = the stone goes back over one shoulder; SLAM = both hands, high over
// the crown, up on his toes; RAIN = he leans on the mace, head thrown back, the free claw raised and the furnace flaring. Blow = the
// chop. Death = he sinks to his knees, then the bones let go and the crown rolls.
import { anticipate, ease, lash, lerp, span, tremble, type MobBuilder } from './mobKit.ts';
import { bonesFall, bonesWalk, buildBones, skullOn } from './rattlebones.ts';

const KING_SCALE = 1.4;

export const boneKing: MobBuilder = (k) => {
  k.grade = true;
  const f = buildBones(k, 'orange', 1.05);
  // The crown: a heavy band, seven uneven tines, one broken.
  k.turn(f.head, [[0.29, 0], [0.335, 0.02], [0.33, 0.13], [0.27, 0.13], [0.27, 0.0]], 'tan', 0, 0.43, -0.01, { sides: 11, outline: false, to: 'gold' });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const h = i === 2 ? 0.1 : i === 0 ? 0.36 : i % 2 ? 0.25 : 0.2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    k.tube(f.head, [[x * 0.31, 0.53, z * 0.31 - 0.01], [x * 0.36, 0.55 + h * 0.6, z * 0.36 - 0.01], [x * 0.39, 0.55 + h, z * 0.39 - 0.01]], [0.085, 0.055, i === 2 ? 0.045 : 0.01], 'gold', { sides: 4, outline: false, to: 'butter' });
  }
  k.lump(f.head, 0.55, 0.3, 0.55, 'crimson', 0, 0.55, -0.01, { n: 2.4, seg: [9, 4], cut: 0.5, outline: false, to: 'red' });
  k.gem(f.head, 0.075, 'red', 0, 0.5, 0.325, { layer: 'glow' });
  // The beard: three plaited tails.
  for (const [x, l] of [[-0.09, 0.2], [0, 0.3], [0.09, 0.2]] as const) k.tube(f.jaw, [[x, -0.08, 0.2], [x * 1.1, -0.08 - l * 0.6, 0.25], [x * 0.8, -0.1 - l, 0.23]], [0.065, 0.055, 0.012], 'steel', { mat: 'plain', sides: 4, to: 'white', outline: false });
  // The furnace behind the ribs.
  const heart = k.joint(f.chest, 'heart', 0, 0.27, 0.08);
  k.lump(heart, 0.3, 0.24, 0.23, 'orange', 0, 0, 0, { layer: 'glow', seg: [7, 4], to: 'gold' });
  // The fur collar: a lumpy ruff.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.lump(f.chest, 0.23, 0.17, 0.2, 'steel', Math.sin(a) * 0.31, 0.44 + Math.cos(a) * -0.03, Math.cos(a) * 0.22 - 0.03, { mat: 'plain', seg: [6, 3], to: 'silver', outline: false });
  }
  // D17 CRYPT 3: the ARMOUR pieces each sit on their own joint (armor_<id>, ids = shared BOSS_ARMOR_PIECES) so crypt/boss3d.ts can
  // hide one and drop a copy of it with a clatter when a phase begins.
  for (const s of [-1, 1]) {
    const pad = k.joint(f.chest, s < 0 ? 'armor_pauldron_l' : 'armor_pauldron_r', s * 0.45, 0.45, 0);
    k.lump(pad, 0.4, 0.3, 0.42, 'dusk', 0, 0, 0, { n: 2.6, seg: [9, 5], cut: 0.62, outline: false, rot: [0, 0, -s * 0.25], to: 'steel' });
    k.turn(pad, [[0.17, 0], [0.225, 0.02], [0.2, 0.05], [0.13, 0.07]], 'tan', s * 0.01, -0.05, 0, { sides: 9, outline: false, rot: [0, 0, -s * 0.25], to: 'gold' });
    // An old skull looks out over each shoulder.
    k.lump(pad, 0.21, 0.19, 0.2, 'sand', s * 0.05, 0.14, 0.05, { seg: [7, 4], outline: false, to: 'cream' });
    for (const e of [-1, 1]) k.lump(pad, 0.06, 0.065, 0.04, 'outline', s * 0.05 + e * 0.045, 0.14, 0.145, { seg: [5, 3], outline: false });
    k.tube(pad, [[s * 0.13, 0.06, -0.06], [s * 0.27, 0.15, -0.08], [s * 0.3, 0.28, -0.08]], [0.06, 0.04, 0.008], 'steel', { sides: 4, outline: false, to: 'white' });
  }
  const plate = k.joint(f.chest, 'armor_breastplate', 0, 0.12, 0.13);
  k.box(plate, 0.46, 0.14, 0.13, 'dusk', 0, 0, 0.02, { r: 0.045, outline: false, to: 'steel' });
  k.box(plate, 0.5, 0.045, 0.15, 'gold', 0, 0.075, 0.02, { r: 0.018, outline: false });
  k.spike(plate, 0.08, 0.13, 'gold', 0, 0.07, 0.08, { rot: [0.25, 0, 0], sides: 4, outline: false });
  const belt = k.joint(f.chest, 'armor_belt', 0, -0.01, 0);
  k.turn(belt, [[0.03, -0.05], [0.235, -0.03], [0.235, 0.05], [0.03, 0.07]], 'walnut', 0, 0, 0, { sides: 9, outline: false, to: 'oak' });
  k.lump(belt, 0.17, 0.15, 0.09, 'gold', 0, 0, 0.22, { n: 3, seg: [6, 4], outline: false, to: 'butter' });
  k.sheet(belt, [[-0.13, 0], [0.13, 0], [0.15, -0.27], [0.06, -0.2], [0, -0.33], [-0.07, -0.21], [-0.14, -0.29]], 'crimson', 0, -0.02, 0.2, { to: 'red' });
  // The cape in two joints, so the hem lags behind.
  const cape = k.joint(f.chest, 'cape', 0, 0.42, -0.2);
  k.box(cape, 0.82, 0.44, 0.06, 'crimson', 0, -0.2, -0.02, { r: 0.025, taper: 0.8, to: 'red' });
  const hem = k.joint(cape, 'hem', 0, -0.4, -0.02);
  k.sheet(hem, [[-0.41, 0.02], [0.41, 0.02], [0.5, -0.4], [0.36, -0.27], [0.27, -0.47], [0.13, -0.31], [0.02, -0.5], [-0.14, -0.3], [-0.25, -0.46], [-0.36, -0.3], [-0.51, -0.44]], 'plum', 0, 0, 0, { to: 'crimson' });
  // The mace: a gravestone on a pole.
  const mace = k.joint(f.hands[1]!, 'mace', 0.02, 0, 0.02);
  k.tube(mace, [[0, 0, -0.3], [0, 0, 0.55]], [0.045, 0.045], 'walnut', { sides: 6, outline: false, to: 'oak' });
  k.box(mace, 0.4, 0.17, 0.36, 'slate', 0, 0, 0.62, { r: 0.03, outline: false, to: 'silver' });
  k.lump(mace, 0.4, 0.17, 0.38, 'slate', 0, 0, 0.8, { n: 3.2, seg: [8, 5], outline: false, to: 'silver' });
  for (const s of [-1, 1]) {
    k.box(mace, 0.045, 0.016, 0.27, 'night', 0, s * 0.088, 0.74, { outline: false, r: 0 });
    k.box(mace, 0.17, 0.016, 0.045, 'night', 0, s * 0.088, 0.79, { outline: false, r: 0 });
  }
  k.tube(mace, [[-0.21, 0.1, 0.52], [0.0, 0.12, 0.6], [0.21, 0.1, 0.66]], [0.03, 0.03, 0.03], 'dusk', { sides: 4, outline: false, to: 'steel' });
  k.tube(mace, [[-0.21, -0.1, 0.66], [0.0, -0.12, 0.6], [0.21, -0.1, 0.52]], [0.03, 0.03, 0.03], 'dusk', { sides: 4, outline: false, to: 'steel' });
  k.pose.scale.setScalar(KING_SCALE);
  const DEATH = 1.8;
  return {
    height: 2.35, radius: 0.72, tell: 'orange', nap: 0.7, deathS: DEATH, flinch: true,
    animate(p) {
      const step = bonesWalk(f, p, 5.2, 0.09);
      f.legs.forEach((leg, i) => {
        leg.position.x += i ? 0.07 : -0.07;
        leg.scale.set(1.35, 1, 1.35);
      });
      // Wide and hunched: the head hangs forward between the shoulders.
      f.chest.scale.set(f.chest.scale.x * 1.16, f.chest.scale.y, f.chest.scale.z * 1.12);
      f.chest.rotation.x += 0.13;
      f.head.position.z += 0.08;
      f.head.rotation.x = -0.22;
      f.head.scale.set(1 / 1.16, 1, 1 / 1.12);
      const hit = lash(p.strike);
      const w = anticipate(p.windup) * (1 - hit);
      const slam = p.act === 'slam' ? 1 : 0;
      const rain = p.act === 'rain' ? 1 : 0;
      const [free, swing] = [f.arms[0]!, f.arms[1]!];
      const [freeE, swingE] = [f.elbows[0]!, f.elbows[1]!];
      // At rest the stone stands on the floor beside him; walking he drags it.
      swing.rotation.set(-0.2 + step * 0.1, 0, 0.42);
      swingE.rotation.x = -0.35;
      mace.rotation.x = lerp(0.72, 0.6, p.move);
      free.rotation.x = -0.15 - step * 0.45;
      free.rotation.z = -0.42;
      if (rain) {
        free.rotation.x = lerp(free.rotation.x, -2.75, w);
        free.rotation.z = lerp(free.rotation.z, -0.45 + Math.sin(p.t * 16) * 0.05, w);
        freeE.rotation.x = lerp(freeE.rotation.x, -0.25, w);
        f.head.rotation.x -= 0.45 * w;
        f.chest.rotation.x -= 0.25 * w;
      } else {
        swing.rotation.x = lerp(swing.rotation.x, -2.85, w);
        swing.rotation.z = lerp(swing.rotation.z, slam ? -0.12 : 0.55, w);
        swingE.rotation.x = lerp(swingE.rotation.x, slam ? -0.15 : -0.7, w);
        mace.rotation.x = lerp(mace.rotation.x, slam ? 0.35 : 0.75, w);
        free.rotation.x = lerp(free.rotation.x, slam ? -2.75 : -1.2, w);
        free.rotation.z = lerp(free.rotation.z, slam ? 0.3 : -0.3, w);
        f.chest.rotation.x -= (0.36 + 0.08 * slam) * w;
        f.chest.rotation.y += (slam ? 0 : -0.5) * w;
        f.head.rotation.x += 0.36 * w;
        k.pose.position.y += 0.08 * slam * w;
        f.chest.position.y += 0.05 * w;
      }
      f.chest.rotation.x += tremble(p.windup, p.t, 0.022);
      if (hit > 0) {
        if (rain) free.rotation.x = lerp(free.rotation.x, -0.7, hit);
        else {
          swing.rotation.x = lerp(swing.rotation.x, -0.72, hit);
          swing.rotation.z = lerp(swing.rotation.z, 0, hit);
          swingE.rotation.x = lerp(swingE.rotation.x, 0, hit);
          mace.rotation.x = lerp(mace.rotation.x, 0.3, hit);
          if (slam) free.rotation.x = lerp(free.rotation.x, -0.8, hit);
          f.chest.rotation.y += 0.35 * hit * (1 - slam);
          f.legs[0]!.rotation.x -= 0.5 * hit;
          k.pose.position.z += 0.16 * hit;
        }
        f.chest.rotation.x += 0.42 * hit;
      }
      // STUCK (his blow missed, or his armour just fell): down over the mace, one knee bent, the crown hanging, the furnace wide open.
      const stuck = p.dazed * (1 - w) * (1 - hit);
      if (stuck > 0) {
        f.chest.rotation.x += 0.5 * stuck;
        f.chest.position.y -= 0.17 * stuck;
        f.hips.position.y -= 0.14 * stuck;
        f.legs[0]!.rotation.x -= 0.55 * stuck;
        f.legs[1]!.rotation.x += 0.5 * stuck;
        f.head.rotation.x += 0.42 * stuck;
        f.head.rotation.z += Math.sin(p.t * 4) * 0.13 * stuck;
        swing.rotation.x = lerp(swing.rotation.x, -0.95, stuck);
        free.rotation.x = lerp(free.rotation.x, 0.35, stuck);
        f.jaw.rotation.x += 0.35 * stuck;
      }
      f.jaw.rotation.x += 0.5 * w + 0.3 * p.hurt;
      f.head.rotation.z += Math.sin(p.hurt * 11) * 0.3 * p.hurt;
      heart.scale.setScalar((1 + Math.sin(p.t * 5) * 0.05 + 0.2 * w + 0.35 * w * rain + 0.55 * stuck * (0.75 + 0.25 * Math.sin(p.t * 11))) * (1 - span(p.death, 0.35, 0.6) * 0.99));
      cape.rotation.x = 0.1 + Math.sin(p.t * 1.8) * 0.04 + 0.3 * p.move + 0.25 * w - 0.05 * hit;
      hem.rotation.x = Math.sin(p.t * 1.8 - 0.9) * 0.08 + 0.3 * p.move + Math.sin(p.t * 10.4) * 0.09 * p.move + 0.35 * hit;
      hem.rotation.y = step * 0.12;
      if (p.death > 0) {
        // Down on his knees first, then everything lets go.
        const kneel = ease(p.death / 0.32);
        const gone = Math.max(0, (p.death - 0.36) / 0.64);
        f.chest.position.y -= 0.24 * kneel;
        f.hips.position.y -= 0.24 * kneel;
        f.legs.forEach((leg) => {
          leg.rotation.x = lerp(leg.rotation.x, 1.35, kneel);
          leg.position.y -= 0.24 * kneel;
        });
        f.chest.rotation.x += 0.3 * kneel;
        f.head.rotation.x += 0.3 * kneel;
        mace.rotation.x = lerp(mace.rotation.x, 0.35, kneel);
        bonesFall(f, gone, DEATH * 0.64);
        cape.rotation.x = lerp(cape.rotation.x, 0, ease(gone / 0.4));
        cape.position.y -= 0.34 * ease(gone / 0.4);
        hem.rotation.x = lerp(hem.rotation.x, 1.45, ease(gone / 0.4));
        cape.scale.y = lerp(1, 0.5, ease(gone / 0.4));
      }
    },
  };
};
