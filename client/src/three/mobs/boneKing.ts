// THE BONE KING (boss): much bigger and wider than anything else: a tall gold crown, a red cape with a pale fur collar, huge
// shoulder skulls and a stone slam-hammer. Wind-up (the slam): both arms lift the hammer high over the crown and the body rears back.
import { boneCollapse, boneFrame, boneIdle } from './boneParts.ts';
import { anticipate, ease, fall, lerp, tremble, type MobBuilder } from './mobKit.ts';

const KING_SCALE = 1.4;

export const boneKing: MobBuilder = (k) => {
  const f = boneFrame(k, { bone: 'cream', shade: 'sand', eye: 'orange', ribs: true });
  // Crown: a band, five tall points, gems.
  k.box(f.head, 0.52, 0.13, 0.44, 'gold', 0, 0.45, 0, { r: 0.045, soft: true });
  for (const [x, z, h] of [[-0.21, 0.15, 0.19], [0, 0.18, 0.27], [0.21, 0.15, 0.19], [-0.19, -0.15, 0.17], [0.19, -0.15, 0.17]] as const) {
    k.spike(f.head, 0.075, h, 'gold', x, 0.49, z, { sides: 4 });
    k.gem(f.head, 0.035, 'butter', x, 0.49 + h, z);
  }
  k.gem(f.head, 0.065, 'red', 0, 0.45, 0.232, { layer: 'glow' });
  for (const s of [-1, 1]) k.gem(f.head, 0.04, 'cyan', s * 0.16, 0.45, 0.228, { layer: 'glow' });
  // A long pale beard of three blocks.
  k.box(f.jaw, 0.26, 0.13, 0.07, 'silver', 0, -0.1, 0.16, { r: 0.035 });
  k.box(f.jaw, 0.15, 0.13, 0.06, 'silver', 0, -0.2, 0.17, { r: 0.03, taper: 1.5 });
  // Fur collar, belt, skull-capped shoulders.
  k.box(f.chest, 0.68, 0.15, 0.42, 'white', 0, 0.43, -0.03, { r: 0.07, soft: true });
  for (const x of [-0.24, -0.08, 0.1, 0.25]) k.box(f.chest, 0.045, 0.07, 0.03, 'ink', x, 0.43, 0.178, { outline: false });
  // D17 CRYPT 3: the ARMOUR pieces each sit on their own joint (armor_<id>, ids = shared BOSS_ARMOR_PIECES) so crypt/boss3d.ts can
  // hide one and drop a copy of it with a clatter when a phase begins.
  for (const s of [-1, 1]) {
    const pad = k.joint(f.chest, s < 0 ? 'armor_pauldron_l' : 'armor_pauldron_r', s * 0.42, 0.46, -0.02);
    k.box(pad, 0.28, 0.24, 0.3, 'slate', 0, 0, 0, { r: 0.1, rot: [0, 0, -s * 0.2] });
    k.spike(pad, 0.07, 0.2, 'silver', s * 0.05, 0.09, 0, { rot: [0, 0, -s * 0.6] });
  }
  const plate = k.joint(f.chest, 'armor_breastplate', 0, 0.26, 0.16);
  k.box(plate, 0.46, 0.26, 0.06, 'slate', 0, 0, 0, { r: 0.04 });
  k.box(plate, 0.5, 0.04, 0.07, 'gold', 0, 0.13, 0.005, { r: 0.015, outline: false });
  const belt = k.joint(f.chest, 'armor_belt', 0, 0.07, 0);
  k.box(belt, 0.4, 0.1, 0.28, 'gold', 0, 0, 0, { r: 0.035 });
  k.gem(belt, 0.06, 'red', 0, 0, 0.15, { layer: 'glow' });
  // The cape: its own joint so it can sway.
  const cape = k.joint(f.chest, 'cape', 0, 0.43, -0.19);
  k.box(cape, 0.66, 0.84, 0.08, 'crimson', 0, -0.4, -0.04, { r: 0.035, taper: 0.7, rot: [0.1, 0, 0] });
  k.box(cape, 0.86, 0.11, 0.1, 'white', 0, -0.8, -0.085, { r: 0.045 });
  for (const s of [-1, 1]) k.box(cape, 0.1, 0.76, 0.2, 'crimson', s * 0.38, -0.4, 0.02, { r: 0.04, rot: [0, 0, s * 0.14] });
  // The slam hammer in the right hand.
  const hammer = k.joint(f.hands[1]!, 'hammer', 0.04, 0, 0.03);
  k.bar(hammer, [0, 0, -0.14], [0, 0, 0.6], 0.085, 'walnut');
  k.box(hammer, 0.44, 0.34, 0.3, 'slate', 0, 0, 0.66, { r: 0.09, soft: true });
  for (const s of [-1, 1]) k.box(hammer, 0.09, 0.4, 0.36, 'gold', s * 0.14, 0, 0.66, { r: 0.03 });
  k.box(hammer, 0.11, 0.11, 0.06, 'orange', 0, 0, 0.82, { layer: 'glow' });
  k.pose.scale.setScalar(KING_SCALE);
  return {
    height: 2.4, radius: 0.72, tell: 'orange',
    animate(p) {
      boneIdle(f, p);
      f.legs.forEach((leg, i) => {
        leg.rotation.x *= 0.6;
        leg.position.x += i ? 0.04 : -0.04;
      });
      const w = anticipate(p.windup);
      cape.rotation.x = Math.sin(p.t * 1.8) * 0.04 + 0.14 * p.move + 0.3 * w;
      const swing = f.arms[1]!;
      // Idle: the hammer rests head-down beside him.
      swing.rotation.x = lerp(swing.rotation.x - 0.5, -2.75, w);
      swing.rotation.z = lerp(swing.rotation.z + 0.28, 0.05, w);
      hammer.rotation.x = lerp(0.72, 0.6, w);
      const other = f.arms[0]!;
      other.rotation.x = lerp(other.rotation.x - 0.1, -2.7, w);
      other.rotation.z = lerp(other.rotation.z - 0.15, 0.25, w);
      f.chest.rotation.x = -0.28 * w + tremble(p.windup, p.t, 0.03);
      f.chest.position.y += 0.07 * w;
      f.head.rotation.x = 0.22 * w;
      f.jaw.rotation.x += 0.55 * w;
      k.pose.position.y += Math.abs(tremble(p.windup, p.t, 0.04));
      boneCollapse(f, p.death);
      if (p.death > 0) {
        const d = ease(p.death / 0.65);
        hammer.rotation.x = lerp(hammer.rotation.x, 1.55, d);
        cape.rotation.x = lerp(cape.rotation.x, -0.3, d);
        // The crown stays on the rolling skull; the cape settles under the pile.
        fall(cape, p.death, { rx: 0.1 });
      }
    },
  };
};
