// MOBS 22 DEC, ASH BOWMAN (original): a tall burnt cloak with nobody in it. A long drooping hood with two embers in the dark, a hem that
// still glows, bone hands, a bow of two ram horns and a quiver of smouldering arrows. Walk = it glides, cloak billowing; wind-up = it
// sinks on one knee, turns side on and draws; blow = the recoil; death = the cloak drops empty and the hood settles on the ash.
import { anticipate, ease, fling, lash, lerp, span, tremble, type MobBuilder } from './mobKit.ts';

export const ashBowman: MobBuilder = (k) => {
  k.grade = true;
  const cloak = k.joint(k.pose, 'cloak');
  const skirt = k.joint(cloak, 'skirt');
  // Three stacked skirts so the cloak can bend: hem, waist, shoulders.
  k.turn(skirt, [[0.4, 0.05], [0.33, 0.24], [0.25, 0.5], [0.24, 0.62]], 'night', 0, 0, 0, { sides: 10, to: 'slate' });
  const hem = [0.2, 1.1, 2.1, 3.1, 4.1, 5.2];
  hem.forEach((a, i) => {
    k.spike(skirt, 0.105, i % 2 ? 0.2 : 0.14, 'night', Math.sin(a) * 0.37, 0.12, Math.cos(a) * 0.37, { rot: [Math.PI - Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], sides: 4 });
    k.lump(skirt, 0.07, 0.035, 0.05, i % 3 ? 'orange' : 'gold', Math.sin(a + 0.35) * 0.395, 0.075, Math.cos(a + 0.35) * 0.395, { layer: 'glow', seg: [5, 3], rot: [0, a + 0.35, 0] });
  });
  const chest = k.joint(cloak, 'chest', 0, 0.58, 0);
  const robe = k.joint(chest, 'robe');
  k.turn(robe, [[0.23, -0.02], [0.27, 0.12], [0.32, 0.3], [0.27, 0.42], [0.12, 0.5]], 'dusk', 0, 0, 0, { sides: 10, to: 'steel' });
  k.tube(robe, [[-0.27, 0.36, 0.17], [0, 0.18, 0.28], [0.27, 0.02, 0.16]], [0.04, 0.04, 0.04], 'walnut', { sides: 5, outline: false });
  k.lump(robe, 0.1, 0.1, 0.06, 'gold', 0, 0.18, 0.3, { seg: [6, 4] });
  const head = k.joint(chest, 'head', 0, 0.42, 0.04);
  k.lump(head, 0.54, 0.52, 0.52, 'dusk', 0, 0.2, 0, { n: 2.4, seg: [11, 7], to: 'steel' });
  k.tube(head, [[0, 0.36, -0.1], [0, 0.5, -0.27], [0, 0.44, -0.46], [0, 0.29, -0.55]], [0.21, 0.14, 0.075, 0.02], 'slate', { sides: 7, to: 'steel' });
  k.lump(head, 0.37, 0.39, 0.12, 'ink', 0, 0.17, 0.215, { seg: [9, 4], outline: false });
  // The hood's rolled lip frames the dark.
  k.tube(head, [[-0.15, -0.02, 0.24], [-0.215, 0.16, 0.24], [-0.14, 0.35, 0.23], [0, 0.42, 0.22], [0.14, 0.35, 0.23], [0.215, 0.16, 0.24], [0.15, -0.02, 0.24]], [0.035, 0.045, 0.045, 0.05, 0.045, 0.045, 0.035], 'steel', { sides: 5, to: 'silver' });
  for (const s of [-1, 1]) k.lump(head, 0.095, 0.075, 0.05, 'orange', s * 0.085, 0.19, 0.275, { layer: 'glow', seg: [7, 4], rot: [0, 0, s * 0.35], lid: 0.19 });
  // The quiver: three arrows that still burn.
  k.tube(chest, [[0.16, 0.02, -0.28], [-0.1, 0.48, -0.3]], [0.085, 0.1], 'walnut', { sides: 7, to: 'oak' });
  for (const [x, y] of [[-0.15, 0.6], [-0.08, 0.66], [-0.2, 0.52]] as const) {
    k.tube(chest, [[-0.1, 0.44, -0.3], [x, y, -0.31]], [0.016, 0.016], 'sand', { sides: 4, outline: false });
    k.lump(chest, 0.06, 0.085, 0.06, 'gold', x, y + 0.03, -0.31, { layer: 'glow', seg: [5, 4] });
  }
  const arms = [-1, 1].map((s) => {
    const arm = k.joint(chest, `arm${s}`, s * 0.27, 0.32, 0.02);
    k.tube(arm, [[0, 0, 0], [s * 0.05, -0.18, 0], [s * 0.04, -0.34, 0.01]], [0.09, 0.1, 0.13], 'dusk', { sides: 7, to: 'slate' });
    const hand = k.joint(arm, `hand${s}`, s * 0.04, -0.42, 0.01);
    k.lump(hand, 0.13, 0.15, 0.13, 'sand', 0, 0, 0, { n: 2.7, seg: [7, 5], to: 'cream' });
    return { arm, hand };
  });
  // The bow: two horns bound at the grip.
  const bow = k.joint(arms[0]!.hand, 'bow', 0, 0, 0.05);
  for (const s of [-1, 1]) k.tube(bow, [[0, s * 0.05, 0.12], [0, s * 0.22, 0.14], [0, s * 0.42, 0.04], [0, s * 0.56, -0.11], [0, s * 0.63, -0.08]], [0.05, 0.062, 0.05, 0.034, 0.012], 'tan', { to: s > 0 ? 'cream' : 'sand' });
  k.lump(bow, 0.11, 0.2, 0.11, 'crimson', 0, 0, 0.12, { n: 3, seg: [7, 4] });
  const halves = [1, -1].map((s) => {
    const j = k.joint(bow, s > 0 ? 'stringTop' : 'stringLow', 0, s * 0.56, -0.1);
    k.box(j, 0.016, 0.56, 0.016, 'silver', 0, -s * 0.28, 0, { r: 0, outline: false });
    return j;
  });
  const arrow = k.joint(bow, 'arrow', 0.03, 0, -0.1);
  k.tube(arrow, [[0, 0, 0], [0, 0, 0.62]], [0.02, 0.02], 'sand', { sides: 4, outline: false });
  const tip = k.joint(arrow, 'tip', 0, 0, 0.64);
  k.lump(tip, 0.13, 0.13, 0.2, 'orange', 0, 0, 0, { layer: 'glow', seg: [6, 5] });
  k.lump(tip, 0.07, 0.14, 0.12, 'butter', 0, 0.01, 0.02, { layer: 'glow', seg: [5, 4] });
  const DEATH = 0.9;
  return {
    height: 1.62, radius: 0.36, tell: 'orange', nap: 0.5, deathS: DEATH, flinch: true,
    animate(p) {
      const w = anticipate(p.windup) * (1 - lash(p.strike) * 0.7);
      const kick = lash(p.strike);
      const glide = Math.sin(p.t * 4.2);
      cloak.position.y += 0.05 + Math.sin(p.t * 1.9) * 0.02 + Math.abs(glide) * 0.035 * p.move;
      cloak.rotation.x = 0.17 * p.move - 0.05 * w - 0.2 * kick;
      cloak.rotation.z = glide * 0.06 * p.move + Math.sin(p.hurt * 12) * 0.2 * p.hurt;
      const puff = 1 + Math.sin(p.t * 4.2 + 1) * 0.05 * p.move;
      cloak.scale.set(puff, 1 - 0.16 * w, 1 + 0.12 * p.move);
      chest.rotation.y = 0.34 * w + glide * 0.07 * p.move;
      chest.rotation.x = -0.1 * w + tremble(p.windup, p.t, 0.018);
      head.rotation.y = -0.3 * w + Math.sin(p.t * 0.8) * 0.3 * (1 - w) * (1 - p.move);
      head.rotation.z = Math.sin(p.t * 1.1) * 0.06;
      head.rotation.x = 0.16 * p.move - p.hurt * 0.5;
      const hold = arms[0]!.arm;
      hold.rotation.x = lerp(-0.5 + glide * 0.1 * p.move, -1.52, w);
      hold.rotation.z = lerp(-0.22, -0.05, w);
      bow.rotation.x = -hold.rotation.x - 0.08;
      bow.rotation.z = -hold.rotation.z * 0.6;
      const pull = span(p.windup, 0.12, 0.75) * 0.34;
      const long = Math.hypot(pull, 0.56) / 0.56;
      halves.forEach((j, i) => {
        j.rotation.x = (i ? -1 : 1) * Math.atan2(pull, 0.56);
        j.scale.y = long;
        j.visible = p.death < 0.2;
      });
      arrow.position.z -= pull;
      arrow.visible = p.windup > 0.06 && p.death === 0;
      tip.scale.setScalar(0.5 + p.windup * 0.9 + Math.sin(p.t * 30) * 0.12);
      const draw = arms[1]!.arm;
      draw.rotation.x = lerp(-0.12 - glide * 0.2 * p.move, -1.45, w);
      draw.rotation.z = lerp(0.18, -0.75 + pull * 1.1, w);
      if (kick > 0) {
        draw.rotation.x = lerp(draw.rotation.x, -1.1, kick);
        draw.rotation.z = lerp(draw.rotation.z, 1.1, kick);
        k.pose.position.z -= 0.1 * kick;
      }
      if (p.death > 0) {
        const d = ease(p.death / 0.55);
        // The cloth sinks into a heap; the hood stays whole and settles on top, askew; the bow arm drops out.
        cloak.scale.setScalar(1);
        cloak.position.y *= 1 - d;
        skirt.scale.set(1 + d * 0.3, lerp(1, 0.2, d), 1 + d * 0.3);
        robe.scale.set(1 + d * 0.25, lerp(1, 0.3, d), 1 + d * 0.25);
        chest.position.y -= 0.5 * d;
        head.position.y -= 0.3 * d;
        head.rotation.x += 0.35 * d;
        head.rotation.z += 0.45 * d;
        draw.position.y -= 0.16 * d;
        draw.rotation.z = lerp(draw.rotation.z, 1.3, d);
        fling(hold, p.death, DEATH, { x: -0.7, y: 1.2 }, 0.0, { z: -1.6 });
        hold.rotation.x = lerp(hold.rotation.x, -1.5, d);
      }
    },
  };
};
