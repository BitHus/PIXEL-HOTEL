// The upright dead, each with its own silhouette: Rattlebones (bare bones, red headband, a huge notched cleaver),
// Ash Bowman (a tall pointed red hood and a big bow), Lid Warden (hides behind a coffin lid), Bell Keeper (a bell-shaped green
// robe, no legs, a big golden bell held high on a crook).
import { boneCollapse, boneFrame, boneIdle } from './boneParts.ts';
import { anticipate, ease, fall, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

/** Wind-up: the cleaver goes up and back over the head, the body leans away. */
export const rattlebones: MobBuilder = (k) => {
  const f = boneFrame(k, { bone: 'cream', shade: 'sand', eye: 'red', ribs: true });
  k.box(f.head, 0.5, 0.13, 0.42, 'crimson', 0, 0.385, -0.005, { r: 0.06 });
  k.box(f.head, 0.52, 0.045, 0.44, 'red', 0, 0.335, -0.005, { r: 0.015, outline: false });
  k.box(f.head, 0.07, 0.18, 0.035, 'crimson', -0.2, 0.25, -0.215, { rot: [0.2, 0, -0.45] });
  const blade = k.joint(f.hands[1]!, 'blade', 0.02, 0, 0.03);
  k.box(blade, 0.07, 0.07, 0.2, 'walnut', 0, 0, 0.02);
  k.box(blade, 0.16, 0.08, 0.06, 'dusk', 0, 0, 0.13);
  k.box(blade, 0.065, 0.29, 0.5, 'silver', 0, 0.08, 0.4, { r: 0.025 });
  k.box(blade, 0.072, 0.07, 0.46, 'white', 0, -0.05, 0.4, { r: 0.015, outline: false });
  k.box(blade, 0.075, 0.09, 0.12, 'rust', 0, 0.17, 0.5, { outline: false });
  return {
    height: 1.4, radius: 0.34, tell: 'red', nap: 0.66,
    animate(p) {
      boneIdle(f, p);
      const w = anticipate(p.windup);
      const arm = f.arms[1]!;
      arm.rotation.x = lerp(arm.rotation.x - 0.25, -2.95, w);
      arm.rotation.z = lerp(arm.rotation.z + 0.3, 0.45, w);
      blade.rotation.x = lerp(0.15, 0.95, w);
      f.arms[0]!.rotation.x = lerp(f.arms[0]!.rotation.x, -1.0, w);
      f.chest.rotation.x = -0.3 * w + tremble(p.windup, p.t);
      f.chest.rotation.y += -0.35 * w;
      f.head.rotation.x = 0.2 * w;
      f.jaw.rotation.x += 0.5 * w;
      boneCollapse(f, p.death);
      if (p.death > 0) blade.rotation.x = lerp(blade.rotation.x, 1.5, ease(p.death / 0.6));
    },
  };
};

/** Wind-up: turns side on, lifts the big bow and draws the string far back; the arrow tip glows. */
export const ashBowman: MobBuilder = (k) => {
  const f = boneFrame(k, { bone: 'sand', shade: 'tan', eye: 'orange', ribs: true });
  // The hood: a shell over the skull with a long tip, and a short ragged cape.
  k.box(f.head, 0.58, 0.16, 0.5, 'crimson', 0, 0.45, -0.03, { r: 0.075 });
  for (const s of [-1, 1]) k.box(f.head, 0.09, 0.42, 0.46, 'crimson', s * 0.265, 0.22, -0.04, { r: 0.04 });
  k.box(f.head, 0.54, 0.48, 0.09, 'crimson', 0, 0.24, -0.225);
  k.spike(f.head, 0.2, 0.42, 'crimson', 0, 0.47, -0.08, { rot: [-0.75, 0, 0], sides: 4 });
  k.box(f.chest, 0.52, 0.17, 0.34, 'walnut', 0, 0.39, -0.01, { r: 0.07 });
  k.box(f.chest, 0.44, 0.5, 0.08, 'crimson', 0, 0.12, -0.17, { r: 0.035, taper: 0.8 });
  k.bar(f.chest, [-0.2, 0.42, 0.15], [0.18, 0.06, 0.15], 0.06, 'oak');
  // Quiver on the back with three bright fletchings.
  k.box(f.chest, 0.16, 0.46, 0.15, 'oak', 0.15, 0.26, -0.28, { rot: [0, 0, -0.4] });
  for (const [x, y] of [[0.23, 0.56], [0.29, 0.52], [0.26, 0.6]] as const) k.box(f.chest, 0.045, 0.13, 0.07, 'butter', x, y, -0.28, { rot: [0, 0, -0.4], outline: false });
  // The bow lives in the left hand: a tall D, upright when the arm points forward (arm rotation -90 deg is undone by the joint).
  const bow = k.joint(f.hands[0]!, 'bow', -0.03, 0, 0.05);
  const limb: [number, number][] = [[-0.54, -0.1], [-0.38, 0.05], [-0.16, 0.13], [0, 0.14], [0.16, 0.13], [0.38, 0.05], [0.54, -0.1]];
  for (let i = 0; i + 1 < limb.length; i++) k.bar(bow, [0, limb[i]![0], limb[i]![1]], [0, limb[i + 1]![0], limb[i + 1]![1]], 0.07, i === 2 || i === 3 ? 'walnut' : 'clay');
  const stringTop = k.joint(bow, 'stringTop', 0, 0.54, -0.1);
  k.box(stringTop, 0.022, 0.54, 0.022, 'white', 0, -0.27, 0, { r: 0, outline: false });
  const stringLow = k.joint(bow, 'stringLow', 0, -0.54, -0.1);
  k.box(stringLow, 0.022, 0.54, 0.022, 'white', 0, 0.27, 0, { r: 0, outline: false });
  const arrow = k.joint(bow, 'arrow', 0.02, 0, -0.1);
  k.box(arrow, 0.035, 0.035, 0.66, 'oak', 0, 0, 0.33, { r: 0.012, outline: false });
  k.spike(arrow, 0.07, 0.14, 'orange', 0, 0, 0.64, { rot: [Math.PI / 2, 0, 0], layer: 'glow', sides: 4 });
  for (const s of [-1, 1]) k.box(arrow, 0.015, 0.08, 0.12, 'butter', s * 0.025, 0, 0.05, { outline: false });
  return {
    height: 1.7, radius: 0.34, tell: 'orange', nap: 0.66,
    animate(p) {
      boneIdle(f, p);
      const w = anticipate(p.windup);
      const hold = f.arms[0]!;
      hold.rotation.x = lerp(hold.rotation.x - 0.45, -1.52, w);
      hold.rotation.z = lerp(-0.2, -0.05, w);
      bow.rotation.x = -hold.rotation.x - 0.08;
      bow.rotation.z = -hold.rotation.z * 0.6;
      const pull = span(p.windup, 0.15, 0.8) * 0.3;
      // The string: two halves that meet at the drawing hand.
      const angle = Math.atan2(pull, 0.54);
      const len = Math.hypot(pull, 0.54) / 0.54;
      stringTop.rotation.x = angle;
      stringLow.rotation.x = -angle;
      stringTop.scale.y = len;
      stringLow.scale.y = len;
      arrow.position.z -= pull;
      arrow.visible = p.windup > 0.08 && p.death === 0;
      const draw = f.arms[1]!;
      draw.rotation.x = lerp(draw.rotation.x, -1.45, w);
      draw.rotation.z = lerp(draw.rotation.z, -0.75 + pull * 1.2, w);
      f.chest.rotation.y += 0.3 * w;
      f.chest.rotation.x = -0.1 * w + tremble(p.windup, p.t, 0.018);
      f.head.rotation.y = -0.28 * w;
      boneCollapse(f, p.death);
      if (p.death > 0) {
        bow.rotation.z += ease(p.death / 0.6) * 1.4;
        stringTop.visible = stringLow.visible = p.death < 0.35;
      } else stringTop.visible = stringLow.visible = true;
    },
  };
};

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
