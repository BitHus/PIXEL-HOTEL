// The upright dead, each with its own silhouette: Rattlebones (bare bones, red headband, a huge notched cleaver),
// Ash Bowman (a tall pointed red hood and a big bow), Lid Warden (hides behind a coffin lid), Bell Keeper (a bell-shaped green
// robe, no legs, a big golden bell held high on a crook).
import { boneCollapse, boneFrame, boneIdle } from './boneParts.ts';
import { anticipate, ease, fall, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

/**
 * Idle: crouched behind the coffin lid (front hits do nothing). Wind-up: the lid swings away to its left side and the other
 * arm lifts a stone-headed maul: the opening is visible.
 */
export const lidWarden: MobBuilder = (k) => {
  const f = boneFrame(k, { bone: 'cream', shade: 'sand', eye: 'cyan', ribs: false });
  k.box(f.chest, 0.52, 0.42, 0.32, 'navy', 0, 0.22, 0, { r: 0.1 });
  k.box(f.chest, 0.54, 0.09, 0.34, 'gold', 0, 0.06, 0, { r: 0.03 });
  for (const s of [-1, 1]) k.box(f.chest, 0.24, 0.17, 0.3, 'steel', s * 0.3, 0.42, 0, { r: 0.07, rot: [0, 0, -s * 0.25] });
  // A pot helmet with a flat brim and a crest.
  k.box(f.head, 0.54, 0.19, 0.46, 'steel', 0, 0.42, 0, { r: 0.085 });
  k.box(f.head, 0.6, 0.06, 0.52, 'slate', 0, 0.335, 0, { r: 0.028 });
  k.box(f.head, 0.09, 0.2, 0.32, 'sky', 0, 0.56, -0.02, { r: 0.04 });
  // THE LID: coffin shaped (narrow foot, wide shoulders, narrower head), dark wood, iron rim, a pale carved cross.
  const lid = k.joint(k.pose, 'lid', -0.06, 0.04, 0.38);
  k.box(lid, 0.4, 0.68, 0.11, 'walnut', 0, 0.34, 0, { r: 0.04, taper: 1.55 });
  k.box(lid, 0.62, 0.32, 0.11, 'walnut', 0, 0.83, 0, { r: 0.04, taper: 0.68 });
  k.box(lid, 0.3, 0.55, 0.04, 'clay', 0, 0.37, 0.065, { r: 0.015, taper: 1.5, outline: false });
  k.box(lid, 0.47, 0.25, 0.04, 'clay', 0, 0.81, 0.065, { r: 0.015, taper: 0.68, outline: false });
  k.box(lid, 0.09, 0.56, 0.04, 'silver', 0, 0.55, 0.095, { outline: false });
  k.box(lid, 0.3, 0.09, 0.04, 'silver', 0, 0.7, 0.095, { outline: false });
  for (const [x, y] of [[-0.14, 0.1], [0.14, 0.1], [-0.24, 0.72], [0.24, 0.72], [-0.15, 0.94], [0.15, 0.94]] as const) k.box(lid, 0.065, 0.065, 0.05, 'steel', x, y, 0.075, { outline: false });
  const maul = k.joint(f.hands[1]!, 'maul', 0.02, 0, 0.02);
  k.box(maul, 0.07, 0.07, 0.46, 'oak', 0, 0, 0.15);
  k.box(maul, 0.24, 0.24, 0.22, 'steel', 0, 0, 0.42, { r: 0.06 });
  return {
    height: 1.55, radius: 0.46, tell: 'sky',
    animate(p) {
      boneIdle(f, p);
      const w = anticipate(p.windup);
      f.chest.position.y -= 0.05 * (1 - w);
      f.chest.rotation.x = lerp(0.1, -0.18, w) + tremble(p.windup, p.t);
      lid.position.y += Math.abs(Math.sin(p.t * 8)) * 0.04 * p.move + Math.sin(p.t * 2.2) * 0.012;
      lid.position.x += -0.5 * w;
      lid.position.z += -0.22 * w;
      lid.rotation.y = -0.4 * w;
      lid.rotation.z = 0.36 * w;
      const hold = f.arms[0]!;
      hold.rotation.x = lerp(-1.1, -0.6, w);
      hold.rotation.z = lerp(0.18, -0.85, w);
      const swing = f.arms[1]!;
      swing.rotation.x = lerp(swing.rotation.x - 0.2, -2.8, w);
      swing.rotation.z = lerp(swing.rotation.z + 0.12, 0.45, w);
      maul.rotation.x = lerp(0.35, 0.85, w);
      f.jaw.rotation.x += 0.4 * w;
      boneCollapse(f, p.death);
      // The lid topples over backwards onto the pile.
      fall(lid, p.death, { x: -0.1, y: 0.16, z: 0.55, rx: 1.45, rz: 0.25, ry: 0.2 });
      if (p.death > 0) maul.rotation.x = lerp(maul.rotation.x, 1.5, ease(p.death / 0.6));
    },
  };
};

/** Wind-up: both hands lift the bell high and swing it wide; sound rings spread from it. */
export const bellKeeper: MobBuilder = (k) => {
  // The robe is one bell shape: it floats (no legs).
  const robe = k.joint(k.pose, 'robe', 0, 0, 0);
  k.box(robe, 0.63, 0.07, 0.55, 'gold', 0, 0.12, 0, { r: 0.03 });
  k.box(robe, 0.62, 0.6, 0.54, 'forest', 0, 0.45, 0, { r: 0.15, soft: true, taper: 0.62 });
  k.box(robe, 0.13, 0.56, 0.04, 'sand', 0, 0.45, 0.232, { rot: [-0.17, 0, 0], outline: false });
  const chest = k.joint(robe, 'chest', 0, 0.72, 0);
  k.box(chest, 0.48, 0.2, 0.38, 'pine', 0, 0.06, 0, { r: 0.09 });
  const head = k.joint(chest, 'head', 0, 0.16, 0.02);
  k.box(head, 0.4, 0.36, 0.34, 'pine', 0, 0.18, -0.02, { r: 0.13, soft: true });
  k.box(head, 0.27, 0.23, 0.05, 'ink', 0, 0.16, 0.145, { r: 0.09, outline: false });
  k.eyes(head, 0.18, 0.176, 0.065, 0.06, 'butter');
  k.box(head, 0.17, 0.2, 0.08, 'silver', 0, -0.03, 0.18, { r: 0.04, taper: 1.7 });
  // A tall soft cap with a drooping tip.
  k.box(head, 0.28, 0.24, 0.26, 'forest', 0, 0.45, -0.04, { r: 0.07, taper: 0.55 });
  k.box(head, 0.3, 0.06, 0.28, 'gold', 0, 0.36, -0.04);
  k.box(head, 0.1, 0.22, 0.1, 'forest', 0.07, 0.62, -0.1, { rot: [-0.5, 0, -0.75] });
  k.box(head, 0.09, 0.09, 0.09, 'gold', 0.16, 0.64, -0.17);
  // The crook that holds the bell, and the bell itself (a swinging joint).
  const staff = k.joint(chest, 'staff', 0.37, 0.04, 0.14);
  k.box(staff, 0.12, 0.12, 0.12, 'sand', 0, 0, 0);
  k.bar(staff, [0, -0.52, 0], [0, 0.52, 0], 0.065, 'walnut');
  k.bar(staff, [0, 0.52, 0], [0.31, 0.64, 0.03], 0.065, 'walnut');
  const bell = k.joint(staff, 'bell', 0.31, 0.62, 0.03);
  k.box(bell, 0.04, 0.09, 0.04, 'dusk', 0, -0.04, 0, { outline: false });
  k.box(bell, 0.2, 0.13, 0.2, 'butter', 0, -0.13, 0, { r: 0.064 });
  k.box(bell, 0.32, 0.23, 0.32, 'gold', 0, -0.27, 0, { r: 0.07, soft: true, taper: 0.62 });
  k.box(bell, 0.43, 0.08, 0.43, 'gold', 0, -0.4, 0, { r: 0.035 });
  k.box(bell, 0.1, 0.12, 0.1, 'walnut', 0, -0.49, 0);
  const other = k.joint(chest, 'arm', -0.28, 0.1, 0.05);
  k.box(other, 0.17, 0.34, 0.17, 'forest', -0.03, -0.14, 0, { rot: [0, 0, -0.2], taper: 0.75 });
  k.box(other, 0.11, 0.11, 0.11, 'sand', -0.07, -0.34, 0);
  const waves = [0, 1].map((i) => {
    const wave = k.joint(chest, `wave${i}`, 0.68, 0.36, 0.17);
    for (const s of [-1, 1]) {
      k.bar(wave, [s * 0.27, -0.1, 0], [s * 0.33, 0.04, 0], 0.045, 'butter', { layer: 'glow' });
      k.bar(wave, [s * 0.33, 0.04, 0], [s * 0.27, 0.18, 0], 0.045, 'butter', { layer: 'glow' });
    }
    return wave;
  });
  return {
    height: 1.55, radius: 0.4, tell: 'butter',
    animate(p) {
      const w = anticipate(p.windup);
      robe.position.y += 0.05 + Math.sin(p.t * 2) * 0.03 + Math.abs(Math.sin(p.t * 6)) * 0.04 * p.move;
      robe.rotation.z = Math.sin(p.t * 3) * 0.05 * p.move;
      robe.rotation.x = 0.1 * p.move;
      head.rotation.z = Math.sin(p.t * 1.3) * 0.08;
      staff.position.y += 0.22 * w;
      staff.position.x -= 0.04 * w;
      staff.rotation.z = lerp(-0.08, 0.12, w);
      bell.rotation.z = Math.sin(p.t * 2) * 0.12 + Math.sin(p.t * 14) * 0.85 * span(p.windup, 0.1, 0.5);
      bell.scale.setScalar(1 + 0.22 * w);
      other.rotation.z = lerp(-0.1, -2.5, w);
      other.rotation.x = -0.3 * w;
      head.rotation.x = -0.18 * w;
      chest.rotation.x = tremble(p.windup, p.t);
      waves.forEach((wave, i) => {
        const phase = (p.t * 1.8 + i * 0.5) % 1;
        wave.visible = p.windup > 0.12 && p.death === 0;
        wave.position.y += 0.12 * w;
        wave.scale.setScalar(0.75 + phase * 0.65);
      });
      // Death: the robe empties and folds down, the bell drops and tips over.
      const d = ease(p.death / 0.65);
      if (p.death > 0) {
        robe.position.y *= 1 - d;
        robe.scale.set(1 + d * 0.3, 1 - d * 0.62, 1 + d * 0.3);
        staff.rotation.z = lerp(staff.rotation.z, -1.5, d);
        staff.position.y -= d * 0.35;
        bell.rotation.z = lerp(bell.rotation.z, 1.9, d);
        head.rotation.x += d * 0.9;
      }
    },
  };
};
